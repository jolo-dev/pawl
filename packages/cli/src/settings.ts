import { randomUUID } from "node:crypto";
import { lstat, mkdir, open, readFile, rename, unlink } from "node:fs/promises";
import { resolve } from "node:path";
import { z } from "zod";
import {
	BawltLocalFilesError,
	protectBawltLocalFiles,
} from "./bawlt-local-files";

const plainString = (max: number) =>
	z
		.string()
		.refine(
			// biome-ignore lint/suspicious/noControlCharactersInRegex: Reject terminal controls before trimming.
			(value) => !/[\u0000-\u001f\u007f-\u009f]/.test(value),
			"Terminal control characters are not allowed",
		)
		.transform((value) => value.trim())
		.pipe(z.string().min(1).max(max));

export const projectSettingsSchema = z
	.object({
		version: z.literal(1),
		profile: plainString(256),
		region: plainString(64),
		modelId: plainString(256),
		modelName: plainString(256),
	})
	.strict();

export type ProjectSettings = z.infer<typeof projectSettingsSchema>;
export type SettingsLoad =
	| { readonly kind: "missing" }
	| { readonly kind: "saved"; readonly settings: ProjectSettings }
	| { readonly kind: "unusable"; readonly reason: string };

export interface ProjectSettingsStore {
	load(): Promise<SettingsLoad>;
	save(selection: Omit<ProjectSettings, "version">): Promise<void>;
}

export class SettingsError extends Error {}

function hasCode(error: unknown, code: string): boolean {
	return error instanceof Error && "code" in error && error.code === code;
}

async function filesystemOperation<T>(
	operation: string,
	path: string,
	run: () => Promise<T>,
): Promise<T> {
	try {
		return await run();
	} catch (cause) {
		throw new SettingsError(
			`Cannot ${operation} at ${path}. Check permissions and the path before retrying.`,
			{ cause },
		);
	}
}

async function checkPath(path: string, kind: "directory" | "file") {
	const stat = await filesystemOperation("inspect path", path, async () => {
		try {
			return await lstat(path);
		} catch (error) {
			if (hasCode(error, "ENOENT")) return undefined;
			throw error;
		}
	});
	if (stat?.isSymbolicLink()) {
		throw new SettingsError(
			`Refusing symbolic link at ${path}. Remove or replace it with a project-local ${kind}.`,
		);
	}
	if (stat && !(kind === "directory" ? stat.isDirectory() : stat.isFile())) {
		throw new SettingsError(
			`Expected a ${kind} at ${path}. Remove or replace this path before saving settings.`,
		);
	}
	return stat;
}

/**
 * Ignore-rule protection delegates to the shared bawlt local-files helper so
 * settings, session and artifact writes manage one deterministic final block
 * (see ./bawlt-local-files) without alternating append churn. The version-1
 * settings fields, error behavior and atomic save contract below are retained.
 */
async function protectSettings(directory: string) {
	try {
		await protectBawltLocalFiles(directory);
	} catch (error) {
		if (error instanceof BawltLocalFilesError) {
			throw new SettingsError(error.message, { cause: error });
		}
		throw error;
	}
}

export function createProjectSettingsStore(
	projectDir: string,
	// A per-store rename seam permits failure tests without global filesystem mocks.
	options: { readonly rename?: typeof rename } = {},
): ProjectSettingsStore {
	const directory = resolve(projectDir, ".bawlt");
	const file = resolve(directory, "settings.json");
	const unusable = (reason: string): SettingsLoad => ({
		kind: "unusable",
		reason,
	});

	return {
		async load() {
			try {
				const directoryStat = await lstat(directory);
				if (directoryStat.isSymbolicLink()) {
					return unusable(
						`Refusing symbolic link at ${directory}. Replace it with a project-local directory.`,
					);
				}
				if (!directoryStat.isDirectory()) {
					return unusable(
						`Expected a directory at ${directory}. Remove or replace this path before configuring settings.`,
					);
				}
				const fileStat = await lstat(file);
				if (fileStat.isSymbolicLink()) {
					return unusable(
						`Refusing symbolic link at ${file}. Remove or replace it with a project-local settings file.`,
					);
				}
				if (!fileStat.isFile()) {
					return unusable(
						`Expected a regular file at ${file}. Remove or replace this path before configuring settings.`,
					);
				}
				const contents = await readFile(file, "utf8");
				let parsed: unknown;
				try {
					parsed = JSON.parse(contents);
				} catch {
					return unusable(
						`Invalid JSON in ${file}. Repair the file or configure replacement settings.`,
					);
				}
				const result = projectSettingsSchema.safeParse(parsed);
				if (!result.success) {
					return unusable(
						`Invalid settings in ${file}. Check the version 1 schema and fields, or configure replacement settings.`,
					);
				}
				return { kind: "saved", settings: result.data };
			} catch (error) {
				if (hasCode(error, "ENOENT")) return { kind: "missing" };
				return unusable(
					`Cannot read settings at ${file}. Check permissions and that ${directory} is accessible, or repair the settings path.`,
				);
			}
		},
		async save(selection) {
			const result = projectSettingsSchema.safeParse({
				version: 1,
				profile: selection.profile,
				region: selection.region,
				modelId: selection.modelId,
				modelName: selection.modelName,
			});
			if (!result.success) {
				throw new SettingsError(
					`Invalid settings for ${file}. Check the version 1 fields before saving.`,
				);
			}
			const contents = `${JSON.stringify(result.data, null, 2)}\n`;
			if (!(await checkPath(directory, "directory"))) {
				await filesystemOperation("create settings directory", directory, () =>
					mkdir(directory),
				);
			}
			await checkPath(file, "file");
			await protectSettings(directory);

			const temporary = resolve(directory, `.settings-${randomUUID()}.tmp`);
			let owned = false;
			try {
				await filesystemOperation(
					"write temporary settings",
					temporary,
					async () => {
						const handle = await open(temporary, "wx", 0o600);
						owned = true;
						try {
							await handle.writeFile(contents, "utf8");
						} finally {
							await handle.close();
						}
					},
				);
				await checkPath(file, "file");
				await filesystemOperation("rename temporary settings", file, () =>
					(options.rename ?? rename)(temporary, file),
				);
				owned = false;
			} catch (error) {
				if (owned) {
					try {
						await filesystemOperation(
							"clean up temporary settings",
							temporary,
							() => unlink(temporary),
						);
					} catch (cleanupError) {
						throw new SettingsError(
							`${error instanceof Error ? error.message : "Settings save failed."} Could not clean up temporary settings at ${temporary}; remove it before retrying.`,
							{ cause: new AggregateError([error, cleanupError]) },
						);
					}
				}
				throw error;
			}
		},
	};
}
