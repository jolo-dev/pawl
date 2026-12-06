import { describe, expect, test } from "bun:test";
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

const root = resolve(import.meta.dir, "../../..");
const read = (path: string): string =>
	readFileSync(resolve(root, path), "utf8");

describe("bawlt workspace branding", () => {
	test("declares consistent root and scoped package names", () => {
		expect(JSON.parse(read("package.json")).name).toBe("bawlt");
		for (const name of ["agentcore", "cdk", "cli", "lambda"]) {
			expect(JSON.parse(read(`packages/${name}/package.json`)).name).toBe(
				`@bawlt/${name}`,
			);
		}
	});

	test("resolves the renamed project scaffold and its workspace dependencies", () => {
		const template = "packages/cli/templates/bawlt-init";
		const manifest = read(`${template}/package.json`);
		expect(manifest).toContain('"@bawlt/cdk":');
		expect(manifest).toContain('"@bawlt/lambda":');
		expect(read("packages/cli/src/scaffold/template.ts")).toContain(
			"bawlt-init",
		);
		expect(read(`${template}/index.ts`)).toContain("@bawlt/cdk");
	});

	test("ships the renamed skills, local-file helper, IAM policy, and logos", () => {
		for (const path of [
			"packages/cli/src/bawlt-local-files.ts",
			"packages/cli/iam/bawlt-readonly-policy.json",
			"packages/cli/agent/skills/bawlt-codegen/SKILL.md",
			"packages/cli/agent/skills/bawlt-constructs/SKILL.md",
			"packages/cli/agent/skills/bawlt-plan/SKILL.md",
			"docs/src/assets/bawlt-logo.png",
			"docs/src/assets/bawlt-logo-dark.png",
			"docs/src/assets/bawlt-logo-no-text.png",
		]) {
			expect(existsSync(resolve(root, path))).toBe(true);
		}
		expect(read("docs/astro.config.ts")).toContain('"/bawlt/"');
		expect(read("docs/astro.config.ts")).toContain('title: "bawlt"');
	});
});
