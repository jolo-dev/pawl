<div align="center">

<img src="./docs/src/assets/bawlt-logo.png" alt="bawlt logo" width="200" />

Opinionated CDK constructs, Lambda handler wrappers, and an AI-powered infrastructure CLI.

[![CI](https://github.com/jolo-dev/bawlt/actions/workflows/ci.yml/badge.svg)](https://github.com/jolo-dev/bawlt/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](./LICENSE)
[![Node.js](https://img.shields.io/badge/Node.js-22%2B-green.svg)](https://nodejs.org/)
[![Bun](https://img.shields.io/badge/Bun-latest-f472b6.svg)](https://bun.sh/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.x-3178c6.svg)](https://www.typescriptlang.org/)
[![CDK](https://img.shields.io/badge/AWS_CDK-2.x-ff9900.svg)](https://aws.amazon.com/cdk/)
[![PRs Welcome](https://img.shields.io/badge/PRs-welcome-brightgreen.svg)](./CONTRIBUTING.md)
[![Tested with LocalStack](https://img.shields.io/badge/Tested%20with-LocalStack-1D2D44.svg)](https://localstack.cloud/)

</div>

---

bawlt is a TypeScript monorepo that provides building blocks for deploying AWS services correctly. Instead of wiring together `aws-cdk-lib`, Powertools, IAM policies, and compliance rules yourself, you use bawlt's constructs and handlers — they include best practices by default.

## Renaming an existing project

This is a breaking rename across the workspace:

- Update package imports and dependencies to `@bawlt/cdk`, `@bawlt/lambda`, `@bawlt/agentcore`, and `@bawlt/cli`, then reinstall dependencies.
- Use `bawlt` in documented CLI invocations and `BAWLT_*` for CLI environment variables.
- Move existing local configuration to `.bawlt/` before running the renamed CLI. Preserve file permissions and private ignore rules; settings and sessions are not migrated automatically. Never commit private settings, sessions, or artifacts.
- Review `cdk diff` before deploying: renamed log-group paths, build environment variables, and other infrastructure identifiers may require updates or resource replacement. This source rename does not migrate deployed AWS resources.

Package publication and the GitHub repository rename are separate release operations; this change does not perform them.

## Why bawlt?

Building AWS infrastructure with CDK means juggling dozens of packages, wiring up observability manually, remembering compliance rules, and repeating boilerplate across every project. bawlt solves this:

| Problem | Without bawlt | With bawlt |
|---------|-------------|-----------|
| **Observability** | Manually configure Logger, Tracer, Metrics per Lambda | Automatic — every handler gets Powertools wired in |
| **Compliance** | Hope you remembered encryption, VPC, and IAM least-privilege | Constructs pass cdk-nag out of the box |
| **Consistency** | Different patterns across repos, different CDK versions | One library, one pattern, one version |
| **Boilerplate** | 50+ lines to set up a Lambda with proper IAM, alarms, tags | 5 lines — the construct handles the rest |
| **Type safety** | `any` creeping in, unvalidated events | Strict TypeScript + Zod, fully typed event handlers |

## Features

### 🏗️ Opinionated CDK Constructs

Every construct extends `BasicConstruct` which automatically applies:
- **Tagging** — Organizational tags propagated to all resources
- **IAM** — Least-privilege permissions with a declarative `grantPermission()` API
- **CloudFormation outputs** — Key ARNs and URLs exported automatically
- **Compliance** — All constructs pass [cdk-nag](https://github.com/cdklabs/cdk-nag) checks

Available constructs: `ApiGateway`, `LambdaFunction`, `EventBridge`, `Sqs`, `DynamoDbTableWithStreams`, `ApiDestination`, and more.

### ⚡ Battery-Included Lambda Handlers

Every handler created with `@bawlt/lambda` automatically includes:
- **[Logger](https://docs.powertools.aws.dev/lambda/typescript/latest/core/logger/)** — Structured JSON logging with correlation IDs
- **[Tracer](https://docs.powertools.aws.dev/lambda/typescript/latest/core/tracer/)** — AWS X-Ray tracing with automatic segment capture
- **Hook system** — `addBeforeHook`, `addAfterHook`, `addErrorHook` for cross-cutting concerns
- **Type-safe events** — Each handler is typed to its event source (API Gateway, SQS, EventBridge, DynamoDB Streams, SNS)

```typescript
// That's it. Logger + Tracer + typed event — zero config.
export const handler = useApiHandler("my-service", async (event, logger) => {
  logger.info("Processing request", { path: event.rawPath });
  return { statusCode: 200, body: JSON.stringify({ ok: true }) };
});
```

### 📊 Monitoring & Observability

- **CloudWatch Alarms** — Constructs create alarms for error rates and latency
- **Structured Logging** — JSON logs with service name, correlation IDs, and cold start detection
- **Distributed Tracing** — X-Ray traces across Lambda → API Gateway → SQS → DynamoDB
- **Metrics** — Custom CloudWatch metrics via Powertools Metrics namespace

### 🤖 AI-Powered CLI

An interactive infrastructure agent powered by Amazon Bedrock that can:
- Generate CDK code from your codebase analysis
- Run AWS Well-Architected Framework reviews (all 6 pillars)
- Suggest cost optimizations
- Support multiple models (Anthropic, Amazon, Meta)

### 🧪 Local Development

Full local testing with [MiniStack](https://www.ministack.org/) (free, open-source AWS emulator):
- Deploy and test CDK stacks locally without AWS credentials
- Hot-reload Lambda functions via CDK hotswap
- Integration tests with Testcontainers

## Lambda runtime

Bawlt's `LambdaFunction` and `DurableLambdaFunction` deploy **Node.js 24.x on ARM64** and bundle TypeScript as ESM targeting Node 24. API handlers, event consumers, pipeline/reviewer functions, local stacks, and scaffolded projects inherit this default. CDK-generated Lambda helpers are also verified on Node.js 24.

Re-synthesize and deploy existing stacks to apply the runtime change. Rebuild any native dependencies for Node.js 24 and ARM64. AgentCore is a separate service and continues to use its Node 22 runtime.

## Architecture

```mermaid
graph LR
    subgraph "bawlt monorepo"
        CDK["@bawlt/cdk<br/>CDK Constructs"]
        Lambda["@bawlt/lambda<br/>Handler Wrappers"]
        CLI["bawlt CLI<br/>AI Infrastructure Agent"]
    end

    CDK -->|uses| Lambda
    CLI -->|generates| CDK
    CLI -->|generates| Lambda

    subgraph "Your Service"
        App["Your App Code"]
    end

    App -->|imports| CDK
    App -->|imports| Lambda
```

## Packages

| Package | Description |
|---------|-------------|
| [`@bawlt/cdk`](./packages/cdk/) | Opinionated CDK constructs with built-in compliance, IAM, alarms, and tags |
| [`@bawlt/lambda`](./packages/lambda/) | Typed Lambda handler wrappers with Powertools (Logger, Tracer, Metrics) |
| [`cli`](./packages/cli/) | AI-powered infrastructure CLI using Amazon Bedrock |

## Quick Start

### Prerequisites

- [Bun](https://bun.sh/) (latest)
- [Docker](https://www.docker.com/) (for local testing with MiniStack)
- Node.js 22+ for development tooling (deployed Lambda functions use Node.js 24)

### Installation

```bash
# Clone and install
git clone https://github.com/jolo-dev/bawlt.git
cd bawlt
bun install
```

### Build & Test

```bash
bun run build    # Build all packages
bun test         # Run all tests (requires Docker for integration tests)
```

### Lint & Format

```bash
bun run lint          # Check
bun run lint:fix      # Auto-fix
```

## Usage

### CDK Constructs

```typescript
import { ApiGateway, LambdaFunction } from "@bawlt/cdk";

const fn = new LambdaFunction(stack, "Handler", {
  entry: "./src/handler.ts",
  serviceName: "my-service",
});

new ApiGateway(stack, "Api", {
  lambdaFunction: fn,
});
```

### Lambda Handlers

```typescript
import { useApiHandler } from "@bawlt/lambda";

export const handler = useApiHandler("my-service", async (event, logger) => {
  logger.info("Request received");
  return {
    statusCode: 200,
    body: JSON.stringify({ message: "Hello World" }),
  };
});
```

### AI CLI

```bash
cd packages/cli
bun run index.ts
```

The CLI connects to Amazon Bedrock, lets you select a model, and provides an interactive agent that can generate infrastructure, run Well-Architected reviews, and optimize costs.

## Local Development

bawlt uses [MiniStack](https://www.ministack.org/) for local AWS testing:

```bash
cd example/some-service
bunx cdk deploy --app "bunx tsx index.ts" --require-approval never
```

See the [example service](./example/some-service/) for a complete working setup.

## Documentation

Full documentation is available at the [bawlt docs site](./docs/), built with Astro Starlight and auto-generated API references via TypeDoc.

```bash
cd docs
bun install
bun run dev    # http://localhost:4321
```

## AI Coding Agents

This repository is configured for use with AI coding agents. See [`AGENTS.md`](./AGENTS.md) for the cross-tool configuration and [`docs/AI_AGENTS.md`](./docs/AI_AGENTS.md) for workflow guidance.

Supported tools: GitHub Copilot, Cursor, Claude Code, Codex CLI, Windsurf, Kiro, and any tool that reads `AGENTS.md`.

## Contributing

See [CONTRIBUTING.md](./CONTRIBUTING.md) for development setup, coding standards, and how to submit changes.

## License

[MIT](./LICENSE)
