# Introducing bawlt Blog Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Create a 1,500–2,200 word Markdown blog post explaining what bawlt is, why it exists, and the infrastructure problem it solves.

**Architecture:** Use a problem → solution → real example narrative. Start with the repeated operational burden of AWS projects, introduce bawlt's principles and package boundaries, then ground the explanation in a small Lambda-backed service. Mention CodeCommit and CodePipeline as future use-case posts rather than explaining those workflows here. The final artifact lives in the user's Obsidian Vault, not in the repository.

**Tech Stack:** Markdown, Mermaid, TypeScript examples, repository sources from `@bawlt/cdk`, `@bawlt/lambda`, and `@bawlt/cli`.

---

## Source map

- `README.md`: project positioning, package descriptions, principles, prerequisites, and usage examples.
- `packages/cdk/index.ts`: public CDK exports.
- `packages/cdk/src/basic-construct.ts`: shared construct behavior and policy abstraction.
- `packages/cdk/src/lambda-function.ts`: Node.js 22 Lambda defaults, ARM64, bundling, alarms.
- `packages/cdk/src/apigateway.ts`: API Gateway integration with a Lambda construct.
- `packages/cdk/src/durable-lambda-function.ts`: durable execution configuration, aliases, and grants.
- `packages/lambda/index.ts`: public handler wrapper exports.
- `packages/lambda/src/base/handler-factory.ts`: shared Powertools and hook behavior.
- `packages/lambda/src/api-handler.ts`: typed API handler wrapper example.
- `packages/lambda/src/durable-handler.ts`: durable handler observability wrapper.
- `packages/cli/index.ts`: CLI flow, scaffolding, initialization commands, and Bedrock agent entry point.

## Task 1: Verify repository facts

**Files:**
- Read only: `README.md`, every source file explicitly listed in the Source map above, and `packages/*/package.json`.
- Do not modify: existing source files or the user's unrelated working-tree change at `packages/cdk/tests/codepipeline.test.ts`.

- [ ] **Step 1: Confirm public package boundaries**

  Verify that examples use only currently exported symbols and that the article distinguishes reusable libraries from the CLI.

- [ ] **Step 2: Confirm the bounded service example**

  Verify the article can accurately describe the `LambdaFunction` + `ApiGateway` composition and the `useApiHandler` wrapper. Confirm that CodeCommit and CodePipeline are only named as future use-case topics, without importing implementation details from those workflows.

- [ ] **Step 3: Confirm runtime wording**

  State that Bun is repository tooling/package management/testing and Node.js 22 is the Lambda runtime. Avoid describing Bun as the deployed Lambda runtime.

## Task 2: Draft the blog post

**Files:**
- Create: `/Users/jolo/Documents/Obsidian Vault/Blogs/Bawlt — Opinionated AWS Infrastructure.md`

- [ ] **Step 1: Write the narrative opening and problem statement**

  Explain that AWS/CDK provide primitives but teams repeatedly reconstruct observability, IAM, compliance, packaging, and event-driven workflow patterns. Include the additional problem of AI-generated infrastructure that can be fast but needs project-specific guardrails. Frame bawlt as an attempt to encode reliable defaults without hiding AWS.

- [ ] **Step 2: Explain what bawlt is and its principles**

  Introduce the TypeScript monorepo and explain useful opinions, batteries-included behavior, type/runtime safety, composability, and local/integration testing. Accurately mention AWS CDK, Zod, AWS Lambda Powertools, Node.js 22, and Bun's role as repository tooling/package management/testing. Keep the language practical rather than promotional.

- [ ] **Step 3: Explain the three packages**

  Cover `@bawlt/cdk`, `@bawlt/lambda`, and `@bawlt/cli` with concise, source-verified descriptions. For `@bawlt/cdk`, explicitly cover constructs, tags, IAM, alarms, cdk-nag-oriented compliance, and durable Lambda support. For `@bawlt/lambda`, explicitly cover typed handlers, Powertools, hooks, and durable execution support. For `@bawlt/cli`, explicitly cover scaffolding and Bedrock-backed infrastructure assistance. Mention CodeCommit and CodePipeline only as future series topics; their workflow and CodeCommit/CodePipeline-specific initialization details are deferred to separate posts. Include exactly two short TypeScript examples (one CDK construct example and one Lambda handler example) plus one short `bawlt init` shell example.

- [ ] **Step 4: Add the bounded service example**

  Show how a small service composes `LambdaFunction` with `ApiGateway` and uses `useApiHandler` for the runtime handler. Explain that bawlt supplies defaults and integration points while the application still owns its business logic.

- [ ] **Step 5: Add a bounded Mermaid diagram**

  Draw bawlt's developer-facing packages separately from AWS runtime/deployment resources. Show only supported relationships and do not imply that `@bawlt/lambda` creates resources. Label CodeCommit and CodePipeline as future use-case topics rather than expanding their runtime architecture here.

- [ ] **Step 6: Close with boundaries and trade-offs**

  State what bawlt is not: it is not a replacement for AWS/CDK, application architecture, or engineering judgment. Explain the intended outcome and acknowledge that opinions may not fit every team.

## Task 3: Validate the artifact

**Files:**
- Read: `/Users/jolo/Documents/Obsidian Vault/Blogs/Bawlt — Opinionated AWS Infrastructure.md`

- [ ] **Step 1: Check length and structure**

  Run:
  ```bash
  wc -w "/Users/jolo/Documents/Obsidian Vault/Blogs/Bawlt — Opinionated AWS Infrastructure.md"
  mermaid_count=$(rg --no-filename -c '^```mermaid$' "/Users/jolo/Documents/Obsidian Vault/Blogs/Bawlt — Opinionated AWS Infrastructure.md" || true)
  typescript_count=$(rg --no-filename -c '^```typescript$' "/Users/jolo/Documents/Obsidian Vault/Blogs/Bawlt — Opinionated AWS Infrastructure.md" || true)
  shell_count=$(rg --no-filename -c '^```(bash|sh|shell)$' "/Users/jolo/Documents/Obsidian Vault/Blogs/Bawlt — Opinionated AWS Infrastructure.md" || true)
  test "$mermaid_count" -eq 1
  test "$typescript_count" -eq 2
  test "$shell_count" -eq 1
  word_count=$(wc -w < "/Users/jolo/Documents/Obsidian Vault/Blogs/Bawlt — Opinionated AWS Infrastructure.md")
  test "$word_count" -ge 1500
  test "$word_count" -le 2200
  rg -n '^#|^```' "/Users/jolo/Documents/Obsidian Vault/Blogs/Bawlt — Opinionated AWS Infrastructure.md"
  ```
  Expected: 1,500–2,200 words, a clear title and headings, exactly two TypeScript fences, exactly one shell fence, and exactly one Mermaid diagram.

- [ ] **Step 2: Check for unsupported or misleading wording**

  Search the article for claims about production adoption, unsupported personal history or origin claims, guaranteed compliance, Bun as a Lambda runtime, or bawlt replacing AWS/CDK. Revise any such claims.

- [ ] **Step 3: Re-read for narrative quality**

  Confirm the opening is accessible, technical depth increases gradually, package boundaries are clear, and the small service example answers why bawlt exists rather than becoming unrelated API documentation. Confirm CodeCommit and CodePipeline appear only as deferred series topics.

- [ ] **Step 4: Report the output path**

  Final response should clearly identify the created Markdown file. Do not modify unrelated repository files.
