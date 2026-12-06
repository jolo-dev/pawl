import { defineAgent } from "eve";
import { bawltModelConfig } from "../../lib/bedrock";

/**
 * Writes CDK infrastructure code from an approved plan, in its own context so
 * the root transcript stays readable.
 */
export default defineAgent({
	description: "Generate CDK infrastructure code from an approved bawlt plan.",
	...bawltModelConfig(),
});
