/**
 * Bawlt provenance: recovering which construct should have created a deployed
 * resource.
 *
 * `BasicConstruct` sets `prefix = "{team}-{stage}-"` (iterating `BasicTags`
 * keys in order) and tags every resource with `team` and `stage`. Constructs
 * then pin physical names as `{prefix}{constructId}-{suffix}`, so a deployed
 * resource's own name identifies the construct that produced it.
 *
 * This module is deliberately pure — no AWS SDK, no I/O — because it is the
 * identity decision the whole analysis rests on, and it must be testable
 * without an account.
 *
 * Two shapes do not follow the convention and are handled explicitly:
 * `AgentCore` sanitises the name (`[^a-zA-Z0-9_]` -> `_`, truncated to 48),
 * and the ApiGateway log groups use a path form
 * (`/aws/bawlt/{prefix}/{id}/logs`) whose prefix keeps its trailing hyphen.
 */

/** Deployment stages a Bawlt project can carry. Mirrors `BasicTags.shape.stage`. */
export type Stage = "dev" | "qa" | "prod";

/** The construct a deployed resource's name attributes it to. */
export type BawltResourceKind =
	| "LambdaFunction"
	| "ApiGateway"
	| "DynamoDbTable"
	| "Sqs"
	| "AmbiguousDlq"
	| "CodePipeline"
	| "Websocket"
	| "AgentCore"
	| "ApiGatewayLogGroup"
	| "ApiGatewayV1LogGroup";

export interface BawltProvenance {
	readonly team: string;
	readonly stage: Stage;
	readonly constructId: string;
	readonly kind: BawltResourceKind;
}

export interface BawltTagProvenance {
	readonly team: string;
	readonly stage: Stage;
}

export interface BawltNameSuffix {
	/** The Bawlt construct that produces this suffix. */
	readonly construct: string;
	/** CloudFormation resource type, for reporting and suggestions. */
	readonly resourceKind: string;
	/**
	 * True when the suffix alone cannot identify the producing construct, so a
	 * caller must disambiguate from tags or the resource's own type.
	 */
	readonly ambiguous?: boolean;
}

const STAGES: readonly Stage[] = ["dev", "qa", "prod"];

/**
 * Suffix table, matched longest-first. Every suffix here comes from a template
 * literal in `packages/cdk/src`; do not add one without a construct that emits it.
 */
export const BAWLT_NAME_SUFFIXES: Record<string, BawltNameSuffix> = {
	"-lambda": {
		construct: "LambdaFunction",
		resourceKind: "AWS::Lambda::Function",
	},
	"-apigateway": {
		construct: "ApiGateway",
		resourceKind: "AWS::ApiGatewayV2::Api",
	},
	"-table": {
		construct: "DynamoDbTable",
		resourceKind: "AWS::DynamoDB::Table",
	},
	"-sqs": { construct: "Sqs", resourceKind: "AWS::SQS::Queue" },
	"-dlq": {
		construct: "Sqs",
		resourceKind: "AWS::SQS::Queue",
		ambiguous: true,
	},
	"-pipeline": {
		construct: "CodePipeline",
		resourceKind: "AWS::CodePipeline::Pipeline",
	},
	"-appsync-event-api": {
		construct: "Websocket",
		// `Websocket` builds an AppSync `EventApi`, not a GraphQL API.
		resourceKind: "AWS::AppSync::Api",
	},
	"-agentcore": {
		construct: "AgentCore",
		resourceKind: "AWS::BedrockAgentCore::Runtime",
	},
};

/** Suffixes ordered longest-first so `-appsync-event-api` beats any shorter match. */
const SUFFIXES_LONGEST_FIRST = Object.keys(BAWLT_NAME_SUFFIXES).sort(
	(a, b) => b.length - a.length,
);

const LOG_GROUP_FORMS: ReadonlyArray<{
	readonly pattern: RegExp;
	readonly kind: BawltResourceKind;
}> = [
	{
		pattern: /^\/aws\/bawlt\/(?<prefix>[^/]+)\/(?<id>[^/]+)\/logs$/,
		kind: "ApiGatewayLogGroup",
	},
	{
		pattern: /^\/aws\/vendedlogs\/(?<prefix>[^/]+)\/(?<id>[^/]+)\/logs$/,
		kind: "ApiGatewayV1LogGroup",
	},
];

function asStage(value: string | undefined): Stage | null {
	return value && (STAGES as readonly string[]).includes(value)
		? (value as Stage)
		: null;
}

/** Split `{team}-{stage}-{constructId}` from the left, keeping the id intact. */
function splitPrefix(
	head: string,
): { team: string; stage: Stage; constructId: string } | null {
	const parts = head.split("-");
	if (parts.length < 3) return null;
	const [team, stagePart, ...idParts] = parts;
	const stage = asStage(stagePart);
	if (!team || !stage) return null;
	const constructId = idParts.join("-");
	if (!constructId) return null;
	return { team, stage, constructId };
}

/**
 * Recover the Bawlt construct a deployed resource's physical name attributes it
 * to. Returns `null` for a name that does not follow the convention — a
 * `null` here means "not provably Bawlt's", never "not Bawlt's".
 */
export function parseBawltName(name: string): BawltProvenance | null {
	for (const { pattern, kind } of LOG_GROUP_FORMS) {
		const match = pattern.exec(name);
		const prefix = match?.groups?.prefix;
		const id = match?.groups?.id;
		if (!prefix || !id) continue;
		// The prefix keeps its trailing hyphen, which produces an empty tail.
		const parts = prefix.split("-").filter((part) => part.length > 0);
		const [team, stagePart] = parts;
		const stage = asStage(stagePart);
		if (!team || !stage) return null;
		return { team, stage, constructId: id, kind };
	}

	// AgentCore replaces `-` with `_`, so normalise it back before matching.
	const normalised = name.replace(/_/g, "-");
	const fifoStripped = normalised.endsWith(".fifo")
		? normalised.slice(0, -".fifo".length)
		: normalised;

	for (const suffix of SUFFIXES_LONGEST_FIRST) {
		if (!fifoStripped.endsWith(suffix)) continue;
		const head = fifoStripped.slice(0, -suffix.length);
		if (!head) continue;
		const split = splitPrefix(head);
		if (!split) continue;
		const entry = BAWLT_NAME_SUFFIXES[suffix];
		if (!entry) continue;
		return {
			...split,
			kind: entry.ambiguous
				? "AmbiguousDlq"
				: (entry.construct as BawltResourceKind),
		};
	}

	return null;
}

/**
 * Read Bawlt ownership from `team`/`stage` tags alone.
 *
 * This is the only provenance available for constructs that take their physical
 * name from props rather than the prefix — `CodeBuildProject` and `CodeCommit`
 * today. It establishes ownership, not identity: it cannot name the construct.
 */
export function parseBawltTagProvenance(
	tags: Record<string, string | undefined>,
): BawltTagProvenance | null {
	const lookup = new Map(
		Object.entries(tags).map(([key, value]) => [key.toLowerCase(), value]),
	);
	const team = lookup.get("team");
	const stage = asStage(lookup.get("stage"));
	if (!team || !stage) return null;
	return { team, stage };
}
