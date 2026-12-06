import { describe, expect, test } from "bun:test";
import {
	BAWLT_NAME_SUFFIXES,
	parseBawltName,
	parseBawltTagProvenance,
} from "../src/infra/provenance";

describe("parseBawltName", () => {
	test("recovers team, stage, construct id and construct kind", () => {
		expect(parseBawltName("platform-dev-myapi-lambda")).toEqual({
			team: "platform",
			stage: "dev",
			constructId: "myapi",
			kind: "LambdaFunction",
		});
	});

	test("handles a hyphenated construct id", () => {
		expect(parseBawltName("platform-prod-order-worker-sqs")).toEqual({
			team: "platform",
			stage: "prod",
			constructId: "order-worker",
			kind: "Sqs",
		});
	});

	test("handles the AgentCore underscore-sanitised form", () => {
		// AgentCore replaces every [^a-zA-Z0-9_] with "_" before truncating.
		expect(parseBawltName("platform_dev_myid_agentcore")).toEqual({
			team: "platform",
			stage: "dev",
			constructId: "myid",
			kind: "AgentCore",
		});
	});

	test("parses the ApiGateway log-group path form", () => {
		// BasicConstruct's prefix keeps its trailing hyphen, so the real name
		// contains "-/" at the boundary.
		expect(parseBawltName("/aws/bawlt/platform-dev-/myapi/logs")).toEqual({
			team: "platform",
			stage: "dev",
			constructId: "myapi",
			kind: "ApiGatewayLogGroup",
		});
	});

	test("parses the ApiGatewayV1 log-group path form", () => {
		expect(parseBawltName("/aws/vendedlogs/platform-dev-/myapi/logs")).toEqual({
			team: "platform",
			stage: "dev",
			constructId: "myapi",
			kind: "ApiGatewayV1LogGroup",
		});
	});

	test("strips a fifo suffix before matching", () => {
		expect(parseBawltName("platform-dev-orders-sqs.fifo")?.constructId).toBe(
			"orders",
		);
	});

	test("marks -dlq as ambiguous rather than guessing", () => {
		expect(parseBawltName("platform-dev-orders-dlq")?.kind).toBe(
			"AmbiguousDlq",
		);
	});

	test("rejects a name with no bawlt suffix", () => {
		expect(parseBawltName("my-random-bucket")).toBeNull();
	});

	test("rejects a name with an unknown stage", () => {
		expect(parseBawltName("platform-staging-myapi-lambda")).toBeNull();
	});

	test("rejects a name with no construct id", () => {
		expect(parseBawltName("platform-dev-lambda")).toBeNull();
	});

	test("does not treat a bare prefix as a match", () => {
		expect(parseBawltName("platform-dev")).toBeNull();
	});
});

describe("parseBawltTagProvenance", () => {
	test("reads team and stage from tags when the name carries no convention", () => {
		expect(parseBawltTagProvenance({ team: "platform", stage: "qa" })).toEqual({
			team: "platform",
			stage: "qa",
		});
	});

	test("returns null when a tag is missing", () => {
		expect(parseBawltTagProvenance({ team: "platform" })).toBeNull();
	});

	test("returns null for an unknown stage", () => {
		expect(
			parseBawltTagProvenance({ team: "platform", stage: "staging" }),
		).toBeNull();
	});

	test("is case-insensitive about tag keys", () => {
		expect(
			parseBawltTagProvenance({ Team: "platform", Stage: "prod" }),
		).toEqual({ team: "platform", stage: "prod" });
	});
});

describe("BAWLT_NAME_SUFFIXES", () => {
	test("every suffix maps to a construct name and a resource kind", () => {
		for (const [suffix, entry] of Object.entries(BAWLT_NAME_SUFFIXES)) {
			expect(suffix.startsWith("-")).toBe(true);
			expect(entry.construct.length).toBeGreaterThan(0);
			expect(entry.resourceKind.length).toBeGreaterThan(0);
		}
	});

	test("matches the longest suffix first", () => {
		// -appsync-event-api must not be claimed by a shorter -api style suffix.
		expect(parseBawltName("platform-dev-events-appsync-event-api")?.kind).toBe(
			"Websocket",
		);
	});
});
