import { defineTool } from "eve/tools";
import { always } from "eve/tools/approval";
import { z } from "zod";
import { createBawltHarness } from "../../src/host-exec";

export default defineTool({
	description:
		"Generate CDK infrastructure code from the approved .bawlt/plan.md. Only call this after the user has approved the plan.",
	inputSchema: z.object({}),
	// Writing infrastructure files is the point of no return in the bawlt
	// workflow, so it always needs an explicit human decision.
	approval: always(),
	async execute() {
		return createBawltHarness().commands.generate();
	},
});
