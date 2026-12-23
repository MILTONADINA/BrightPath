# Task: Continue, with the answers below: Build the lifecycle of 6 tables that product code reads but nothing writes (platform operations: provider callback accounts, evidence holds, operation catalogue records, webhook and job retention policies, national exam results)

Class: build (continuation). Clone: this checkout, on its current branch `feature/nb-platform-ops-20261222`. Stay on that branch, commit there, do
not push.

Earlier work: job `20261222-112908-sonnet-bld-nb-platform-ops-1222` worked in this clone and stopped before finishing. Read its evidence file under `docs/evidence/`
and its commits first; do not redo what is committed and proven.
PREDECESSOR-ANSWERED: CTO 12-22: round 1 is kept (six lifecycles coded; both security findings on evidence holds fixed). Three things keep this branch out of the wiring, and this round removes them. (1) Round 1 edited two files outside its lanes: scripts/check-tenancy-invariants.mjs (the TRIAGE_SHA256 pin) and scripts/tenancy-blindspot-triage.md (two line citations). A pin is never a builder's to move. (2) It added 25 casts (`as unknown as`) in new spec files; casts and suppressions are forbidden in specs too. (3) Its own report lists hold bypasses it left open. My pick on J170: keep the lifecycle as built and list "retire the table" for the owner. New migrations this round use only timestamps starting 20261223213 (additive only; an existing migration is never edited).

## Spec and acceptance criteria for this round (spec first: spec, criteria and tests, code, test)

SPEC: features/feature-55-api-provider-observability.md | write first: for each table its lifecycle (who drafts, who publishes, versions, what a reader uses, refusal codes); if another feature spec already owns a behaviour, name it in the report and build against it
AC1. The two files outside your lanes are byte-identical to the batch base again: `git diff 6224309197 -- scripts/check-tenancy-invariants.mjs scripts/tenancy-blindspot-triage.md` prints nothing; the cited queries are back on the lines the triage file cites (move your added code below them or into a helper), and `node scripts/check-tenancy-invariants.mjs` passes with the base pin (114 current, 114 recorded)
AC2. No cast and no suppression in any file this branch added or changed: typed test doubles replace every `as unknown as` and `as any`; `git diff 6224309197 -- backend/src` shows no added line with `as unknown as`, `as any`, `eslint-disable`, `@ts-ignore` or `@ts-expect-error`; every spec still passes
AC3. A file under a hold in force is never deleted by any path: the legacy purge and the storage delete named in your round 1 report (files-storage-gc.helper.ts and files-storage.service.ts) check holds in the same transaction as the delete; one test per path fails when the check is removed
AC4. A hold published while a message retraction is running is not missed: the retraction locks the message row (or re-checks holds after its lock) before it changes the message; test with the hold published between the retraction's read and its write
AC5. A hold is refused, with a stable code, for a file whose last cleanup attempt ended indeterminate (the bytes may be gone); test
AC6. The report lists, per item J139 J163 J170 J198 J202 J116, FULLY CODED or what still blocks it, and what the wiring owner must add (module registrations, 18 catalogue routes, 23 error codes, allowlist and persistence registrations)

## What changed since the last round

The questions that stopped the last round are answered above and in the standing engineering answers at the end of
this brief. Build every row those answers unblock. A row that still cannot be built is reported with its exact reason,
and never stops the other rows. End with the JSON report.

Added to your lane for this round: `scripts/check-tenancy-invariants.mjs`, `scripts/tenancy-blindspot-triage.md`, `backend/src/files/files-storage-gc.helper.ts`, `backend/src/files/files-storage.service.ts`, `backend/src/messages/message-versions/message-retract.helper.ts`, `features/feature-55-api-provider-observability.md`, `supabase/migrations/20261223213*`.

## The original task (unchanged; still binding)


Class: build. Clone: this checkout, on branch `feature/nb-platform-ops-20261222`, cut from the batch head 6224309197. Stay on that branch, commit there
in small commits (at least one per item), do not push.

Earlier work: none on this branch. The audit of 2026-12-21 listed these items and nothing was built for them.
PREDECESSOR-ANSWERED: the owner ordered on 2026-12-22 09:51 CST that every remaining item is built now, not-started items first.
The decisions below are the CTO's engineering picks under the owner's standing answer ("take my recommended engineering pick,
list picks for overrule"); each is repeated in your report under `picks_for_the_owner`, with the audit's own question.

LIST-C-AUTHORIZED: none. Nothing here enables, admits or activates a disabled row; every new operation stays refused in a
release runtime.

## The decisions this implements

For each item below, in the order listed:
1. Confirm first, as the audit asks: read every reference to the table (model name, mapped table name, raw SQL, seeds,
   triggers, edge functions). If a production writer exists, that item is NO-WORK: give file and line and go on.
2. Decide the scope from the code and `docs/architecture/RBAC.md`: school data (tenant and school scoped) or platform
   control-plane data. Say which in the evidence file.
3. Build the lifecycle to the end: storage, service, HTTP routes, tests. The item is done when it is fully coded inside
   your lanes, not partly.

Engineering picks:
a. Records are versioned and append-only: a correction is a new version that supersedes; nothing is updated or deleted;
   existing rows are neither rewritten nor imported.
b. School data: drafted by a staff member of that school who holds the module's existing capability; published by a
   person the school named for that family (a port `isNamedApprover(schoolId, family, personId)` whose default refuses),
   never by the drafter. A one-person school is refused on the publish step only, with a code that carries the
   invite-and-name-an-approver prompt. Control-plane data: drafted by one platform operator and approved by a different
   one, through a port whose default refuses. Role names and rank never grant either.
c. A value that is a legal or commercial decision (a retention period, a legal hold, a cancellation term, a price, a
   qualification rule) is DATA entered through the lifecycle. Seed none and invent none.
d. Readers use only the version in force for that tenant and school at the transaction time. With none in force a reader
   behaves exactly as it does today, or shows the explicit not-available state: never a default that looks like data.
e. Every route has a validated DTO and Swagger decorators; every list is paginated (100 at most); every write carries an
   idempotency key and is applied once; every operation is refused in a release runtime until the catalogue admits it.

## The items (from the audit record)

- **J139: Supply the governed provider_callback_accounts lifecycle**
  Gap found by the audit: provider_callback_accounts is read at backend/src/integrations/provider-callback-routing.helper.ts:24, but no non-test/non-seed runtime, edge or migration DML writer was detected; this is an unreviewed candidate, not proof of missing production data.
  The audit's open question: Which competent authority and approved legal/product policy may supply provider_callback_accounts, without a compiled default or inferred grant?
  Audit acceptance: Confirm the authoritative requirement and existing writer/grant/caller before changing code; cancel the job if the alleged gap is disproved. Implement only the approved outcome in this lane; preserve tenant/school/resource scope and current fail-closed admission. Prove populated, empty, denied, stale/revoked, retry and indeterminate outcomes applicable to this vertical slice. For persistence, replay committed migrations locally and exercise the real write/read chain; no test-only seed may substitute for a product creator. For a client handoff, assert the exact transport fields and read back the authoritative result; generated clients change only through pinned generators. Run boundary-specific checks and record exact-tree receipts; no release activation or production work is authorized by this queue.
- **J163: Supply the governed evidence_holds lifecycle**
  Gap found by the audit: evidence_holds is read at backend/src/files/usage/files-cleanup.helper.ts:191, but no non-test/non-seed runtime, edge or migration DML writer was detected; this is an unreviewed candidate, not proof of missing production data.
  The audit's open question: Which canonical producer and lifecycle contract owns evidence_holds, after the unchecked alias, seed, trigger and upstream-provisioning trace is completed?
  Audit acceptance: Confirm the authoritative requirement and existing writer/grant/caller before changing code; cancel the job if the alleged gap is disproved. Implement only the approved outcome in this lane; preserve tenant/school/resource scope and current fail-closed admission. Prove populated, empty, denied, stale/revoked, retry and indeterminate outcomes applicable to this vertical slice. For persistence, replay committed migrations locally and exercise the real write/read chain; no test-only seed may substitute for a product creator. For a client handoff, assert the exact transport fields and read back the authoritative result; generated clients change only through pinned generators. Run boundary-specific checks and record exact-tree receipts; no release activation or production work is authorized by this queue.
- **J170: Supply the governed release_operation_catalogue lifecycle**
  Gap found by the audit: release_operation_catalogue is read at backend/src/release-control/release-control.helper.ts:136, but no non-test/non-seed runtime, edge or migration DML writer was detected; this is an unreviewed candidate, not proof of missing production data.
  The audit's open question: None
  Audit acceptance: Confirm the authoritative requirement and existing writer/grant/caller before changing code; cancel the job if the alleged gap is disproved. Implement only the approved outcome in this lane; preserve tenant/school/resource scope and current fail-closed admission. Prove populated, empty, denied, stale/revoked, retry and indeterminate outcomes applicable to this vertical slice. For persistence, replay committed migrations locally and exercise the real write/read chain; no test-only seed may substitute for a product creator. For a client handoff, assert the exact transport fields and read back the authoritative result; generated clients change only through pinned generators. Run boundary-specific checks and record exact-tree receipts; no release activation or production work is authorized by this queue.
- **J198: Supply the governed webhook_retention_policies lifecycle**
  Gap found by the audit: webhook_retention_policies is read at backend/src/queues/webhook-retention.helper.ts:15, but no non-test/non-seed runtime, edge or migration DML writer was detected; this is an unreviewed candidate, not proof of missing production data.
  The audit's open question: Which competent authority and approved legal/product policy may supply webhook_retention_policies, without a compiled default or inferred grant?
  Audit acceptance: Confirm the authoritative requirement and existing writer/grant/caller before changing code; cancel the job if the alleged gap is disproved. Implement only the approved outcome in this lane; preserve tenant/school/resource scope and current fail-closed admission. Prove populated, empty, denied, stale/revoked, retry and indeterminate outcomes applicable to this vertical slice. For persistence, replay committed migrations locally and exercise the real write/read chain; no test-only seed may substitute for a product creator. For a client handoff, assert the exact transport fields and read back the authoritative result; generated clients change only through pinned generators. Run boundary-specific checks and record exact-tree receipts; no release activation or production work is authorized by this queue.
- **J202: Supply the governed job_retention_policies lifecycle**
  Gap found by the audit: job_retention_policies is read at backend/src/queues/job-retention-purge.service.ts:48, but no non-test/non-seed runtime, edge or migration DML writer was detected; this is an unreviewed candidate, not proof of missing production data.
  The audit's open question: Which competent authority and approved legal/product policy may supply job_retention_policies, without a compiled default or inferred grant?
  Audit acceptance: Confirm the authoritative requirement and existing writer/grant/caller before changing code; cancel the job if the alleged gap is disproved. Implement only the approved outcome in this lane; preserve tenant/school/resource scope and current fail-closed admission. Prove populated, empty, denied, stale/revoked, retry and indeterminate outcomes applicable to this vertical slice. For persistence, replay committed migrations locally and exercise the real write/read chain; no test-only seed may substitute for a product creator. For a client handoff, assert the exact transport fields and read back the authoritative result; generated clients change only through pinned generators. Run boundary-specific checks and record exact-tree receipts; no release activation or production work is authorized by this queue.
- **J116: Supply the governed kcse_results lifecycle**
  Gap found by the audit: kcse_results is read at backend/src/analytics/kcse-analytics-scope.helper.ts:23, but no non-test/non-seed runtime, edge or migration DML writer was detected; this is an unreviewed candidate, not proof of missing production data.
  The audit's open question: Which canonical producer and lifecycle contract owns kcse_results, after the unchecked alias, seed, trigger and upstream-provisioning trace is completed?
  Audit acceptance: Confirm the authoritative requirement and existing writer/grant/caller before changing code; cancel the job if the alleged gap is disproved. Implement only the approved outcome in this lane; preserve tenant/school/resource scope and current fail-closed admission. Prove populated, empty, denied, stale/revoked, retry and indeterminate outcomes applicable to this vertical slice. For persistence, replay committed migrations locally and exercise the real write/read chain; no test-only seed may substitute for a product creator. For a client handoff, assert the exact transport fields and read back the authoritative result; generated clients change only through pinned generators. Run boundary-specific checks and record exact-tree receipts; no release activation or production work is authorized by this queue.

## Spec and acceptance criteria for this round

Work in this order: spec, then acceptance criteria and tests, then code, then test. Write the clause first in the owning spec,
write each criterion's test and keep its failing line before the code exists, then the code and the passing line. Run only the
tests for what you changed; never a whole suite.



## Lane (the only files you may change)

- `backend/src/integrations/**`
- `backend/src/files/usage/**`
- `backend/src/release-control/**`
- `backend/src/queues/**`
- `backend/src/analytics/**`
- `features/feature-55-api-provider-observability.md`
- `backend/prisma/schema.prisma`
- `supabase/migrations/202612230025*`
- `docs/evidence/nb-platform-ops-*`

Your reserved migration block: timestamps starting `202612230025` (additive only, row-level security enabled, `tenant_id` on tenant-scoped tables, a forward-recovery note in each file).
Module registration, the release catalogue, pins, the shared error registry and generated files have one owner each: list what they must add; do not edit those files.
`backend/src/auth/role-grants/**` and `backend/src/common/capabilities/**` belong to another job today: do not edit them.
For an invariant clause, put its proposed text in the report: the CTO assigns the id.

## Report

Final message: one verdict line (DONE or PARTIAL), then JSON with `items` (each audit id: FULLY CODED, NO-WORK with file and
line, or what is still missing in a few words), `spec_map` (every entry has `criterion`, `clause`, `test`, `red`, `green`,
`code`), `commits`, `migrations`, `ports` (each port, its refusing default, who must bind it), `picks_for_the_owner`,
`catalogue_entries_needed`, `module_registration_needed`, `error_codes_needed`, `pins_to_move` with measured values, `not_done`.
Commit the same JSON as `docs/evidence/nb-platform-ops-report.json`.

## RAG hits (bp-rag.py ask, 2026-12-22 14:04 CST)

Earlier work, decisions and lessons on this item, from the local index. Read the ones that bear on your task before you start. `$BP` is `<MAC>/Library/Application Support/BrightPath`; other paths are in this repository.
Queries: "evidence hold legacy purge storage delete"; "typed test doubles no casts"

- [spec] features/feature-67-lms-discussion-unlocking.md:53  US-67.5: Retain and purge discussion data under an approved plan
  … Retain and [purge] discussion data under an approved plan **As a** retention worker with separate authority **I want to** execute one approved content/[evidence] retention plan respecting [holds], purpose, thread integrity and protected safeguarding partitio
- [spec] docs/architecture/bp-trace/17.md:833  Acceptance BP-BLUEPRINT-0480-R05-AC-001
  … Owner BP-FILE-CLEANUP-001; existing criterion BP-FILE-CLEANUP-AC-001. | `BP-FILE-CLEANUP-001` | Reconcile/[purge] one abandoned/rejected/expired/superseded object under retention/legal [hold] | `BP-FILE-CLEANUP-AC-001`: active reference, [hold], provider fai
- [spec] docs/audit/P35_BROWSER_STORAGE_SINK_MEASUREMENT_20261207.md:132  Follow-up migration plan (not executed)
  … Route each listed reference through that one owner; do not add multiple approved [storage] modules. 4. Move the low-level enumeration/[deletion] mechanics for session revocation, [legacy] [purge], custody quarantine, and IndexedDB cleanup into the owner, lea
- [spec] features/feature-15-durable-process.md:857  Scenario: BP-BLUEPRINT-0064-R03-AC-001: Inspect every legacy storage/m
  … Inspect every [legacy] [storage]/multipart/confirm path and client * **Covers:** `BP-FILE-SCAN-001` / `BP-BLUEPRINT-0064-R03-AC-001` (owner BP-FILE-SCAN-001) * **Given** the Background [holds] and the outcome owned by `BP-FILE-SCAN-001` is in scope: reconcil
- [spec] features/feature-27-offline-boundaries.md:313  Compliance & Data Governance
  … Lawful basis / consent:** local [storage] of personal data on a user's device is a processing step that the LB-08 matrix must name for any later offline journey; none is approved in V1. **Retention / [deletion]:** [purge] on sign-out, revocation, profile …
- [job] $BP/workers/jobs/20261208-213225-codex-gate-b68-casts/prompt.md:29  Task (TOP PRIORITY, merge pipeline): batch 68 adds a net 26 type casts
  … Fix by [TYPING] the [test] [doubles], not by hiding the [cast]: - build mocks with the repo's existing [typed] helpers (search backend/src for the helpers other specs use for a [typed] Prisma or service [double], for example `jest.Mocked …
- [decision] $BP/tools/workers/job-dispositions.tsv:3021
  20261208-213225-codex-gate-b68-casts VERIFY auto: builder done, commit 4f66501b15; bounded verifier gate-verify-b68-casts-2208 launched. Replaced the counted [casted] [test] [doubles] with [typed] mocks and Prisma fixtures. Production code is unchanged. Commit
- [decision] $BP/tools/workers/job-dispositions.tsv:469
  20261124-200844-opencode-go-og-p3s2 reviewed-folded REJECT for as-unknown-as in spec: CTO replaced 5 [casts] with [typed] [doubles]; guard logic reviewed (live relationship decides, legacy link never admits); 126/126 related [tests]; mutations killed (1 and 13
- [job] $BP/workers/jobs/20261208-213225-codex-gate-b68-casts/prompt.md:42  Task (TOP PRIORITY, merge pipeline): batch 68 adds a net 26 type casts
  Assertions must stay exactly as strict ([no] [test] deleted, [no] expectation loosened; if a [typed] [double] exposes that a [test] passed an impossible shape, fix the fixture to a possible shape and say so). Prove: the rule command prints …
- [decision] $BP/tools/workers/job-dispositions.tsv:3350
  20261212-123938-codex-gate-sec102-audit-chain-contentio-fx1239 FIX [verify] auto: builder done, commit 3488007887; bounded verifier gate-verify-sec102-audit-chain-contentio-fx1239-1253 launched. Fixed adapter-native audit-chain collision classification and rep

## Rules for this job (CTO, 2026-12-12)
- Before any heavy command (tsc, jest over a folder, swagger export, docker, a gate run) run `python3 "$HOME/Library/Application Support/BrightPath/tools/workers/mem-guard.py" --wait 600`; if it still says HIGH, stop and report.
- Prefix heavy commands with `nice -n 10`. Backend tsc needs `NODE_OPTIONS=--max-old-space-size=16384` (8 GB ran out of heap on this tree).
- Never run the whole `scripts/ci-local-gates.sh` or `final-run.sh` (another lane owns full runs on this Mac). Run only the named sections/tests.
- Docker: only containers/projects you create, named `bp-job-<label>-*`, removed with their volumes at the end. Inside a stack you own you ARE authorized, without asking, to apply the repository's migrations, seed synthetic data, start, stop and rebuild it, and to back up, restore and roll back its own database (CTO 12-13: two jobs stopped to ask this). Never touch bp-v1b-20261127 (staging B) except exactly as this task's own Authorization section allows; never touch bp-v1-20261120 (staging A), trader-test-db or another job's containers.
- Never print, copy or commit a secret, token or .env value. Never read .env files or ~/.ssh.
- No casts (`as unknown as`, `as any`), no suppressions, no lowered baselines/floors, no gate weakening. God-file caps: *.service.ts <=200 lines, *.controller.ts <=150, portal src <=300 (extract to -helper.ts).
- A new or changed invariant gets its clause in docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md in the same commit; find the next free id with grep, never reuse one.
- If you change an endpoint or DTO: `cd backend && NODE_OPTIONS=--max-old-space-size=16384 npm run swagger:export`, then `node scripts/shared-ts-projection.mjs --write`, `bash packages/dart-sdk/tool/regenerate_contract_apis.sh --write`, `bash scripts/mobile-dart-sdk.sh --write`, and commit the regenerated files.
- Commit to your branch only; never push, merge, rebase or amend. Leave nothing uncommitted at the end.
- If your change adds or changes a controller route, a DTO or a release-catalogue entry, before you commit also run, each by itself: `cd backend && npx jest src/release-catalogue src/common/guards/release-operation-disabled.census.G5.5.spec.ts src/common/validation/response-projection-route-wide.spec.ts src/common/separation-of-duty.census.spec.ts` and `node scripts/generate-operation-catalogue.mjs --check` and `node scripts/check-release-catalogue.mjs` (a new route needs its typed release-catalogue entry: unmapped_new must be 0) and `cd backend && npx jest -c jest.repo-contract.config.js` and `node --test supabase/migrations/tests/preflight_g3_4_*.test.mjs`. Move census counts and FR-007 pins only for the bindings you add; never raise a ratchet ceiling. (CTO 2026-12-12: items 20 and 39 passed their own tests and broke these shared suites at batch assembly.)
- Before you commit, self-check like the verifier will: run eslint on every file you changed under backend/ and apps/portal/ (from that package: there is NO root eslint config, so eslint on scripts/** or deploy/** crashes; for those run `node --check <file>` plus every test that names the file), and for every script you changed under scripts/ run every test that names it (`grep -rl "<script basename>" scripts apps/portal/e2e backend/src --include="*.test.*" --include="*.spec.*" --include="test_*.py"`). Paste the last line of each in your report; a red one is yours to fix before committing. (CTO 2026-12-12: gate-speed round 2 was rejected for an eslint error and a stale wiring pin its own tests would have shown.)
- Before running any test, make node_modules match the lockfile: run `CI=true timeout 300 pnpm install --frozen-lockfile --prefer-offline` (never the bare command: without CI=true it can wait at a prompt forever in an agent shell) from the repository root (instant when already in sync). A worktree with an older install gives false failures (CTO 2026-12-12: a verifier reported 5 failing tests that came from @nestjs/throttler 6.7.1 left over in a worktree whose lockfile pins 6.8.0).
- If you add or change a Prisma query, a signing/crypto call or a gated route, run the gate checkers it can trip before committing: `node scripts/check-tenancy-invariants.mjs --selftest && node scripts/check-tenancy-invariants.mjs` (debt may not rise; never touch its baseline), and `node scripts/security-inventories.mjs --check` (regenerate with --write only after your code is final). (CTO 2026-12-12: P4 round 2 was rejected for a new tenancy debt identity and a stale crypto inventory that these two commands show in seconds.)
- Audit writes (freeze of 12-12 LIFTED 12-13 16:06, decision AUDIT-WRITER-FREEZE-LIFTED: SEC-102's fix is on dev): when a spec says an operation writes the same audit record kind as an existing operation, reuse that operation's writer; do not stop to ask about the old freeze.
- A change that adds a release-catalogue entry must move the G3.4 whole-chain census pin (supabase/migrations/tests/preflight-g3-4.helper.mjs, census.operations.length) in the same commit, and say so in the report.

## Coverage for the touched module (supervisor 2026-12-12 18:15, decision PREFLIGHT-JEST-COVERAGE)
The backend gate is 99/99/99/81 (lines/statements/functions/branches) over the WHOLE backend. One PR that leaves new code
uncovered can turn the final batch red: #909's full run failed at 98.99% statements, 11 statements short, all in new code.
For every backend module the change touches (backend/src/<module>), run (jest's rootDir is src, so paths start at the module):

    cd backend && NODE_PATH=$(ls -d ../node_modules/.pnpm/tslib@2.8.1/node_modules) npx jest src/<module> --coverage \
      --coverageDirectory="$TMPDIR/cov-<module>-$$" --coverageReporters=json --coverageReporters=text-summary \
      --collectCoverageFrom='<module>/**/*.ts' --collectCoverageFrom='!**/*.spec.ts' --collectCoverageFrom='!**/*.spec-helper.ts' \
      --collectCoverageFrom='!**/*.d.ts' --coverageThreshold='{}'

Requirements:
- every statement and function the change adds or modifies in a non-test file is covered by a test that asserts behaviour (read
  coverage-final.json for the changed lines). A changed line only an integration spec (*.integration.spec.ts, needs the database)
  covers must be named with that spec;
- the module's statement coverage is not lower than on the base commit: report both numbers.
Report the command, the text-summary lines and the list of uncovered changed lines (expected: none).
A VERIFIER runs the same and returns FIX when a changed source line is uncovered without a named reason or the module's
coverage dropped. Never edit a threshold, a jest config or a coverage exclusion to pass.

## Two causes of 'stopped to ask' (CTO 2026-12-12 19:28 CST)
- A task that runs Flutter or Dart tests may run the repository's canonical generation: ignored generated sources and build
  caches under apps/flutter/** and packages/dart-sdk/** may be written; tracked changes stay inside the task's own lanes.
- "Never sign / never set signing config" applies to this working repository, the owner's key and global/repo config. A test
  that must exercise a signing tool does so only in a temporary repository with a throwaway key it generates, as
  scripts/sign-owner-receipt.test.mjs does.

- Failing-first rule: when the brief asks for a failing test committed first, make TWO commits: the first holds only the new test(s) and fails for the stated reason (quote the failure); every later commit must pass. This overrides "commit only passing tests" for that one commit. Do not stop to ask about it.
- Lanes: a stale pin, count or citation (scripts/, docs/, supabase/migrations/tests/ census helpers) that your own change makes stale is yours to update when the checker's message names it a reviewed update; quote before/after. Anything that would weaken a gate or baseline is not.
- Type-check: run backend tsc as `npx tsc --noEmit --incremental false` (an incremental cache can report a false pass).

- Any change touching supabase/migrations, backend/prisma/schema.prisma or bff_*/session tables: run `bash scripts/run-r124-finance-postgres-regression.sh` (real Postgres) and quote its PASS lines; verifiers must not exclude it.

- INHERITED RED (do not stop to ask): a check that fails only because of a file your branch does not change, and that also fails
  on your branch's base commit, is an inherited red owned by another job. Prove both facts (the file is not in `git diff <base>..HEAD`
  and the same failure line on the base), record the failure line in your report, exclude it from your pass criteria, and keep
  working. A Docker/stack startup failure in a test you did not change: retry once, then record and continue. Stop only for a red
  your own change causes or for a decision your brief does not answer.

- VERIFIER DELTA (verifiers): judge the change under review. A red on the assembled branch in a file the change does not touch,
  that is also red on the change's base, is listed as INHERITED with both proofs and does not by itself make the verdict FIX.

- GATE [84] AND REGISTRATION (builders, before reporting done): run `node scripts/check-backend-jest-mount-scope.mjs` (no backend jest
  test may read outside backend/; the canonical runner mounts only backend/) and `node --test scripts/script-tests-registered.test.mjs`
  (every new scripts/**/*.test.mjs must be registered in a gate). Both were missed by six batch-76 builders.
- Module coverage comparisons (base vs your tree): use ONE identical jest selector on both sides that runs the touched modules' *.spec.ts AND *.repo-contract.test.ts files; never change a threshold, exclusion or coverage config; quote both commands and summaries. The canonical whole-backend coverage (99/99/99/81) is authoritative and the CTO runs it after your commit, so do not stop to ask about coverage selection (CTO 12-13: a job stopped to ask this).
- A new file under deploy/selfhost/tests must be added to section [71] of scripts/ci-local-gates.sh by its literal path, with its real test-count floor, in the same commit (two 12-13 full runs failed on an unregistered self-host test).
- (CTO 2026-12-15 07:50 CST) A fresh clone with no node_modules, an ungenerated Prisma client or a stale partial artifact of your OWN run is an environment
  problem, not a blocker: run the repository's own command (`CI=true timeout 300 pnpm install --frozen-lockfile --prefer-offline` (never the bare command: without CI=true it can wait at a prompt forever in an agent shell), `npx prisma generate`), or move
  your own partial files into a new `mktemp -d` folder, record the command and its output, and retry the step once. Stop only for a product
  or specification defect. (Two rehearsal launches on 12-15 stopped to ask exactly this.)
- Scratch copies of the repo, coverage output and temporary files go under `$TMPDIR`, never inside this checkout (the auditor rejects any untracked path outside your lanes).
- Pre-answered: if your task's new operation needs its value added to an existing allowed-values CHECK or enum (for example an intent-store `operation` list), one additive migration that only extends that list is authorized; any other schema change still needs the CTO.
- A new test file under `deploy/selfhost/tests/` must be named in your report's first line ("NEW SELFHOST TEST: <path> <count>"): gate [71] refuses an unregistered file and the CTO registers it there.
- Pre-answered: a security-inventory gate that asks for a regenerated `docs/security/inventories/*` file: run its canonical generator and commit the output (lane `docs/security/inventories/**`); never hand-edit an inventory.
- Never stop for a path outside your lanes: finish and commit all in-lane work, then put every out-of-lane need on your report's FIRST line ("OUT-OF-LANE: <path> <why>"); the CTO applies or authorizes it.

## Real persistence and handoff proof before you commit (CTO, 2026-12-15 18:30 CST)
Independent verifiers returned FIX on 5 of 7 branches in the last 6 hours, each time on something the builder's own unit tests
could not see. Before committing, prove these yourself, because the verifier will:
- Every new or changed database write: replay the committed supabase/migrations chain in PGlite (in-process) and perform the write;
  a CHECK, FK, RLS or trigger refusal is a defect in your branch. Show the probe's output line.
- Every new or changed handoff between processes or tools (CLI -> CLI, custodian -> rehearsal -> smoke, client -> BFF -> backend):
  one end-to-end test with a spawn or transport stub that asserts the exact fields that arrive on the other side.
- Every new guard or check: mutate it (remove or invert), show a test fails, restore, show it passes.
- Concurrency in client session code: an interleaving test for every in-flight request that can complete after a rotation.
- If you change docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md, run `node scripts/check-spec-traceability.mjs` before committing and quote its last line in your report; an Enforced by field cites only gates, executed scripts or collected tests, never a Markdown file (CTO 2026-12-17).
- Long suites (the 54-test masterpiece/wiring suite, `node --test scripts/masterpiece/*.test.mjs` and similar): run each ALONE in the foreground with a long timeout and quote its own last line. Never report "timed out in a combined run, passed on a standalone retry" from a background process: the auditor rejects that claim as ungrounded (three builders, 12-17).
- If your change makes the SERVER require something new from a caller (a bound step-up, an entitlement, a new header, a new refusal code), update every client that calls it in the same commit: deploy/selfhost/seed/**, deploy/selfhost/practice/**, staging fixture scripts, apps/portal/e2e/**, and add a transport-stub test of the exact wire fields. Put any client you cannot reach on the FIRST line of your report (two batch-79 server changes broke staging onboarding and the tenant-B fixture, 12-17).
- Self-improving (owner 2026-12-17): for every anomaly you hit, do four things before moving on: fix the instance; name or fix the cause in the tool/script/template/doc (file:line); add the earliest test or refusal that catches the whole class and prove it both ways; and list it under a `LESSONS` heading in your report as: anomaly | instance fix | tool cause | class check | proof.
- scripts/ci-local-gates.sh: every `node_test_floor ...` call is IMMEDIATELY followed by its own `[ $? -ne 0 ] && fail=1`. Never insert a line between a floor call and its status check (an Opus agent did on 12-17 and made the previous floor fail-open; caught by the commit security review).
- Flutter in a fresh checkout: generated Drift files are gitignored; run `cd apps/flutter && nice -n 15 dart run build_runner build --delete-conflicting-outputs` before `flutter test`.
- The hook refuses `rm -rf` on a variable target even under $TMPDIR (e.g. `rm -rf "$D"`): use the literal path, or move the folder to ~/.Trash/<dated folder>.
- NEVER run anything that reaches the hosted Supabase project: no `supabase ... --linked`, `--project-ref`, `db push/pull`, `functions deploy`, `secrets`, `link`; never `node scripts/check-supabase-advisor.mjs` (it calls `supabase db advisors --linked` = the production project). Before running any checker for evidence, read it for `--linked`, remote hosts or network calls. A hook now denies these (2026-12-17 23:45 CST, after an agent made one read-only call).
- Stack-ops override (CTO, 2026-12-20): an ops job that rebuilds an existing stack (staging B, the practice stack) overrides the rule above FOR THAT STACK's own containers and its compose commands; the CTO still names the override in the brief.
- Lanes (CTO, 2026-12-21): compute them from `git diff --name-only <base>..<head>` on the cited head at launch; never hand-write lanes narrower than the diff they must cover.
- Scope pre-answers (CTO, 2026-12-21): a brief carries a CTO-authorisation section answering the standing-rule conflicts it knows it will hit (stack containers, scope preflight, policy-vs-capacity) BEFORE launch; a job that stops to ask has a brief defect, not a hard question.
- Brief paths (CTO, 2026-12-21): every cross-reference and script path inside a brief is absolute (a worker's cwd is its clone); every recipe's script must exist at launch.
- Verifier lint step (CTO, 2026-12-21): per-package commands only - backend `npm run lint:ci`; portal `pnpm exec eslint <files> --no-warn-ignored --max-warnings=0`; root gate [15c] `pnpm exec eslint scripts deploy --max-warnings=0`. Root ESLint ignores backend/ and apps/portal/ files; its ignore-notices are not findings.
- Batch pre-flight (CTO, 2026-12-21): a worker does not run `batch-preflight.sh`, or a copy of it. The orchestrator runs the original on the batch head, and that log is the merge bar's evidence; an edited copy is not. A worker that needs one gate section runs that section's own command from the head's `scripts/ci-local-gates.sh`, with the parallelism caps of the job preamble.
- "Once" applies to passing runs only (CTO 2026-12-22, defect D0025: two jobs fixed a failing test or type check and then did not run it again because the brief said 'once'). A check that failed is always run again after its fix, and the report gives both results. A type check that failed is repaired and rerun until it passes or you report why it cannot.

- MASTERPIECE BAR (supervisor 2026-12-22; `docs/architecture/MASTERPIECE_WORKFLOW.md`: DETECT, CLASSIFY, SPECIFY, FIX, VERIFY,
  RECORD): fix the root cause and sweep for its siblings; build the whole path your lane allows, from database to
  screen, with loading, empty, error and refusal states, accessibility and tenant isolation; every test must fail
  without the change. No stubs, no fake success, no skipped tests, no loosened checks. Incomplete work is reported as
  incomplete: the final JSON says PARTIAL and lists exactly what is left. One blocked row never stops your other rows.
- SPEC FIRST (the owner and the supervising session, 2026-12-22 06:27 CST). Order of every build job: spec, then acceptance
  criteria and tests, then code, then test.
  (1) SPEC: this brief's `SPEC:` line names the clause or requirement you implement and the file that owns it. If no
  clause covers a behaviour you build, write the clause first in that owning spec file, in the file's own format,
  before any code (the SPECIFY step). A requirement only the owner or counsel can decide is not yours to write:
  report it and build nothing for that row.
  (2) CRITERIA AND TESTS: the brief's numbered acceptance criteria (AC1, AC2, ...) are your contract; add numbered
  criteria for a clause you wrote. Write at least one test for each criterion, including the refusals and tenant
  isolation. Run the tests BEFORE the code exists and keep the failing output.
  (3) CODE. (4) Run the same tests and keep the passing output.
  For behaviour that is already in the tree (a continuation, or a repair of tests) the failing output comes from a
  mutation: remove the behaviour, run the test, keep the failure, restore the file exactly, run again.
  REPORT: the final JSON carries `spec_map`, one entry per criterion: {"criterion": "AC1", "clause": "<id and
  file>", "test": "<file> :: <test name>", "red": "<the failing line>", "green": "<the passing line>", "code":
  "<file>"}. A report with no red and green line for a criterion is sent back for that part only.
- REFERENCES, in this order: `BLUEPRINT.md`, the feature specs under `features/` and `docs/architecture/specs/`, then the
  repository's own existing patterns (cite file:line). An outside product may inform ideas about workflow and
  behaviour only: copy no code, text or assets from anywhere, and name no other product in code, comments, commits or
  reports.
- TOOLS AND PACKAGES: read official documents first. A new package comes only from its official registry, with a pinned
  version and a licence compatible with this private commercial codebase, and is named in your report with both.
  Nothing paid, no new account, and never run a script you have not read.
- THE FINAL REPORT IS REQUIRED: end with the JSON report the task asks for. A job that ends on any other message is
  treated as PARTIAL and sent back.

- STANDING ENGINEERING ANSWERS (CTO, 2026-12-22 03:25 CST, from the supervisor's decisions "each school names its own
  approvers", "nobody appoints themselves" and "a new policy applies to later evaluations only"). Do not stop on these
  questions; build with these answers and say which one you applied:
  A1 Policy values: build the mechanism, never the values. A policy family (vocabulary, limits, rules, defaults) is
     published by the school or institution as an immutable version through the repository's existing
     published-policy-version pattern (find it, cite file:line). Where no version is published, the dependent
     operation refuses with a stable code and the screen says it is not available until the institution publishes its
     policy. Invent no numeric default, vocabulary or rule in code or seed.
  A2 Who may publish, approve, appoint, verify or waive: a person the school or institution has named as an approver
     for that family, through the existing school-named approver grant (cite it; if the family is missing from its
     closed list, add it additively). Administrators and platform operators get nothing automatically. Nobody acts on
     themselves: actor and subject must differ, and the server refuses otherwise.
     A decision page may mark such a row `owner` only because "who approves" looked undecided when the page was
     written. It is decided (supervisor, 2026-12-22 01:36 and 02:13 CST: "each school names its own approvers", "the
     same rule holds for institutions"): a row whose only open point is who appoints, approves, publishes, verifies or
     waives inside a school or institution is built under this answer. The grant itself is issued by an
     administrator of that school or institution to another person, never to themselves, through the repository's
     existing issuer. If you cannot find a ready approver-grant check for your family in the repository (two builders
     could not, 2026-12-22 03:46 CST), do not stop and do not invent an issuer: define in your own folder a small port,
     `isNamedApprover(schoolOrInstitutionId, family, personId)`, with a fake for tests and a default binding that
     refuses, build your whole lifecycle against it, and report the port under `ports`. One shared builder
     (`bld-approver-grants-1222`) builds the real grant, its issuer and the binding for every family.
     Decided 2026-12-22 04:15 CST: where a step needs an approval and no approver is named yet (a one-person school),
     refuse that step only, with a stable code, and give the screen what it needs to show a prompt to invite and name
     an approver at that point. Nobody approves their own work. Everything that needs no approval works normally.
  A3 Records: every such decision is append-only, with actor, reason, effective window and the evidence the approver
     recorded with its provenance. A correction supersedes; nothing is edited or deleted. "Unknown" is a different
     state from "clear". No outside verification service is assumed.
  A4 In-flight work: what was evaluated under version N stays on version N; nothing is re-evaluated automatically.
  A5 Not built, and reported under `rows_not_built`: anything that would move, rewrite, map or import rows that already
     exist; and the rows that wait for the owner or counsel (thesis counts and queue, tertiary hostels, competency and
     employment reads, which legacy actions retire, the four PDFs, discussion holds and retention, SMS, USSD, video,
     public lead capture, child-data retention and lawful-import authority). Leave a visible "not available" answer.
  A6 Release: new operations stay refused in a release runtime until catalogued; list them, never edit the catalogue.
