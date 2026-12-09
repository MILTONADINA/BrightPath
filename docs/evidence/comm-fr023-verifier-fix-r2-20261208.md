# FR-023 independent-verifier fixes, round 2 (2026-12-08)

All sections preceding "Final continuation" were inherited from interrupted
workers. They are retained as historical evidence, not represented as commands
run by the final continuation. Only the final section records that session's
verification.

Scope: bounded repository correction, not canonical backend verification, graph
convergence, release admission, migration application or production closure. The
controlling acceptance IDs remain BP-BLUEPRINT-0301-R02-AC-001 and
BP-BLUEPRINT-0478-R04-AC-001 in feature-09 FR-023. The CTO's task explicitly
requires reference-only dispatch queues and a mutation-sensitive intent-lock
proof.

## Changes and decisions taken

- Reference acceptance no longer copies content to `comm_outbox`. The new
  forward migration makes `body` nullable, removes the duplicate body only from
  rows with `recipient_operation_id`, and checks that reference rows cannot
  retain content. The accepted message snapshot is preserved. The separately
  contracted legacy raw SMS enqueue keeps its non-null body; its behavior is
  covered by the existing enqueue and worker suites. No existing migration was
  changed.
- The worker resolves content from `comm_messages` using message ID, tenant,
  school, sender, purpose and accepted state. Budget revalidation uses that
  resolved body. Current-source/authority validation compares against the scoped
  accepted snapshot, not a queued body; only the transient resolved body is
  passed to the provider effect. Neither recheck nor effect writes content to
  the queue.
- The catalogue child fixture explicitly clears inherited `effect_bound`. The
  existing unbounded-child assertion remains unchanged.
- The reference fixture no longer serializes transaction entry. It models keyed
  intent locks only when the production advisory-lock query executes, retains
  the existing budget-lock double, and snapshots rollback state after acquiring
  the intent lock. A barrier test proves unlocked transactions can overlap. The
  fifty-replay test requires exactly one non-replayed acceptance as well as the
  existing message/operation/outbox/provider assertions.
- Registered the new PGlite privacy suite in existing gate [73], floor 2,
  without changing any existing floor, baseline or ratchet. This uses the
  standing CTO authorization for one forward migration and test registration.
  Feature-09's bounded evidence section now states the queue-privacy contract
  explicitly.
- Local Prisma generation used `DOTENV_CONFIG_PATH=/dev/null`; the installed
  generated client's metadata reports `GENERATED_OUTBOX_BODY_NULLABLE=true`. No
  controller/DTO/public API changed, so no API projection change is authored.

## Reproduction, correction and mutations

All Jest commands below run from `backend/` with
`NODE_PATH="$PWD/../node_modules/.pnpm/tslib@2.8.1/node_modules"` and
`--runTestsByPath` plus `--maxWorkers=2`.

1. Privacy tests were added before production changes. The original reference
   suite failed with `Received: "Meeting tomorrow"` at the queue-null assertion;
   it also exposed acceptance-snapshot purpose mismatch and null-body budget
   revalidation failures. Output: `PRIVACY_RED_EXIT=1`,
   `Tests:       3 failed, 21 passed, 24 total`. After correction:
   `PRIVACY_GREEN_EXIT=0`, `Tests:       24 passed, 24 total`.
2. The existing `adr007-totality.spec.ts` reproduced the unbounded-child
   failure: `CATALOGUE_RED_EXIT=1`,
   `Tests:       1 failed, 10 passed, 11 total`. Explicitly clearing the fixture
   bound yielded `CATALOGUE_GREEN_EXIT=0`, `Tests:       11 passed, 11 total`.
3. The new transaction-entry barrier test failed on the unconditional
   serializer: `FIXTURE_RED_EXIT=1`, `Expected: true`, `Received: false`.
   Replacing it with the lock-aware fixture yielded `LOCK_AWARE_GREEN_EXIT=0`,
   `Tests:       25 passed, 25 total`.
4. Mutation: restored the queue `body` write and removed the child fixture's
   `effect_bound: undefined`, then ran both reference and totality suites.
   `PRIVACY_AND_CATALOGUE_MUTATION_EXIT=1`,
   `Tests:       2 failed, 34 passed, 36 total`.
5. Mutation: removed the production advisory intent-lock query. The reference
   suite failed at the single-new-acceptance assertion with
   `Expected length: 1`, `Received length: 50`, `INTENT_LOCK_MUTATION_EXIT=1`.
6. Mutation: removed the new migration's privacy CHECK. Running
   `node --test scripts/comm-dispatch-queue-privacy.pglite.test.mjs` produced
   `AssertionError [ERR_ASSERTION]: Missing expected rejection.` and
   `QUEUE_CONSTRAINT_MUTATION_EXIT=1`. The constraint was restored.
7. Restored migration checks:
   `node --test scripts/comm-dispatch-queue-privacy.pglite.test.mjs supabase/migrations/tests/comm-dispatch-messages.test.mjs supabase/migrations/tests/comm-dispatch-reference-contract.test.mjs`
   returned `RESTORED_MIGRATIONS_EXIT=0`, `ℹ pass 4`, `ℹ fail 0`.
8. Final restored outbox + release-catalogue run:
   `specs=(src/communication/outbox/*.spec.ts src/release-catalogue/*.spec.ts); pnpm exec jest --runTestsByPath "${specs[@]}" --maxWorkers=2 --testTimeout=30000`
   returned `FINAL_SCOPED_RETRY_EXIT=0`, `Test Suites: 38 passed, 38 total`,
   `Tests:       450 passed, 450 total`. A fresh foreground confirmation
   returned the same suite/test counts and `FINAL_SCOPED_CONFIRM_EXIT=0`. Jest
   emitted its worker-exit warning; neither that warning nor the earlier timeout
   attempts is hidden or called canonical coverage evidence. The command-line
   timeout allowance addresses observed five-second test deadlines; no assertion
   or checked-in test timeout was changed.

## Failed attempts retained, not claimed green

- The first foreground Prisma generation timed out; the direct installed CLI
  retry completed with `PRISMA_GENERATE_RETRY_EXIT=0`.
- A typecheck started before that generation completed saw the old required-body
  type
  (`Property 'body' is missing ... but required in type 'comm_outboxCreateManyInput'`),
  `BACKEND_TYPECHECK_EXIT=2`. The post-generation typecheck is recorded
  separately.
- The broad communication/release-catalogue diagnostic run returned
  `TOUCHED_SUITES_EXIT=1`, `Test Suites: 2 failed, 305 passed, 307 total`.
  `sms-budget-operator.spec.ts` saw an ENOENT for the generated Prisma client's
  `default.js`; `adr007-release-exclusion.spec.ts` exceeded 5000 ms. Both were
  retried after generation, with `--maxWorkers=2 --testTimeout=30000`:
  `MODULE_RETRIES_EXIT=0`, `Test Suites: 2 passed, 2 total`,
  `Tests:       15 passed, 15 total`. The broad run itself is not called green.
- The first final scoped run returned `FINAL_SCOPED_SUITES_EXIT=1` because
  `fr-023-gate-recheck.spec.ts` exceeded 5000 ms. The complete scoped rerun
  above passed. All failed attempts remain distinct from the restored passing
  run.
- The first foreground god-file check printed its success and exit marker but
  the command wrapper timed out. The background retry completed with observed
  exit 0 (`GOD_FILES_RETRY_EXIT=0`).
- A preliminary suppression comparison used the wrong two-dot/worktree scope and
  included unrelated origin/dev differences. The requested merge-base diff plus
  this task's working diff reports `MERGE_BASE_ADDED_SUPPRESSIONS=0` and
  `MERGE_BASE_SUPPRESSION_SELF_CHECK_EXIT=0`.

## Self-check and same-shape sweep

The self-check ran. Observed exit-zero checks: prettier on changed code; backend
changed-file ESLint with zero warnings; recommended JS ESLint for the new
script; `bash -n scripts/ci-local-gates.sh`; spec traceability; tenancy
invariants; behavioural proofs; ratchet maintenance policy; migration review and
its selftest; gate floors; god-file caps; Prisma validation; OpenAPI breaking
and response schemas; merge-base added-line suppression scan;
`git diff --check`. The only changed service is the worker, within the 200-line
cap. No test assertion was removed, replaced or weakened. New Node tests are
registered at gate [73]; existing Jest files remain automatically discovered. No
portal tests were edited.

The backend-wide enqueue/read sweep found two production Prisma outbox writers:
`comm-dispatch-accept.helper.ts:239` (corrected reference acceptance) and
`comm-outbox-enqueue.helper.ts:191` (legacy raw SMS, body at line 198 retained
intentionally). The only remaining queue-body read for effects is the explicit
legacy branch in `comm-dispatch-effect-authority.helper.ts:14`.
`comm-outbox-transition.helper.ts:47` still returns the nullable database column
for legacy compatibility, but reference recheck/effect no longer uses it as
content authority. No `comm_messages` update/upsert writer was found in backend
source; acceptance creates its snapshot at `comm-dispatch-accept.helper.ts:208`.

## Remaining evidence boundary

- Full census (G5.5/G3.3/G3.6/projected-response): NOT RUN (orchestrator), as
  explicitly directed in this task.
- Full backend/portal/Flutter suites and canonical coverage: NOT RUN
  (orchestrator). Scoped Jest is diagnostic evidence, not a canonical receipt.
- Optional portal-wide typecheck: NOT RUN; no portal-wide completion claim.
- Real PostgreSQL durability and separate-process worker death: NOT_PROVEN. The
  existing FR-023 acceptance-row marker remains unchanged; PGlite and the
  lock-aware transaction double do not establish those properties.
- No migrations were applied to a shared/local Supabase stack or production; no
  deployment, provider activation, profile admission or push is performed.

## Resumed-session verification (2026-12-08)

### Decisions taken

- Preserved and reviewed the inherited changes rather than discarding them.
- Kept the forward migration's legacy/raw-SMS compatibility contract. No new
  tables or RLS exceptions were needed.
- Added INV-DATA-033 (origin/dev DATA maximum 013 plus the authorized 20-ID
  offset) and linked feature-09's bounded FR-023 evidence. Existing acceptance
  rows retain NOT_PROVEN for real PostgreSQL and separate-process worker death.
- Retained gate [73]'s new privacy suite at floor 2 without changing existing
  floors, baselines or ratchets. No DTO/controller/public interface was changed.
- Used an in-memory SQL mutation in a temporary copy of the privacy test, so the
  migration itself did not need to be edited for the mutation. Removed the
  temporary test after observing its failure.
- Full census and full backend/portal/Flutter suites: NOT RUN (orchestrator).
  Optional portal typecheck: NOT RUN; no portal files were changed by this task.

### Red, green and mutation results observed in this session

Jest runs use `NODE_PATH="$PWD/../node_modules/.pnpm/tslib@2.8.1/node_modules"`,
`--runTestsByPath`, `--maxWorkers=2`, and `--testTimeout=30000` from backend/.
Focused red probes use only `--testNamePattern`, not checked-in skip markers.

1. Reinserted the original queue body write, then ran the reference suite's
   `keeps reference-dispatch queue payloads` test. It failed at the queue-null
   assertion: `Received: "Meeting tomorrow"`, `PRIVACY_REPRO_EXIT=1`. Removed
   the write and ran the full reference suite:
   `Tests:       25 passed, 25 total`, `PRIVACY_RESTORED_EXIT=0`.
2. Removed the child fixture's explicit undefined bound and ran
   `src/release-catalogue/adr007-totality.spec.ts`. The unchanged
   unbounded-child assertion failed:
   `Tests:       1 failed, 10 passed, 11 total`, `CATALOGUE_REPRO_EXIT=1`.
   Restored the explicit clear and reran: `Tests:       11 passed, 11 total`,
   `CATALOGUE_RESTORED_EXIT=0`.
3. Temporarily serialized transaction entry in the reference fixture. Its
   `concurrency fixture` barrier test failed with `Expected: true`,
   `Received: false`, `SERIALIZER_REPRO_EXIT=1`. Removed the serializer and ran
   the full reference suite: `Tests:       25 passed, 25 total`,
   `LOCK_AWARE_RESTORED_EXIT=0`.
4. Mutated the queue-body write, catalogue fixture bound and production advisory
   lock together. Both suites failed with one failure per finding:
   `Tests:       3 failed, 33 passed, 36 total`,
   `PRIVACY_LOCK_CATALOGUE_MUTATION_EXIT=1`.
5. Restored the queue/privacy and catalogue fixes, leaving ONLY the production
   advisory lock removed, and ran the `fifty replays` test. It failed at the
   single-new-acceptance assertion: `Expected length: 1`, `Received length: 50`,
   `INTENT_LOCK_ONLY_MUTATION_EXIT=1`. The advisory lock was then restored.
6. The in-memory migration mutation removed only the privacy CHECK from the SQL
   passed into PGlite. The test failed with
   `AssertionError [ERR_ASSERTION]: Missing expected rejection.` and
   `QUEUE_CONSTRAINT_IN_MEMORY_MUTATION_EXIT=1`. The unchanged real migration
   was exercised again: `QUEUE_PRIVACY_RESTORED_EXIT=0`, `ℹ pass 2`, `ℹ fail 0`.
7. Restored outbox plus release-catalogue suites:
   `specs=(src/communication/outbox/*.spec.ts src/release-catalogue/*.spec.ts); NODE_PATH="$PWD/../node_modules/.pnpm/tslib@2.8.1/node_modules" pnpm exec jest --runTestsByPath "${specs[@]}" --maxWorkers=2 --testTimeout=30000`
   returned `Test Suites: 38 passed, 38 total`,
   `Tests:       450 passed, 450 total`, `RESTORED_TOUCHED_SUITES_EXIT=0`.
8. Additional touched-module checks were split into disjoint path lists:
   `src/communication/**/*.spec.ts` plus `src/release-catalogue/*.spec.ts`
   (nested communication paths) returned `Test Suites: 113 passed, 113 total`,
   `Tests:       1186 passed, 1186 total`,
   `COMMUNICATION_RELEASE_MODULES_EXIT=0`. Direct `src/communication/*.spec.ts`
   returned `Test Suites: 87 passed, 87 total`,
   `Tests:       1118 passed, 1118 total`, `COMMUNICATION_ROOT_SUITES_EXIT=0`.
   These are scoped diagnostic runs, not the canonical full-backend receipt.
9. `node --test scripts/comm-dispatch-queue-privacy.pglite.test.mjs supabase/migrations/tests/comm-dispatch-messages.test.mjs supabase/migrations/tests/comm-dispatch-reference-contract.test.mjs`
   returned `MIGRATION_RESTORED_EXIT=0`, `ℹ pass 4`, `ℹ fail 0`.

### Self-check and remaining limits

The self-check ran in this session. Observed command exit markers:

- Backend production typecheck, background log, 8 GB Node heap:
  `BACKEND_TYPECHECK_EXIT=0`. The log contained npm command notices and no TS
  errors; the temporary log was removed after inspection.
- Prettier: `PRETTIER_EXIT=0`; changed backend TypeScript ESLint with zero
  warnings: `CHANGED_BACKEND_ESLINT_EXIT=0`.
- New Node suite: `NEW_SCRIPT_FORMAT_ESLINT_EXIT=0`, using recommended JS rules.
  The first ESLint attempt failed because the script was outside the backend
  base path; a root retry exposed the URL global. Explicitly imported URL from
  node:url, formatted, then linted successfully from the root. Neither failed
  invocation is claimed green.
- Spec traceability: `UPDATED_TRACEABILITY_EXIT=0`; tenancy: `TENANCY_EXIT=0`;
  behavioural proofs: `BEHAVIOURAL_PROOFS_EXIT=0`; ratchet maintenance policy:
  `RATCHET_POLICY_EXIT=0`.
- Migration review and selftest: `MIGRATION_REVIEW_EXIT=0`; gate floors:
  `GATE_FLOORS_EXIT=0`; gate shell syntax: `GATE_SHELL_SYNTAX_EXIT=0`.
- God-file caps: `GOD_FILES_EXIT=0`; Prisma validation (dotenv disabled and
  localhost placeholder datasource): `PRISMA_VALIDATE_EXIT=0`.
- OpenAPI backward compatibility: `OPENAPI_BREAKING_EXIT=0`; response schemas:
  `OPENAPI_RESPONSE_SCHEMAS_EXIT=0`.
- Requested merge-base diff plus this task's working diff:
  `MERGE_BASE_ADDED_SUPPRESSIONS=0`, `SUPPRESSION_SELF_CHECK_EXIT=0`.
- Whitespace/conflict check: `DIFF_CHECK_EXIT=0`.

The same-shape sweep reconfirmed only two production Prisma queue writers:
`comm-dispatch-accept.helper.ts:239` (reference-only after correction) and
`comm-outbox-enqueue.helper.ts:191` (legacy body at line 198 intentionally
kept). The only effect-path queue-body read is the legacy branch in
`comm-dispatch-effect-authority.helper.ts:14`; the claim SQL still returns the
nullable column at `comm-outbox-transition.helper.ts:47` for that legacy path.
No accepted-message update/upsert writer was found in backend source. No test
assertion was removed, replaced, weakened or skipped. No baseline or ratchet was
changed. No live provider or deployment evidence is claimed.

The first OpenAPI freshness attempt used an in-repository docs scratch directory
to obey path scope; compilation completed but export failed with
`ReferenceError: exports is not defined in ES module scope` because the root
package is ESM. It returned `OPENAPI_FRESHNESS_EXIT=1`. The retry uses a fresh
in-repository scratch directory under backend's CommonJS package scope; its
observed result was still pending when that worker was interrupted.

## Final continuation (2026-12-08, job 20261208-125455)

### Decisions taken

- Read and retained the inherited implementation, tests, forward migration and
  gate registration; reproduced the verifier's findings against those tests.
- Kept the reference-only privacy contract in INV-DATA-033. The observed
  origin/dev DATA maximum is 13; the authorized offset gives 33.
- Preserved legacy raw-SMS bodies while removing only duplicated reference queue
  content. No existing migration was edited. The migration is tested in PGlite,
  not applied to shared Supabase or production.
- Kept real PostgreSQL durability and separate-process worker death NOT_PROVEN.
  A lock-aware transaction double is not authoritative database evidence.
- Kept the new Node suite in existing gate [73] at floor 2. No existing gate
  floor, baseline, ratchet or assertion was weakened. No DTO/controller change
  was needed, and no generated client projection was hand-edited.
- Re-ran OpenAPI freshness with TMPDIR pointing to backend's CommonJS package
  scope; the gate owns and removes its temporary build directory. No repository
  configuration was changed to accommodate the check.
- Removed the inherited process-sampling debug artifact after reading it; the
  observed output is `INHERITED_PROCESS_SAMPLE_REVIEWED_LINES=6315` and
  `INHERITED_DEBUG_ARTIFACT_REMOVAL_EXIT=0`.

### Test-first reproductions and restored runs

The inherited regression tests were already present before these probes. Jest
commands ran from backend/ with
`NODE_PATH="$PWD/../node_modules/.pnpm/tslib@2.8.1/node_modules"`,
`--runTestsByPath`, `--maxWorkers=2`, and `--testTimeout=30000`.

1. Reintroduced the original queue body write and ran the reference suite with
   `--testNamePattern='keeps reference-dispatch queue payloads'`. It failed at
   the queue-null assertion: `Received: "Meeting tomorrow"`,
   `PRIVACY_RED_EXIT=1`. Removed that write and ran the entire reference suite:
   `Tests:       25 passed, 25 total`, `PRIVACY_GREEN_EXIT=0`.
2. Removed the fixture's explicit `effect_bound: undefined` and ran
   `src/release-catalogue/adr007-totality.spec.ts`. The unchanged
   unbounded-child assertion failed:
   `Tests:       1 failed, 10 passed, 11 total`, `CATALOGUE_RED_EXIT=1`.
   Restored the explicit clear and reran: `Tests:       11 passed, 11 total`,
   `CATALOGUE_GREEN_EXIT=0`.
3. Temporarily serialized transaction entry in the reference fixture and ran the
   reference suite with `--testNamePattern='concurrency fixture'`. The barrier
   assertion failed: `Expected: true`, `Received: false`,
   `SERIALIZER_RED_EXIT=1`. Removed that serializer and ran the full reference
   suite: `Tests:       25 passed, 25 total`, `LOCK_AWARE_GREEN_EXIT=0`.

### Mutations and final restored tests

- Removed only the production advisory intent-lock query and ran the reference
  suite with `--testNamePattern='fifty replays'`. The controlling assertion
  failed: `Expected length: 1`, `Received length: 50`,
  `INTENT_LOCK_MUTATION_EXIT=1`. Restored the advisory query.
- Reintroduced the queue body write and set the catalogue child bound to 500.
  Ran both the reference and totality suites. Each finding caused its own
  failure: `Tests:       2 failed, 34 passed, 36 total`,
  `PRIVACY_CATALOGUE_MUTATION_EXIT=1`. Restored both fixes.
- Created a temporary copy of the privacy test that removed only the privacy
  CHECK from the SQL passed to PGlite, without editing the migration. Running
  `node --test scripts/comm-dispatch-queue-privacy.mutation.test.mjs` failed:
  `AssertionError [ERR_ASSERTION]: Missing expected rejection.`,
  `QUEUE_CHECK_MUTATION_EXIT=1`. Removed the temporary test.
- Restored outbox/release-catalogue command:
  `specs=(src/communication/outbox/*.spec.ts src/release-catalogue/*.spec.ts); NODE_PATH="$PWD/../node_modules/.pnpm/tslib@2.8.1/node_modules" pnpm exec jest --runTestsByPath "${specs[@]}" --maxWorkers=2 --testTimeout=30000`.
  Output: `Test Suites: 38 passed, 38 total`,
  `Tests:       450 passed, 450 total`, `RESTORED_TOUCHED_SUITES_EXIT=0`.
- Additional scoped command:
  `specs=(src/communication/*.spec.ts src/communication/**/*.spec.ts src/release-catalogue/*.spec.ts); NODE_PATH="$PWD/../node_modules/.pnpm/tslib@2.8.1/node_modules" pnpm exec jest --runTestsByPath "${specs[@]}" --maxWorkers=2 --testTimeout=30000`.
  Output: `Test Suites: 200 passed, 200 total`,
  `Tests:       2304 passed, 2304 total`,
  `COMMUNICATION_RELEASE_MODULES_EXIT=0`. This is the shell-expanded scoped
  list, not the whole backend suite or a canonical coverage receipt. Test
  doubles emitted denial/error-path logs and notification-fixture warnings;
  those are not live-provider observations.
- Restored migration command:
  `node --test scripts/comm-dispatch-queue-privacy.pglite.test.mjs supabase/migrations/tests/comm-dispatch-messages.test.mjs supabase/migrations/tests/comm-dispatch-reference-contract.test.mjs`.
  Output: `ℹ pass 4`, `ℹ fail 0`, `RESTORED_MIGRATIONS_EXIT=0`.

### Self-check

The self-check ran in this continuation. Observed exit-zero markers:

- Changed TypeScript prettier: `PRETTIER_CODE_EXIT=0`; changed backend
  TypeScript ESLint, zero warnings: `CHANGED_BACKEND_ESLINT_EXIT=0`.
- New Node test prettier and recommended JS ESLint, zero warnings:
  `NEW_SCRIPT_ESLINT_EXIT=0`.
- `node scripts/check-spec-traceability.mjs`: `TRACEABILITY_EXIT=0`.
- `node scripts/check-tenancy-invariants.mjs`: `TENANCY_EXIT=0`.
- `node scripts/check-behavioural-proofs.mjs`: `BEHAVIOURAL_PROOFS_EXIT=0`.
- `node scripts/check-ratchet-maintenance-policy.mjs`: `RATCHET_POLICY_EXIT=0`.
- `node scripts/check-migration-review.mjs --selftest && node scripts/check-migration-review.mjs`:
  `MIGRATION_REVIEW_EXIT=0`.
- `node scripts/check-gate-floors.mjs`: `GATE_FLOORS_EXIT=0`.
- `python3 scripts/code-quality-subgates.py god-files`: `GOD_FILES_EXIT=0`.
- `bash -n scripts/ci-local-gates.sh`: `GATE_SHELL_SYNTAX_EXIT=0`.
- Prisma validate with dotenv disabled and localhost placeholder datasource:
  `PRISMA_VALIDATE_EXIT=0`.
- `node scripts/check-openapi-breaking.mjs`: `OPENAPI_BREAKING_EXIT=0`.
- `node scripts/check-openapi-response-schemas.mjs`:
  `OPENAPI_RESPONSE_SCHEMAS_EXIT=0`.
- Added-line scan of `git diff origin/dev...HEAD` plus the task working diff:
  `MERGE_BASE_ADDED_SUPPRESSIONS=0`, `SUPPRESSION_SELF_CHECK_EXIT=0`.
- `git diff --check`: `DIFF_CHECK_EXIT=0`.
- Restored production typecheck, background, 8 GB Node heap:
  `RESTORED_BACKEND_TYPECHECK_EXIT=0`; its log contains npm notices and no TS
  diagnostics. Scoped Jest alone would not establish this property.
- Restored OpenAPI freshness:
  `TMPDIR="$PWD/backend" node scripts/check-openapi-freshness.mjs`, with output
  captured under docs/evidence, returned `RESTORED_OPENAPI_FRESHNESS_EXIT=0`.
  Its log states
  `PASS: backend/openapi.json exactly matches a fresh deterministic export`.
  This final run followed restoration of every source mutation; the earlier
  successful run is not used as exact-restored-tree evidence.

Same-shape sweep: only two production Prisma enqueue writers were found:
`comm-dispatch-accept.helper.ts:239` (reference rows corrected) and
`comm-outbox-enqueue.helper.ts:191` (legacy body at line 198 intentionally
retained). `comm-dispatch-effect-authority.helper.ts:14` is the only effect-path
queue-body read, exclusively for legacy rows. Claim SQL still returns the
nullable column at `comm-outbox-transition.helper.ts:47` for that path. No
accepted-message update/upsert writer was found in backend source. No assertion
was deleted/replaced; no new checked-in skip or lint/type suppression was added.

### Remaining evidence boundary

- Full census (G5.5/G3.3/G3.6/projected-response): NOT RUN (orchestrator).
- Full backend/portal/Flutter suites and canonical coverage: NOT RUN
  (orchestrator).
- Optional portal-wide typecheck: NOT RUN; no portal-wide typecheck pass
  claimed.
- Real PostgreSQL durability and separate-process worker death: NOT_PROVEN.
- No deployment, shared-stack reset, migration apply, provider activation,
  profile admission or push was performed.
