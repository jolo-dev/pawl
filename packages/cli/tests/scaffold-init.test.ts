import { describe, expect, test } from "bun:test";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { runBawltInit } from "../src/scaffold";

describe("runBawltInit", () => {
	test("returns a validated scaffold config from prompt answers", async () => {
		const dir = mkdtempSync(path.join(tmpdir(), "bawlt-init-run-"));
		const calls: string[] = [];
		const cfg = await runBawltInit({
			cwd: dir,
			deps: {
				listProfiles: async () => ["dev", "prod"],
				promptProjectName: async () => {
					calls.push("projectName");
					return "my-app";
				},
				promptPackageManager: async () => {
					calls.push("packageManager");
					return "bun";
				},
				promptAwsProfile: async (profiles) => {
					calls.push(`awsProfile:${profiles.join(",")}`);
					return "dev";
				},
				promptTestMode: async () => {
					calls.push("testMode");
					return "localstack";
				},
				promptTeam: async () => {
					calls.push("team");
					return "my-team";
				},
				promptStage: async () => {
					calls.push("stage");
					return "dev";
				},
				promptExtraTags: async () => {
					calls.push("extraTags");
					return { env: "test", owner: "platform" };
				},
				promptLocalstackSecretPath: async () => {
					calls.push("localstackSecretPath");
					return "/localstack/token";
				},
				promptInstallNow: async () => {
					calls.push("installNow");
					return false;
				},
			},
		});

		expect(cfg).toMatchObject({
			projectName: "my-app",
			packageManager: "bun",
			awsProfile: "dev",
			testMode: "localstack",
			team: "my-team",
			stage: "dev",
			tags: { env: "test", owner: "platform" },
			localstackSecretPath: "/localstack/token",
			projectDir: path.join(dir, "my-app"),
			installNow: false,
		});
		expect(calls).toEqual([
			"projectName",
			"packageManager",
			"awsProfile:dev,prod",
			"testMode",
			"team",
			"stage",
			"extraTags",
			"localstackSecretPath",
			"installNow",
		]);
	});

	test("refuses to run when target project directory is not empty", async () => {
		const dir = mkdtempSync(path.join(tmpdir(), "bawlt-init-blocked-"));
		const projectDir = path.join(dir, "my-app");
		mkdirSync(projectDir, { recursive: true });
		writeFileSync(path.join(projectDir, "README.md"), "existing file");

		const promptCalls: string[] = [];
		await expect(
			runBawltInit({
				cwd: dir,
				overrides: {
					projectName: "my-app",
				},
				deps: {
					listProfiles: async () => ["dev"],
					promptProjectName: async () => {
						promptCalls.push("projectName");
						return "should-not-run";
					},
					promptPackageManager: async () => {
						promptCalls.push("packageManager");
						return "bun";
					},
					promptAwsProfile: async () => {
						promptCalls.push("awsProfile");
						return "dev";
					},
					promptTestMode: async () => {
						promptCalls.push("testMode");
						return "none";
					},
					promptTeam: async () => {
						promptCalls.push("team");
						return "should-not-run";
					},
					promptStage: async () => {
						promptCalls.push("stage");
						return "dev";
					},
					promptExtraTags: async () => {
						promptCalls.push("extraTags");
						return {};
					},
					promptLocalstackSecretPath: async () => {
						promptCalls.push("localstackSecretPath");
						return "/localstack/token";
					},
				},
			}),
		).rejects.toThrow(/not empty/i);

		expect(promptCalls).toEqual([]);
	});
});
