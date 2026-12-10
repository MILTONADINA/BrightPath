# Forgotten branch adjudication — 2026-12-09

Task base: `f430935ec8`, branch `train/forgotten-20261209`.
Disposition: 2 brought in, 4 already fixed, 1 blocked. This is a partial local
integration, not release approval or production verification.

## Ordered dispositions

1. `origin/fix/cw-c05-files-mgmt-scope-20261204` — BROUGHT-IN.
   The current legacy delete read and updated by tenant and resource id only.
   The adapted branch test failed before the source change: `Tests:       3 failed, 11 passed, 14 total`
   and `C05 BEFORE exit_code=1`, from backend
   `npx jest --runTestsByPath src/files/files-management-scope.az-012.spec.ts --maxWorkers=2`.
   The source now derives only delete-authorizing role rows and places tenant,
   resource id, active-row and school predicates in one conditional update:
   `backend/src/files/files-storage-gc.helper.ts:254` and `:283`.
   The four focused file suites returned `Tests:       79 passed, 79 total`
   and `C05 AFTER exit_code=0`. The helper's old query-then-write behavior was
   exercised by adding a predicate-applying update operation to the existing
   shared Prisma fixture, rather than letting a missing fixture method cause RED.
   Severity before correction: HIGH at an admitted backend path — a school-A
   administrator could soft-delete a sibling-school or tenant-wide file. This is
   not a claim that a production release profile admitted that route.
   The legacy GET part was already scoped and lifecycle-gated in
   `backend/src/files/usage/files-use-scope.helper.ts:79` and
   `backend/src/files/usage/files-read.service.ts:169`; its preservation tests stay.

2. `origin/fix/cw-c07-sync-role-union-20261204` — ALREADY-FIXED; test only.
   `backend/src/attendance/attendance-class-ownership.helper.ts:86` filters
   capability-authorizing rows to the class school; approval separately resolves
   effective roles at `backend/src/attendance/attendance-approval-authz.helper.ts:78`.
   The branch's adapted five upsert tests add mixed nurse/admin, assignment and
   positive-control coverage to the existing approval-only mixed-school case in
   `backend/src/sync/sync-attendance-approval.spec.ts:269`.
   Backend command:
   `npx jest --runTestsByPath src/sync/sync-upsert-role-union.AZ-019.spec.ts src/sync/sync-attendance-approval.spec.ts --maxWorkers=2`.
   Evidence: `Tests:       13 passed, 13 total`; `C07 CURRENT exit_code=0`.

3. `origin/fix/cw-c16-cron-service-role-separation-20261204` — ALREADY-FIXED; tests only.
   `backend/src/common/guards/cron-secret.guard.ts:41` reads only the scheduler
   secret; `:50` compares the full bearer. The separate machine guard uses its
   own secret and digest comparison at
   `backend/src/common/guards/service-role-bearer.guard.ts:27` and `:39`.
   Existing `backend/src/common/deployment-cron-routes.spec.ts:123` already proves
   HTTP guard ordering with generic wrong credentials. The imported tests add
   explicit principal/service-role crossover, timing-call observation, and
   refusal-before-cleanup assertions on the event and file controllers.
   Backend command:
   `npx jest --runTestsByPath src/common/cron-route-census.spec.ts src/common/guards/cron-machine-credential-separation.spec.ts src/events/events-cron.controller.az053.spec.ts src/files/files-cron.controller.az053.spec.ts --maxWorkers=2`.
   Evidence: `Tests:       25 passed, 25 total`; `C16 CURRENT exit_code=0`.

4. `origin/fix/cw-c18-bff-login-logout-lifecycle-20261204` — ALREADY-FIXED; test only.
   Uniform padded login refusal is at
   `backend/src/auth/bff-session-lifecycle.helper.ts:139`; subject binding is at
   `:168`, refresh subject/tenant binding at `:223`, and stored-session binding at
   `backend/src/auth/bff-session-authenticator.ts:48`.
   The imported HTTP-adapter regression adds one combined assertion of refusal
   body, timing, cookie absence, provider-call count and cleanup, with subject and
   tenant-change controls. No current lifecycle source was replaced.
   Backend command:
   `npx jest --runTestsByPath src/auth/bff-session-lifecycle.c18-attack.spec.ts --maxWorkers=2`.
   Evidence: `Tests:       10 passed, 10 total`; `C18 CURRENT exit_code=0`.

5. `origin/fix/cw-c21-suspended-deprovision-access-20261204` — ALREADY-FIXED; tests only.
   Account-state refusal is at `backend/src/auth/supabase.strategy.ts:223`.
   School-confined role removal and generation invalidation are at
   `backend/src/users/users-deprovision.helper.ts:172` and `:182`.
   The imported stateful role table proves the next authorization request loses
   school A while retaining B; provider-ban failure remains observable.
   The fixture was updated for the newer scoped profile read and exact
   millisecond-range lock-version predicate. A mistaken Date-only expectation
   failed in isolation and was corrected to the stronger exact range; no
   production behavior was changed to satisfy that fixture.
   Backend command:
   `npx jest --runTestsByPath src/auth/supabase.strategy.account-state.spec.ts src/users/users-deprovision.access-revocation.spec.ts --maxWorkers=2`.
   Evidence: `Tests:       14 passed, 14 total`; `C21 CURRENT exit_code=0`.

6. `origin/fix/now30-emailed-link-inventory-20261204` — BROUGHT-IN, adapted.
   Current source had no classified message-link inventory. The original branch
   inventory failed against current HTML-escaped anchor names:
   `Tests:       2 failed, 6 passed, 8 total`; `NOW30 CURRENT-INVENTORY exit_code=1`.
   The adapted inventory preserves those actual source expressions, adds a
   non-empty source census and executes the real signup URL/message builders.
   Backend command:
   `npx jest --runTestsByPath src/common/emailed-link-inventory.spec.ts --maxWorkers=2`.
   Evidence after adaptation: `Tests:       9 passed, 9 total`; `NOW30 AFTER exit_code=0`.
   `INV-SEC-185` records the bounded discovery contract; the regex scanner is not
   a proof about arbitrary dynamically assembled URLs.
   Residual MEDIUM privacy finding: anyone possessing a pending signup resume
   URL can repeatedly retrieve signup name/email/choice; NULL expiry remains
   unbounded. See `backend/src/auth/signup-intents.service.ts:47`, `:53`, `:148`
   and `backend/src/communication/email/system-email/resolvers/signup-resume-link.template.ts:23`.
   The dormant password-reset template slot is retained as unproved rather than
   declared safe. Inventorying these sites does not repair their token lifecycle.

7. `origin/fix/hermes-eng-fr023-build-1204` — BLOCKED; no candidate source,
   schema, migration or generated output imported.
   The candidate changes the public dispatch contract and relies on
   `CTO-FR023-DESIGN-DECISIONS-001`, but the current docs/features search returned
   `FR023 design-decision references in current docs/features: 0`.
   Current `features/feature-09-communication-moderation.md:399` and `:400`
   explicitly retain the unbuilt conversation dispatch as NOT_PROVEN, while
   `:424` requires registered error codes. Inspection additionally returned
   `FR023 candidate refusal literals missing from current ErrorCode registry: 8`.
   This lane does not infer the missing decision's school/purpose/public-input
   contract from the candidate implementation. Current controller
   `backend/src/communication/outbox/comm-dispatch-state.controller.ts:38` remains
   GET-only. Its current gap-preservation test ran:
   `npx jest --runTestsByPath src/communication/outbox/fr-023-gate-recheck.spec.ts --maxWorkers=2`,
   returning `Tests:       2 passed, 2 total` and
   `FR023 CURRENT NOT_PROVEN exit_code=0`. Candidate API tests were NOT RUN;
   that passing existing test is not a claim that dispatch is implemented.
   Severity: MEDIUM functional gap — a conversation sender cannot use the
   specified POST dispatch operation. No candidate authority was enabled.

## Mutation evidence

Each following file ran alone with backend
`npx jest --runTestsByPath <file> --maxWorkers=2 --silent` and returned exit 1
with its protected boundary deliberately changed. All mutations were restored.

| Label | Mutation | Exact command-output line |
| --- | --- | --- |
| C05 | remove school/capability predicate | `C05 MUTATION exit_code=1` |
| C07 | union every school role before effective-role filtering | `C07 MUTATION exit_code=1` |
| C16 census | bypass scheduler authentication | `C16-CENSUS MUTATION exit_code=1` |
| C16 guards | bypass scheduler authentication | `C16-GUARDS MUTATION exit_code=1` |
| C16 events | bypass scheduler authentication | `C16-EVENTS MUTATION exit_code=1` |
| C16 files | bypass scheduler authentication | `C16-FILES MUTATION exit_code=1` |
| C18 | remove sign-in subject binding | `C18 MUTATION exit_code=1` |
| C21 account | disable inactive-account refusal | `C21-ACCOUNT MUTATION exit_code=1` |
| C21 removal | delete the actor's roles instead of the target's | `C21-REVOKE MUTATION exit_code=1` |
| Link inventory | leave a stale invitation anchor entry | `NOW30 MUTATION exit_code=1` |

A second C05 mutation admitting an unrelated STUDENT role returned
`Tests:       1 failed, 13 passed, 14 total` and
`C05 UNRELATED-ROLE MUTATION exit_code=1`.

Final restored focused command used all ten imported suites, the three modified
existing file suites and the existing FR-023 gap suite, explicitly enumerated
with `--runTestsByPath --maxWorkers=2 --silent`:
`Test Suites: 14 passed, 14 total`, `Tests:       144 passed, 144 total`,
`FINAL FOCUSED REGRESSIONS exit_code=0`.

## Gates and self-check

- Backend production-build type check: background
  `nice -n 10 env NODE_OPTIONS=--max-old-space-size=10240 npx tsc -p tsconfig.build.json --noEmit`;
  `FINAL BACKEND TYPECHECK exit_code=0`.
- All changed TypeScript files: `npx eslint` with explicit paths;
  `CHANGED TYPESCRIPT ESLINT exit_code=0`.
- Authored/imported new TypeScript files only were formatted; existing documents
  and the invariant spec were not run through a formatter.
- `bash -n scripts/ci-local-gates.sh`: `SHELL SYNTAX exit_code=0`.
- `node scripts/check-spec-traceability.mjs`: `SPEC TRACEABILITY exit_code=0`.
- `node scripts/check-tenancy-invariants.mjs`: `TENANCY INVARIANTS exit_code=0`.
- `python3 scripts/code-quality-subgates.py unbounded-queries` and `god-files`:
  `QUERY AND GOD-FILE GATES exit_code=0`.
- `node scripts/check-behavioural-proofs.mjs`: `BEHAVIOURAL PROOFS exit_code=0`.
- `node scripts/check-gate-floors.mjs`: `GATE FLOORS exit_code=0`.
- `node --test --test-concurrency=1 scripts/r122-verification-wiring.test.mjs`:
  `R122 WIRING exit_code=0` (48 tests).
- OpenAPI breaking, freshness and response-schema checks:
  `OPENAPI GATES exit_code=0`. No controller or DTO was changed; no generated
  output was hand-merged or regenerated.
- `node scripts/check-backend-jest-mount-scope.mjs`:
  `BACKEND MOUNT SCOPE exit_code=0`.
- The self-check ran. The inherited train and task-added lines each contained
  zero forbidden cast/directive additions. The task's invariant-spec diff had
  23 additions and zero deletions; two deletions in the origin/dev-to-train spec
  diff already belonged to the starting tree. The five mutation-only production
  files matched HEAD after restoration:
  `RESTORED SOURCE AND DIFF CHECK exit_code=0`.
- Same-shape sweep: the legacy delete enters through
  `backend/src/files/files-management.controller.ts:139`,
  `backend/src/files/files-storage.service.ts:139`, then the one changed helper.
  The shared role resolver remains the authority source. The legacy read already
  delegates to FR-010, and the inventory scans the other declared backend
  sender/renderer URL shapes. No unaddressed sibling delete implementation was
  found in the symbol search.

Required gates that did NOT pass:

- `node scripts/check-ratchet-maintenance-policy.mjs` returned
  `stale registry entry has no maintenance/proposal behavior: scripts/run-agent-tool-config-mutations.mjs`
  and `RATCHET MAINTENANCE exit_code=1`. The unrelated registry/gate was not weakened.
- `gitleaks detect --log-opts="origin/dev..HEAD" --redact --no-banner` on the
  starting train returned `1:33AM WRN leaks found: 2` and
  `GITLEAKS BEFORE COMMIT exit_code=1`. No secret values were inspected or copied.

Full backend, portal and Flutter suites: NOT RUN (orchestrator).
No deploy, live provider operation or migration apply was performed.

## Decisions taken

- Kept one final integration commit, as the job's single-commit rule requires.
  C05 was squash-merged and its spec conflict was resolved by keeping both
  intents. A subsequent squash attempt refused the already-staged work; the
  inventory was ported through the file tools rather than committing an
  intermediate checkpoint or discarding current work.
- Kept newer source structure and all generated copies. Imported only tests
  for already-fixed boundaries; their temporary mutation edits were restored.
- Registered the ten focused suites under the existing gate [84], leaving
  existing floors untouched. Added INV-TENANCY-061 and INV-SEC-185 (origin/dev
  family maximum plus 20) and the feature-15 verification rows.
- Kept the signup-token lifecycle finding visible; changing its policy was not
  smuggled into an inventory task. Kept FR-023 blocked instead of inventing its
  missing referenced decision.
- Existing file assertions were restated for a conditional write rather than
  removed: `files-storage-gc.helper.spec.ts:178` and `:206` now assert the scoped
  update; `files-storage.service.spec.ts:81`, `:108` and `:114` assert its tenant,
  active-row and single-attempt semantics. The stateful adversarial fixture
  independently verifies that a refused conditional write changes no row.
  Both existing assertions that the legacy unscoped update is never called on
  refusal are also retained.
