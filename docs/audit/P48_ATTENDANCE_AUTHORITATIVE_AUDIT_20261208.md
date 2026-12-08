# Roadmap 48 — authoritative attendance audit writer

Decision: CTO-ATTENDANCE-AUDIT-001. Local implementation and focused verification
only; this is not graph admission, canonical backend coverage, browser correlation,
release approval or live-system evidence. The assigned branch starts at
744c0648c6. The source report P48_AUDIT_CORRELATION_R3_20261206.md was read before
implementation, including its R4 correction and the decided draft exemption.

## Authoritative configured-attendance inventory

The following are the implemented official mutations named by the ruling. Source
locations below refer to the delivered tree unless explicitly labelled baseline.

| Mutation | Service / helper / SQL authority | Before | Delivered audit binding |
| --- | --- | --- | --- |
| Policy publication, including superseding the prior policy | `backend/src/attendance/attendance-policy.service.ts:106-156`; `attendance-policy-transition.helper.ts:62-89`; `supabase/migrations/20261110123000_attendance_policy_intents.sql:25-97` | The baseline helper called the publish function and `recordWorkflowTransition`, but no audit writer (baseline helper lines 61-75). | `attendance-policy-transition.helper.ts:77-88`: UPDATE / AttendancePolicyVersion / published policy id, actor, tenant and resolved school in the same transaction as the SQL function and TransitionRecord. Supersession is part of this ONE publication, not a second audit fact. |
| Configured attendance commit and closing the session | `backend/src/attendance/attendance-configured-commit.service.ts:98-130`; `attendance-configured-commit-write.helper.ts:15-79`; `supabase/migrations/20261110083001_attendance_configured_sessions.sql:379-459` | Baseline write helper lines 29-62 updated marks, appended commit and committed marks, then returned without an audit. | `attendance-configured-commit-write.helper.ts:66-77`: CREATE / AttendanceCommit / commit id, actor, tenant and resolved school. Existing Serializable retry wraps the entire unit. The deferred SQL complete-check closes the session in that transaction; it is not a separate mutation requiring a second fact. |
| Configured correction | `backend/src/attendance/attendance-correction.service.ts:35-135`; `attendance-correction-write.helper.ts:73-152`; `supabase/migrations/20261110124000_attendance_corrections.sql:7-42`; `20261110124002_attendance_enabled_status_guard.sql:66-83` | Baseline helper lines 99-115 appended a correction with no audit and no encompassing interactive transaction. | `attendance-correction-write.helper.ts:101-132`: correction append and CREATE / AttendanceCorrection / correction id now share one transaction; actor, tenant and resolved school are retained. Unique-intent/version conflict recovery remains outside the aborted transaction. |
| Configured reopen | No implemented route, service method, helper or SQL reopen function was found in configured attendance. `attendance-configured-session.service.ts:70-76` returns an existing aggregate rather than reopening it. `20261110083001_attendance_configured_sessions.sql:281-297` refuses ANY update of a committed session. | No authoritative reopen implementation exists to instrument. | No new reopen journey or lifecycle permission was invented. INV-TRUTH-036 explicitly binds any future authoritative reopen to the same audit requirement. |
| Policy draft / uncommitted session preparation | Policy draft: `attendance-policy.service.ts:46-104`. Open UNMARKED session/roster: `attendance-configured-session-open.helper.ts:72-146`. Roster drift: `attendance-configured-roster-drift.helper.ts`. | Not an official policy publication or committed mark. | Draft policy remains audit-free, as expressly decided. Opening/retrieving an uncommitted session is not a configured reopen. No audit writer was added to preparation paths. |

The SQL functions/triggers do not themselves insert attendance audit rows. Their
NestJS callers own the encompassing business-plus-audit transaction. No SQL
function, existing migration or schema was changed; therefore no new migration
or migration-application step is needed for this implementation.

## Existing writer, naming and actual school-id space

No second audit writer was created. The reused persistence function is
`backend/src/audit/integrity/audit-dual-write.helper.ts:40-49`:

> `const writer: LegacyWriter = opts.tx ?? prisma;`
> `await writer.audit_logs.create({ data: legacyRow(params) });`

`AuditService.logAwait` delegates to that same function at
`backend/src/audit/audit.service.ts:92-100`. With an explicit `tx`, it neither
opens a second transaction nor swallows the insert failure. The shared row
builder at `audit-dual-write.helper.ts:20-32` owns actor/action/resource/tenant/
school and successful status. Attendance calls this canonical persistence
function directly, with `{ tx }`, rather than adding another insert helper.

Action names follow `backend/src/audit/audit-log.types.ts:3-19` (CREATE/UPDATE)
and aggregate names follow the existing PascalCase audit resource convention
(for example GradingScaleVersion at `backend/src/grades/grading-scale-version.service.ts:66-80`).
All three new facts have empty changes: no marks, learner list, reason or policy
configuration is copied.

A school-search fact MUST store schools.id, not organizations.id:
`backend/src/audit/audit-search.service.ts:116-124,141-165` resolves organization
roles to schools.id and predicates audit_logs.school_id with that id.
`backend/prisma/schema.prisma:5992-5995` defines distinct school and leaf ids.
`backend/src/attendance/attendance-audit-scope.helper.ts:10-26` is ONLY a scope
resolver, not a writer. It queries schools by tenant AND leaf organization
inside the business transaction and fails with AUDIT.FACT.UNAVAILABLE if no
school resolves. There is no tenant-only fallback or unsearchable NULL fact.
The new tests use different organization/school ids and apply the real
buildAuditSearchWhere predicate to the retained rows.

INV-TRUTH-036 already required same-transaction official-record auditing, so no
new invariant id was reserved. Its existing clause at
`docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md:1013-1045` now explicitly
covers authoritative policy publication and the attendance ruling, replay,
redaction, TransitionRecord separation and its enforcing attendance test.

## Wider attendance inventory (not substituted for configured writes)

Existing legacy/tertiary writers were inventoried, not repurposed to point at a
different aggregate. A row existing does not certify its privacy or school-id
binding. These are explicit follow-ups, not claims that all attendance variants
now conform to CTO-ATTENDANCE-AUDIT-001.

- Legacy register approval: `attendance-records.service.ts:117-135` and
  `attendance-register-update.helper.ts:60-78` write UPDATE/AttendanceRecord in
  the status transaction, but omit school_id. Other register status/date/notes
  updates are not audited by that helper (lines 58,67). Follow up legacy status
  mutations separately; they are not the configured commit/correction routes.
- Legacy committed-entry corrections: `attendance-entry-correction.helper.ts:92-123`
  writes UPDATE/AttendanceEntry on the caller's transaction. Its changes contain
  prior/next values and reason, and school_id is the organization id
  (lines 103,107-118): privacy/id-space follow-up, not the configured correction
  implementation. Draft entry preparation does not use this correction writer.
- Legacy draft discard: `attendance-register-discard.helper.ts:14-40,60-79`
  writes DELETE/AttendanceRecord in the delete transaction; school_id receives
  the organization id. This draft-register discard is distinct from the policy
  draft exemption. School-id mapping remains a follow-up.
- Legacy bulk completion: `attendance-mark-transaction.helper.ts:140-169` commits
  the register without a transactional audit; `attendance-mark.service.ts:82-94`
  calls fire-and-forget CREATE/BulkAttendance AFTER that transaction. The current
  bulk profile refuses before effects at `attendance-mark.service.ts:43-45`.
  Do not activate that path as if its audit were atomic.
- Tertiary late-policy publication: `tertiary-late-policy.service.ts:87-136` uses
  auditTertiary on its transaction. Excuse request/decision:
  `tertiary-excuse-write.helper.ts:73-113,163-209`; exception request/decision:
  `tertiary-exceptions.service.ts:99-132` and
  `tertiary-exception-decide.helper.ts:107-143`; eligibility decision:
  `tertiary-eligibility-decide.helper.ts:87-136`; appeal submission/decision:
  `tertiary-appeals.service.ts:63-94` and `tertiary-appeals-decide.helper.ts:78-119`;
  notice issue/withdraw:
  `tertiary-notices-issue.helper.ts:94-155` and
  `tertiary-notices.service.ts:69-95`; activation evidence and boundary records:
  `tertiary-activation-evidence-write.helper.ts:53-83,117-141` all already call
  auditTertiary with the business transaction. Its row insert is
  `tertiary-attendance-decisions.helper.ts:179-198`; school_id receives
  actor.organizationId at line 190, requiring a separate school-id-space sweep.
  Notice dispatch also has its own tx audit at
  `tertiary-notice-dispatch.service.ts:91-149`; delivery attempts/feature-phone
  evidence are not configured official mark commits.
- The separate feature-85 course-attendance subsystem publishes/corrects via a
  persistence port (`backend/src/tertiary-attendance/tertiary-attendance-sessions-flow.helper.ts:421-479`
  and `tertiary-attendance-capture-record.helper.ts:36,108`). It has no enabled
  database adapter: `tertiary-attendance-store.port.ts:33-50` requires future
  same-transaction audit, and `tertiary-attendance.module.ts:19-23,35-36` binds
  refusing providers. It cannot provide a real configured reopen or substitute
  for these configured-attendance mutations.

## INV-VERIFY-013 sibling publication sweep

The named sibling publishers already write audit rows. None of their inspected
backend publisher paths uses recordWorkflowTransition or transition_records;
the TransitionRecord premise applies to attendance in this tree, not all three
siblings. Their current audit presence must not be mistaken for broader
conformance.

| Sibling | Audit presence and exact source | Follow-up only; no sibling production edits |
| --- | --- | --- |
| Fee-policy publication | `backend/src/finance/fee-policy-publish.service.ts:152-166` calls writeFeePolicyAudit in its Serializable transaction; `fee-policy-publish.helper.ts:104-124` inserts finance.fee_policy.published / FeePolicyVersion. | No missing insert found. Helper line 121 stores organizationId as school_id: verify/correct school-search id mapping separately. The finance-collection publication specs import this same publisher. |
| Grading-scale activation | `backend/src/grades/grading-scale-version.service.ts:50-83` calls AuditService.logAwait with `{ tx }` at lines 66-80, CREATE / GradingScaleVersion. | No missing insert found. This path is tenant-scoped and supplies no school_id; school-search/profile scope needs a separate review, not an invented school decision here. |
| Timetable publication | `backend/src/timetable/timetable-version-publish.service.ts:61-64` invokes SQL; `supabase/migrations/20261110124354_timetable_versions_functions.sql:548-553` inserts timetable.published / timetable_version inside that function. Withdrawal also inserts at lines 641-646. | No missing insert found. SQL stores p_organization_id as school_id at line 550: school-id-space follow-up; do not edit the historical migration. |

## Test-first, mutation and restored evidence

All commands below ran here. Jest always used explicit --runTestsByPath and
--maxWorkers=3. From backend, NODE_PATH was set to the prepared tslib package.

Core command:
`npx jest --runTestsByPath src/attendance/attendance-authoritative-audit.spec.ts --maxWorkers=3 --no-coverage`

- Before implementation: `Tests:       7 failed, 3 passed, 10 total` and
  `P48_TEST_FIRST_EXIT=1`. Each missing writer failed row-presence and injected
  audit-failure assertions; correction also failed post-callback rollback.
- Distinct school-id test first: `Tests:       6 failed, 7 passed, 13 total`,
  `P48_SCHOOL_TEST_FIRST_EXIT=1` before adding the school resolver.
- Remove ONLY publication's persistAuditWrite call: expected
  `Tests:       3 failed, 10 passed, 13 total`, `P48_MUTATION_PUBLICATION_EXIT=1`.
- Restore publication; remove ONLY commit's persistAuditWrite call: expected
  `Tests:       3 failed, 10 passed, 13 total`, `P48_MUTATION_COMMIT_EXIT=1`.
- Restore commit; remove ONLY correction's persistAuditWrite call: expected
  `Tests:       3 failed, 10 passed, 13 total`, `P48_MUTATION_CORRECTION_EXIT=1`.
- Restore every writer, with unchanged assertions:
  `Tests:       13 passed, 13 total`, `P48_RESTORED_AUDIT_EXIT=0`.

The 13 cases exercise the real services, canonical writer and audit-search
predicate with a transactional persistence double: one minimum fact, replay
without a duplicate, whole-state rollback when the audit insert fails, no fact
or business mutation after injected commit failure, unresolved-school refusal,
and audit-free policy draft creation. Root and transaction delegates are
separate; an escaped audit/scope read throws. This is not a PostgreSQL, staging
or browser proof and is not represented as one.

Regression command from backend:
`npx jest --runTestsByPath $(git ls-files 'src/attendance/*.spec.ts') src/attendance/attendance-authoritative-audit.spec.ts src/audit/audit-search-school-id-space.spec.ts src/audit/integrity/audit-dual-write.helper.cov.spec.ts --maxWorkers=3 --no-coverage`

Result: `Test Suites: 162 passed, 162 total`, `Tests:       1290 passed, 1290 total`,
`P48_COMPLETE_ATTENDANCE_EXIT=0` (rerun after the fixture type corrections).

Build typecheck:
`NODE_OPTIONS=--max-old-space-size=8192 npx tsc -p tsconfig.build.json --noEmit`
ran in a tracked background job with a log: `P48_FINAL_TYPECHECK_EXIT=0`.
Changed TypeScript files were formatted with npx prettier --write before eslint;
changed-file eslint --max-warnings=0 returned `P48_COMPLETE_ESLINT_EXIT=0`.
The new audit spec and its imported fixture were also checked independently with
`npx tsc --noEmit --strict --skipLibCheck --experimentalDecorators --emitDecoratorMetadata --esModuleInterop --target es2023 --module commonjs --moduleResolution node --types jest,node src/attendance/attendance-authoritative-audit.spec.ts`:
`P48_FINAL_AUDIT_TEST_TYPECHECK_EXIT=0`. That additional check first exposed a
widened fixture status and a mock that could not type an absent policy; both
fixture types were corrected without suppressions or runtime/assertion changes.

Required repository gates run here:

- `node scripts/check-spec-traceability.mjs`: `PASS`, `P48_VERIFIED_SPEC_TRACEABILITY_EXIT=0`.
- `node scripts/check-tenancy-invariants.mjs`: `P48_VERIFIED_TENANCY_EXIT=0`; its existing
  findings/identity baseline is not a zero-finding claim. The first foreground
  attempt timed out after its backend scan (exit 124); the longer tracked retry
  completed all surfaces with exit 0.
- `node scripts/check-openapi-breaking.mjs`: `P48_OPENAPI_BREAKING_EXIT=0`, no new
  breaking exception was added.
- `node scripts/check-openapi-response-schemas.mjs`: `P48_OPENAPI_RESPONSE_SCHEMAS_EXIT=0`.
- `node scripts/check-openapi-freshness.mjs`: `PASS: backend/openapi.json exactly matches a fresh deterministic export`, `P48_FINAL_OPENAPI_FRESHNESS_EXIT=0`.
- `git diff --check`: `P48_DIFF_CHECK_EXIT=0`.

No controller/DTO/OpenAPI schema or generated projection changed. The canonical
freshness gate builds and exports offline with its public placeholder environment;
no hand-edited OpenAPI/client output or projection regeneration was needed.

## Existing assertions and fixture-only repairs

No existing assertion was deleted or skipped, and no floor or baseline changed.
The initial attendance regression exposed missing audit/school delegates and the
new correction transaction in existing doubles. Only those fixture dependencies
were supplied, except these explicitly authorized secure-outcome restatements:

- `backend/src/attendance/FR-007.BP-ATTENDANCE-COMMIT-001.spec.ts:157,174-185`:
  before, the absence test's exact transaction-table set excluded audit_logs and
  schools; after, it requires attendance tables PLUS audit_logs and read-only
  schools, asserts exactly one audit insert, and retains the original no guardian
  message/table and read-only enrolment assertions. The old title's only-attendance
  wording was changed to describe the mandatory audit, not a messaging effect.
- `backend/src/attendance/FR-016.feature-01-scope.spec.ts:81-90,194-203`:
  before, every new table would be checked via organization_id == ORG; after,
  attendance and schools still require the identical organization predicate,
  while audit_logs must carry its resolved schools.id in school_id. Every tenant
  assertion is retained; no table is excluded from the checks.
- `backend/src/attendance/attendance-correction.row-proof-w15-feature-01.spec.ts:137-145`:
  the same organization_id-only assumption -> table-appropriate audit school_id
  equality, retaining all original tenant/attendance/authorization assertions.

## Remaining work, production signal and recovery

- The R4 browser correlation harness described in the source report assumed
  workflow.transition.committed / attendance_policy_version. Actual canonical
  writer vocabulary is UPDATE / AttendancePolicyVersion. The portal harness must
  bind to those actual values and be rerun by its owner; portal paths are outside
  this job. Neither the row writer nor a unit test proves that staging journey.
- A future configured reopen must implement the same fact contract before it can
  be enabled; no reopen product decision or endpoint was added by this job.
- Legacy/tertiary and named sibling school-id-space issues above remain follow-ups;
  no claim of universal attendance/audit conformance is made.
- Canonical full-backend Docker coverage and receipt validation belong to the
  canonical runner, not this worker. No full backend suite, live provider call,
  deployment, migration application or push was performed.
- Production verification must correlate the returned policy/commit/correction id
  with exactly one actor/action/resource/tenant/school fact. A missing row or a
  failed atomic write must block acknowledgement, not be repaired with a later
  best-effort audit insert. Monitor failed mutations/audit persistence and search
  with the actual school id. Containment is to disable the affected mutation;
  recovery is a reviewed revert of this code change, with no schema rollback.
