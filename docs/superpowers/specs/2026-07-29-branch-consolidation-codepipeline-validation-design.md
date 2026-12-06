# Branch Consolidation and CodePipeline Validation Design

## Goal

Consolidate viable Bawlt development into `main` without reintroducing obsolete or intentionally broken code, then validate the durable-review CodePipeline bridge against the existing real-AWS example deployment using the `jolo` profile.

## Safety boundaries

- Preserve the uncommitted outer-repository edits in `AGENTS.md` and `packages/cdk/tests/codepipeline.test.ts`.
- Do not merge stale checkpoint branches, deliberate evil-test branches, or branches already contained by `main`.
- Do not persist or expose CodePipeline artifact credentials, raw job events, prompts, diffs, comments, or model output.
- Deploy directly from the committed outer-repository copy at `/Users/jolo/Development/bawlt/.worktrees/consolidate-validate/example/durable-lambda-reviewer`; it has no nested Git repository and is isolated from the original nested repository's `pr-test-evil` branch and uncommitted infrastructure edits.
- Review `cdk diff` before deploying and deploy only `CodePipelineReviewerStack`.
- Use AWS profile `jolo` in `eu-central-1`.

## Branch classification and consolidation

The outer repository currently has four classes of branches:

1. **Already incorporated:** `example/ci-test`, `feat/cli-harness-extraction`, `feat/codecommit-construct`, and `emdash/building-library-57o` are ancestors of `main`. They require no merge. Their clean worktrees and local branch references may be removed after verification.
2. **Superseded:** `chore/packages` is 111 commits behind `main`, overlaps nearly every changed file, and has only three untouched `.pi/prompts/*` files. The divergent `entire/*` branches are historical checkpoint/session snapshots with large deletions. These branches must not be merged.
3. **Intentionally broken:** `pr-test-evil` and remote evil-test branches exist to exercise review/build failures. They must not be merged into Bawlt `main`.
4. **Operational branch:** `ops/consolidate-validate` contains only this audit/validation documentation and any narrowly required validation fixes. It is merged only after its tests pass.

Before deleting any worktree or branch, verify that its worktree is clean and that the branch classification still holds. Remote branches are not deleted without a separate explicit request.

## Example deployment isolation

The original `example/durable-lambda-reviewer` directory is a nested Git repository whose `origin` is the existing CodeCommit repository `codepipeline-autoreviewer-demo`. Its working tree remains on `pr-test-evil` with two uncommitted infrastructure edits. Deployment instead runs directly from the outer repository's committed copy at `/Users/jolo/Development/bawlt/.worktrees/consolidate-validate/example/durable-lambda-reviewer`. That directory has no nested `.git`, consumes `@bawlt/cdk` through the outer workspace, and uses the current fluent API already committed in the ops worktree.

Do not make deployment-source edits, create symlinks, regenerate a lockfile, or create another deployment worktree. Before synth, prove the deployment directory is not a nested repository and that its source archive excludes repository metadata and generated/output directories. Supply the selected model only at invocation time with CDK context: `-c reviewerModelId=eu.amazon.nova-2-lite-v1:0`.

The deployment source contains no `evil.ts`; the existing open PR remains the deliberate failure fixture in the original nested repository.

## Migration compatibility

The committed outer example may be updated only to preserve the existing stack's
resource identity. `CodeCommitAutoReviewer` supports migration-only legacy
per-repository construct-ID suffixes: direct multi-repository callers supply a
repository-keyed map, while the single-repository `CodePipeline` and
`CodeCommit` APIs expose one validated suffix and translate it internally.
Defaults remain hashed so punctuation-colliding repository names stay distinct.

For the existing pipeline stack, create and seed `Repository` explicitly, pass
that concrete repository to the fluent source, retain the historical reviewer
suffix, and let CloudFormation own the pipeline name. Active review
coordination must instead use the committed current physical pipeline name.
The safe target diff retains `RepositoryRepository412D33BA`, the pipeline, and
historical per-repository checks/events logical IDs; it must not delete or
replace the repository or pipeline.

## Pre-deployment validation

Run, in order:

1. focused Bawlt Lambda/CDK tests and package builds;
2. example construct/unit tests relevant to `CodePipelineReviewerStack`;
3. CDK synth for `CodePipelineReviewerStack` with `-c reviewerModelId=eu.amazon.nova-2-lite-v1:0`;
4. `AWS_PROFILE=jolo` CDK diff against the deployed stack with the same context override.

The diff must show the expected bridge architecture: six V2 pipeline variables, ordinary bridge Lambda action, bridge and reconciler functions, DynamoDB GSIs, one-minute reconciliation rule, environment variables, and callback IAM. Unexpected replacements, repository deletion, or unrelated stack changes stop deployment for review.

## Deployment and real-AWS validation

Deploy only `CodePipelineReviewerStack` with profile `jolo` and no interactive approval after the diff is accepted. After CloudFormation reaches `UPDATE_COMPLETE`, verify through AWS APIs that:

- the pipeline is V2 and declares all six Bawlt variables;
- `AIReview` invokes the ordinary bridge function by function name, not a durable ARN or `$LATEST`;
- sanitized user parameters contain only execution and Bawlt variable references;
- bridge and reconciler Lambdas, DynamoDB GSIs, and the static EventBridge rule exist;
- IAM allows the reconciler's bounded CodePipeline callbacks.

Trigger the existing open PR #49 by pushing an empty commit to `pr-test-evil`. This creates a new source revision without changing the deliberate failing fixture. Observe the lifecycle until terminal or until a documented bounded timeout:

1. router refetches authoritative PR state;
2. pipeline starts with the exact new source revision and sanitized variables;
3. bridge persists only normalized metadata;
4. durable reviewer records an immutable outcome;
5. reconciler performs the delayed idempotent callback;
6. `AIReview` reaches a terminal state independently of the deliberately failing Build action.

The overall pipeline is expected to fail because `src/evil.ts` intentionally contains TypeScript errors. That failure is acceptable only if `AIReview` itself no longer fails with the invalid-function-name configuration error and follows the designed outcome policy.

## Failure handling

- If tests, synth, or diff fail, diagnose before deployment.
- If deployment fails, capture CloudFormation events and leave the existing stack recoverable; do not destroy it.
- If the pipeline starts at the wrong revision or contains unsafe parameters, stop validation and fix the transport/wiring.
- If callback reconciliation remains pending beyond the configured deadline, inspect normalized DynamoDB state and metadata-only logs without exposing protected content.
- Preserve all pre-existing local changes and report every branch retained, removed, or skipped with the reason.

## Completion criteria

- No broken or superseded branch is merged.
- Clean worktrees for already-incorporated branches are removed.
- Bawlt `main` contains all viable work and passes the focused feature suites/builds.
- `CodePipelineReviewerStack` deploys successfully with the bridge architecture.
- A real PR execution proves exact-revision start and delayed `AIReview` callback behavior, or any residual AWS issue is documented with concrete evidence.
