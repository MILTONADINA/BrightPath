# P48 audit correlation — R4 verifier correction (2026-12-07)

Bounded harness correction: locally verified. Staging journeys: NOT RUN. R6 /
roadmap item 48 and inventory rows 44/45 remain OPEN / NOT_PROVEN. No backend
audit atomicity, release readiness or production status is claimed.

## Finding and correction

The verifier's probe is reproduced by `grade-fixture-isolation.check.ts` using
TypeScript's parsed grade-test fixture bindings and the actual fixture callbacks
and `separateContextPage` allocator from `auth.fixture.ts`. Only the
credential/session boundary and browser context objects are doubled; the full
auth fixture is never imported and no credential file, browser, network or stack
is needed for this regression. Administrator setup is nested inside teacher
setup, as Playwright resolves the two fixtures before entering the test body.

Before the fix all four checks failed. The identity checks reported:

- `AssertionError [ERR_ASSERTION]: teacherPage === audit administrator page replaces the teacher session`
- `AssertionError [ERR_ASSERTION]: separate tabs must not share session cookies`
- `'admin' !== 'teacher'`
- `RED_GRADE_FIXTURE_ISOLATION_EXIT=1`

`list-a-teacher-grades.ts:80` now requests the existing `adminSeparatePage`.
Submission capture, all grade assertions, reload and assessment read-back remain
on the teacher's `page`; only audit search uses the separate administrator. Two
additional runtime assertions reject the same Page or BrowserContext before any
submission. The original R3 principal claim is explicitly retracted in
`P48_AUDIT_CORRELATION_R3_20261206.md` rather than represented as prior proof of
this correction. No capability, authentication implementation or principal
credential was changed.

## CTO-ATTENDANCE-AUDIT-001

The supplied CTO decision is applied without adding any draft audit fact:
creating or editing a policy DRAFT produces no audit fact; publish, activate,
mark and correct each require exactly one audit_logs row in the same
transaction. This bounded journey exercises draft creation followed by
authoritative publish; it does not claim coverage of every other mutation or
transaction atomicity.

The administrator's audit journey now:

1. Observes the actual draft POST and exact response and preserves the existing
   draft-saved UI assertion.
2. Searches all actions/actors/resource types for that fresh policy id in the
   observed request window (widened only to the UI's minute precision),
   requiring an unpaginated zero-row response and the on-screen empty state.
3. Returns to that policy's version row, publishes via the existing UI, binds
   the returned id and publishing principal, and reloads the published UI state.
4. Requires exactly one successful actor/event/resource/precise-time-bound
   audit_logs fact and the same audit id and exact cells in the table.

The publication event/resource expectation is taken from the current workflow
contract
(`backend/src/common/workflow-contract/workflow-contract.registry.ts:43,62`):
`workflow.transition.committed` / `attendance_policy_version`, targeting the
observed policy id. This is a required contract expectation, NOT a
source-derived claim that a writer exists. The current publication helper still
writes only a TransitionRecord, not audit_logs
(`attendance-policy-transition.helper.ts:64-74`); the SQL publication function
also contains no audit insert. The title remains NOT_PROVEN, and an absent audit
row now triggers the actual presence check rather than an unconditional
hard-coded false. No staging execution was attempted.

Assertion replacement: original `list-a-audit.ts:170-173`
`expect(false, 'NOT_PROVEN: ...').toBe(true)` -> the actual post-publication
`requirePolicyAuditFacts` zero/duplicate/correlation refusal plus exact row UI
assertions. Its original intent (missing attendance audit cannot pass) is kept.
Existing draft UI, search-enabled and HTTP-200 assertions remain. Learner and
grade assertions and the accepted correlation helper/checks are unchanged.

## RED, GREEN and mutation evidence from this R4 session

All node test commands use `--test-concurrency=1`; Vitest uses `--maxWorkers=3`.
The checks are wired into the existing `e2e:roles:check` script, not left as
manual-only regressions. New files are included in the roles lint command.

| Command / condition                                                                                                                                                                                                                            | Exit | Verbatim output                                                                                                                                                                                                                                 |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pnpm --dir apps/portal exec tsx --test --test-concurrency=1 e2e/grade-fixture-isolation.check.ts` before fixture correction                                                                                                                   | 1    | `ℹ pass 0`; `ℹ fail 4`; `RED_GRADE_FIXTURE_ISOLATION_EXIT=1`                                                                                                                                                                                    |
| Same command after correction                                                                                                                                                                                                                  | 0    | `ℹ pass 4`; `ℹ fail 0`; `GREEN_GRADE_FIXTURE_ISOLATION_EXIT=0`                                                                                                                                                                                  |
| Same command, temporarily request `adminPage: adminSeparatePage`                                                                                                                                                                               | 1    | `ℹ pass 0`; `ℹ fail 4`; `MUTATION_SHARED_GRADE_FIXTURE_EXIT=1`                                                                                                                                                                                  |
| Same command, temporarily make the real adminSeparatePage callback open a new tab in the teacher context                                                                                                                                       | 1    | `ℹ pass 2`; `ℹ fail 2`; `MUTATION_DISTINCT_PAGES_SHARED_CONTEXT_EXIT=1`                                                                                                                                                                         |
| `pnpm --dir apps/portal exec tsx --test --test-concurrency=1 e2e/attendance-policy-audit.check.ts`, before journey correction                                                                                                                  | 1    | `ℹ pass 12`; `ℹ fail 1`; `RED_ATTENDANCE_JOURNEY_CONTRACT_EXIT=1`                                                                                                                                                                               |
| Same attendance command, draft zero-fact guard temporarily removed                                                                                                                                                                             | 1    | `ℹ pass 12`; `ℹ fail 1`; `MUTATION_DRAFT_ABSENCE_GUARD_REMOVED_EXIT=1`                                                                                                                                                                          |
| Same attendance command, authoritative cardinality/correlation guards temporarily removed                                                                                                                                                      | 1    | `ℹ pass 5`; `ℹ fail 8`; `MUTATION_PUBLICATION_GUARDS_REMOVED_EXIT=1`                                                                                                                                                                            |
| `pnpm --dir apps/portal exec tsx --test --test-concurrency=1 e2e/audit-correlation.check.ts e2e/grade-fixture-isolation.check.ts e2e/attendance-policy-audit.check.ts` restored                                                                | 0    | `ℹ tests 39`; `ℹ pass 39`; `ℹ fail 0`; `RESTORED_P48_FOCUSED_CHECKS_EXIT=0`                                                                                                                                                                     |
| `pnpm --dir apps/portal exec tsc --noEmit -p tsconfig.e2e.json`                                                                                                                                                                                | 0    | `P48_FULL_E2E_TYPECHECK_EXIT=0`                                                                                                                                                                                                                 |
| `pnpm --dir apps/portal run e2e:roles:typecheck`                                                                                                                                                                                               | 0    | `P48_ROLES_TYPECHECK_EXIT=0`                                                                                                                                                                                                                    |
| `pnpm --dir apps/portal exec eslint -c e2e/eslint.roles.config.mjs e2e/list-a-teacher-grades.ts e2e/grade-fixture-isolation.check.ts e2e/attendance-policy-audit.ts e2e/attendance-policy-audit.check.ts e2e/list-a-audit.ts --max-warnings=0` | 0    | `P48_FOCUSED_LINT_EXIT=0`                                                                                                                                                                                                                       |
| `pnpm --dir apps/portal run e2e:roles:lint --max-warnings=0`                                                                                                                                                                                   | 0    | `P48_ROLES_LINT_EXIT=0`                                                                                                                                                                                                                         |
| `pnpm --dir apps/portal exec vitest run src/tests/tenant-isolation/us-37-1-audit-search.wire-shape.test.tsx --maxWorkers=3 --no-coverage`                                                                                                      | 0    | ` Test Files  1 passed (1)`; `      Tests  2 passed (2)`; `P48_AUDIT_WIRE_VITEST_EXIT=0`                                                                                                                                                        |
| `node scripts/check-spec-traceability.mjs`                                                                                                                                                                                                     | 0    | `PASS`; `P48_SPEC_TRACEABILITY_EXIT=0`                                                                                                                                                                                                          |
| `node scripts/check-tenancy-invariants.mjs`                                                                                                                                                                                                    | 0    | `tenancy invariants: 537 findings (TENANCY-001=530, TENANCY-002=7); 210 current / 210 recorded identities; 11 sanctioned IDENTITY_LIFECYCLE decisions; 316 triaged BASELINE; 9236 tenant-scoped calls scanned`; `P48_TENANCY_INVARIANTS_EXIT=0` |
| `node scripts/check-openapi-breaking.mjs`                                                                                                                                                                                                      | 0    | `PASS: openapi backward compatible (1407 released paths, 1740 operations, 869 reviewed exception(s))`; `P48_OPENAPI_BREAKING_EXIT=0`                                                                                                            |
| `NODE_PATH="$PWD/node_modules/.pnpm/tslib@2.8.1/node_modules" node scripts/check-openapi-freshness.mjs`                                                                                                                                        | 0    | `PASS: backend/openapi.json exactly matches a fresh deterministic export`; `P48_OPENAPI_FRESHNESS_EXIT=0`                                                                                                                                       |
| `node scripts/check-openapi-response-schemas.mjs`                                                                                                                                                                                              | 0    | `PASS: 3196 operations / 3146 success responses; 1361 schema omissions (exact baseline sealed)`; `P48_OPENAPI_RESPONSE_SCHEMAS_EXIT=0`                                                                                                          |

The offline harness command was:

`test ! -e "$PWD/apps/portal/e2e/.p48-no-credentials" && BP_SEED_CREDENTIALS="$PWD/apps/portal/e2e/.p48-no-credentials" VITE_SUPABASE_PUBLISHABLE_KEY=list-only VITE_SUPABASE_URL=http://127.0.0.1:54321 pnpm --dir apps/portal run e2e:roles:check`

Exit 0: `ℹ tests 271`; `ℹ pass 271`; `ℹ fail 0`;
`P48_ROLES_OFFLINE_LIST_ONLY_CHECKS_EXIT=0`. The inert `list-only` value is for
config enumeration only, not a real key or runtime authentication proof. The
credential path was checked absent before collection; no credential file was
read. The wrapper's Playwright operations enumerate tests or deliberately refuse
a hosted endpoint before a browser/server starts.

After restoring the additional same-context/different-tab mutant, the combined
39-check command above ran in three more fresh processes. The command wrapper
parsed each process's actual exit and node:test totals:

- `P48_FINAL_FRESH_RUN_1 exit=0 tests=39 pass=39 fail=0`
- `P48_FINAL_FRESH_RUN_2 exit=0 tests=39 pass=39 fail=0`
- `P48_FINAL_FRESH_RUN_3 exit=0 tests=39 pass=39 fail=0`

The final full E2E typecheck and focused lint also exited 0:
`P48_FINAL_FULL_E2E_TYPECHECK_EXIT=0`; `P48_FINAL_FOCUSED_LINT_EXIT=0`.
`git diff --exit-code -- apps/portal/e2e/auth.fixture.ts apps/portal/e2e/audit-correlation.ts apps/portal/e2e/audit-correlation.check.ts`
confirmed that the original fixture implementation and accepted helper/checks
were restored byte-for-byte:
`P48_ORIGINAL_FIXTURE_AND_ACCEPTED_HELPER_UNCHANGED_EXIT=0`.

Retained unsuccessful attempts, not represented as passes:

- Initial attendance test-first run could not import the not-yet-written helper:
  `code: 'ERR_MODULE_NOT_FOUND'`; `RED_ATTENDANCE_POLICY_AUDIT_EXIT=1`.
- First formatted combined run found whitespace sensitivity in a new source
  assertion: `ℹ pass 38`; `ℹ fail 1`; `P48_FOCUSED_CHECKS_EXIT=1`. The assertion
  still checks the same runtime identity guards but now accepts formatted
  argument whitespace; it was not removed.
- Initial offline harness invocation without a list-only key was refused:
  `AssertionError [ERR_ASSERTION]: Error: REFUSED: VITE_SUPABASE_PUBLISHABLE_KEY is not set. Set it to the publishable key of the target project (for the local stack, see `supabase
  status`).`; `P48_ROLES_OFFLINE_CHECKS_EXIT=1`. Only the no-network collection
  environment was supplied on rerun; no assertion was changed.
- First lint-wrapper invocation incorrectly forwarded a literal `--`:
  `No files matching the pattern "--max-warnings=0" were found.`;
  `P48_ROLES_LINT_EXIT=2`. The corrected invocation above passed without a rule
  change or suppression.
- A final format-only check after appending the repeated-run evidence reported
  `[warn] ../../docs/audit/P48_AUDIT_CORRELATION_R4_20261207.md` and
  `P48_FINAL_FORMAT_CHECK_EXIT=1`; the appended report was then formatted with
  Prettier before the final check.

All mutants were restored. No test assertion was removed for a mutation. No
backend, migration, generated contract, baseline, floor or lint/type suppression
was changed. No backend full suite, production build, staging journey,
deployment, migration application, push or external-system write is claimed.

## Remaining owner acts

The accepted draft classification needs no further CTO decision. Backend owners
still owe atomic audit writers and failure/rollback proof for the authoritative
attendance mutations. An authorized staging operator then re-records the actual
learner, grade and attendance journeys with existing credentials, fixtures,
scopes and local TLS pin; use the R3 operator command with `--workers=2`. Local
fixture/contract checks do not close that broader evidence gap.

Recovery is a normal reviewed reversal of this harness-only change; no schema or
production state was changed by it.
