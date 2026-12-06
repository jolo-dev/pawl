import { defineStacks } from "@bawlt/cdk";
import { CodePipelineReviewerStack } from "./stacks/pipeline-stack";
import { DurableLambdaReviewerStack } from "./stacks/reviewer-stack";

defineStacks(DurableLambdaReviewerStack, CodePipelineReviewerStack);
