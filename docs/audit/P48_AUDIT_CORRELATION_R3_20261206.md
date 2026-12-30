# R6 / roadmap item 48 — exact audit correlation, continuation R3

Local correlation helper: VERIFIED. E2E integration: IMPLEMENTED / NOT RUN.
Overall R6 status: OPEN. Staging journeys: NOT RUN in this session; no release
or backend conformance is claimed.

R4 correction (2026-12-07): the original teacher-principal claim below was
invalid: `teacherPage` and `adminPage` both consumed Playwright's default
`page`, so administrator setup replaced the teacher session. R4 uses
`adminSeparatePage`, retains teacher submission/read-back on `teacherPage`, and
adds page/context identity assertions plus a revert-proven fixture regression.
Current local proof and the attendance CTO disposition are recorded in
`P48_AUDIT_CORRELATION_R4_20261207.md`; the R3 proof table below is historical,
not a new run or browser proof of the corrected journey.

## Delivered boundary

- `apps/portal/e2e/audit-correlation.ts`: pure fail-closed identity/wire helper.
- `apps/portal/e2e/audit-correlation.check.ts`: source-shaped positive and
  hostile fixtures; these are unit fixtures, not staging audit records.
- `apps/portal/e2e/list-a-audit.ts`: observe the real UI request and its exact
  response, read only its signed-in BFF principal id, and search through the
  administrator UI. The lower time bound is `request.timing().startTime`, not
  two minutes before a click; the upper bound is receipt of that request's
  response. The UI's minute-granularity search is widened only for retrieval;
  the matcher uses the precise wire timestamp and the original request bounds.
  One successful fact must bind actor, action, resource type and id, and time
  together; the exact audit id and action/resource/actor/status cells must also
  appear on screen.
- `apps/portal/e2e/list-a-learners.spec.ts`: observe its existing Commit, then
  correlate after the existing learner read-back.
- `apps/portal/e2e/list-a-teacher-grades.ts`: observe the teacher's existing
  Submit for review and read back on `teacherPage`; audit search now uses the
  existing `adminSeparatePage` fixture in its own browser context. The former R3
  claim that `adminPage` preserved the teacher principal was false. No
  capability is added; both principals remain required by the gate. R4 proves
  fixture wiring locally, not a staging submission under the teacher principal.
- `docs/release/V1_LIST_A_INVENTORY.md`: revoke the old uncorrelated proof for
  rows 44/45; historical runs are retained and not represented as runs of this
  change.

No backend, migration, generated file, dependency, CI-gate or feature-spec
change.

## Source-derived action/resource bindings

Learner commit:

- `backend/src/enrollments/learner-batch/learner-batch-item-record.helper.ts:58-69`
  calls the audit writer with `action: 'learner_batch.committed_item'` and the
  current batch id.
- `backend/src/enrollments/learner-batch/learner-batch-audit.helper.ts:58-66`
  inserts `audit_logs` with `user_id: entry.actorId`,
  `resource_type: 'learner_batch'`, `resource_id: entry.batchId`,
  `status: 'success'`.
- The observed POST is `/enrollments/batches/:batchId/commit`; its returned
  `batch_id` must agree with that request path and its state must be
  `committed`. Validation's audit action cannot satisfy the check.

Grade submission:

- `backend/src/academic-publication/academic-publication-grades.controller.ts:130-135`
  admits `OPS.GRADE_SUBMIT`.
- `backend/src/common/capabilities/academic-publication.capabilities.ts:17`
  assigns `GRADE_SUBMIT: 'academic-publication.grade.submit'`.
- `backend/src/academic-publication/grade-submission.service.ts:50-85` runs the
  audited intent and returns `dto.intent_id` as its result reference (line 82).
- `backend/src/academic-publication/academic-publication-intent.helper.ts:103-112`
  inserts `audit_logs` with the actor, `action: actor.operation`,
  `resource_type: 'AcademicPublication'`, `resource_id: ref`, and success
  status. Consequently the audit resource is the submit REQUEST's `intent_id`,
  not an assessment id or a grade-version id. The response must identify the
  same assessment and a nonempty submitted cohort.

## Attendance disposition (R4 correction under CTO-ATTENDANCE-AUDIT-001)

The audit-search test still signs in as the administrator only
(`declareAuditSearchJourney`). R4 retains `NOT_PROVEN` and the missing writer's
source location in its title. It now observes the actual draft response and
asserts zero facts for that policy before publishing, then observes publication,
reloads its published UI state and requires exactly one precise
actor/event/resource/time-bound audit fact and the same row on screen. The
unconditional known-gap failure is replaced by that real presence assertion; it
is not skipped, expected-failed or reported as a passing staging correlation.
The draft-save UI assertion is preserved, never treated as an audit fact.

Source trace:

- `backend/src/attendance/attendance-policy.service.ts:75-86`: draft creation
  returns a policy version, with no audit writer.
- `backend/src/attendance/attendance-policy-transition.helper.ts:64-74`:
  authoritative publication executes the publish function and calls
  `recordWorkflowTransition`.
- `backend/src/common/workflow-contract/workflow-transition-record.helper.ts:143-158`:
  that helper writes `transition_records`, not `audit_logs`.
- `backend/src/attendance/attendance-configured-commit-write.helper.ts:29-62`:
  the teacher journey's configured commit writes session marks, a commit and
  commit marks, then returns; there is no audit insert.
- `backend/src/attendance/attendance-correction-write.helper.ts:99-115`: the
  configured correction writes `attendance_corrections`, then returns; there is
  no audit insert.
- Existing legacy audit writers were inspected, not repurposed:
  `attendance-register-update.helper.ts:67-76` writes UPDATE/AttendanceRecord
  only for approval; `attendance-entry-correction.helper.ts:99-120` writes
  UPDATE/AttendanceEntry for legacy corrections;
  `attendance-register-discard.helper.ts:25-38` writes DELETE/AttendanceRecord
  for a discarded draft. They refer to different aggregates from configured
  sessions/commits. `attendance-mark.service.ts:43-45` refuses bulk marking
  before its later audit call.
- `backend/src/attendance/attendance-capture-grant.helper.ts:28-44` puts the
  capture grant in front of legacy writes and gives it only to teachers, not the
  audit journey's administrator. `attendance-record-authz.helper.ts:48-50`
  enforces it before a legacy register read. No extra grant, legacy workflow or
  new backend audit fact was invented here. This does not claim that no teacher
  anywhere can write a legacy attendance audit fact.

Backend follow-up: implement the required atomic authoritative attendance audit
writers, including publication, and re-record. R4's publication expectation uses
the event and aggregate already declared in
`workflow-contract.registry.ts:43,62` (`workflow.transition.committed`,
`attendance_policy_version`), not a claim that a TransitionRecord is an
audit_logs row or that the missing writer exists.

## Draft-audit question resolved by CTO-ATTENDANCE-AUDIT-001

The CTO answered on 2026-12-07: creating or editing an attendance-policy DRAFT
produces no audit fact; every authoritative attendance mutation (publish,
activate, mark, correct) writes exactly one audit_logs row in the same
transaction. This harness change adds no draft audit writer. The following
historical quotations explain the former question; they are not a new spec
change. The security specification's history/logging requirements do not
enumerate a draft audit class; the general audit feature speaks of protected
mutation classes, the attendance event list names publish/commit/correction, and
the grades event list explicitly includes draft saved. Omission from a list is
not treated as an exemption.

docs/architecture/specs/SECURITY_SPEC.md:489

> Automated tests must exercise cross-tenant/child disclosure, identity and
> authority failure, legal hold, immutable financial/academic/audit history,
> backup/tombstone handling, provider deletion, partial failure, retry and a
> full incident exercise. Production completion additionally requires retained
> target-environment evidence and named operational ownership.

docs/architecture/specs/SECURITY_SPEC.md:569

> Every log uses `request_id` and, where safe, a hashed/internal operation
> reference rather than copying the client envelope or provider response.

features/feature-15-durable-process.md:85

> - **FR-003** (`BP-AUDIT-WRITE-001`): The platform MUST commit the minimum
>   required audit fact with each protected mutation, read, disclosure or effect
>   class: for a reversible internal mutation an injected audit-write failure
>   MUST roll back the entire business, audit, outbox and idempotency
>   transaction; before an external effect a durable pre-attempt fact MUST
>   exist, and response loss MUST retain the original identity and restricted
>   reconciliation without fabricating rollback. Proven by 6 acceptance
>   criteria: `BP-AUDIT-WRITE-AC-001`, `BP-BLUEPRINT-0068-R03-AC-001`,
>   `BP-BLUEPRINT-0140-R01-AC-001`, `BP-BLUEPRINT-0159-R01-AC-001`,
>   `BP-BLUEPRINT-0431-AC-001`, `BP-BLUEPRINT-0593-R01-AC-001`.

features/feature-78-security-audit.md:47

> - **FR-007** (BP-AUDIT-EXPORT-001): Audit facts MUST be append-only and
>   versioned; a correction MUST be a new linked fact; each fact MUST bind a
>   stable audit event id, catalogue operation id, applicable
>   intent/request/effect ids, outcome version, authoritative time and sequence,
>   principal type and id, tenant and applicable leaf/resource scope,
>   decision-reason category, target reference and correlation.

features/feature-31-record-boundaries.md:282

> **Audit events (atomic).** Version publish/supersede, commit, correction,
> enrol/transfer decisions, message dispatch, report-card issue/reissue,
> statement export, write-off, denied cross-scope access (count only).

features/feature-31-record-boundaries.md:294

> **Availability / RPO / RTO.** Commits are single transactions with the audit
> fact; RPO per LB-32; a lost response is resolved by the same intent id.
> Platform RPO/RTO are evidence-gated (OWNER-OPS-001-TARGETS): no RPO or RTO
> figure is stated until 7 green backup nights and one real-artifact restore on
> the production project exist; afterwards RTO 4 h / RPO 24 h are targets
> claimable only while the backup heartbeat is green (no more than 26 h since
> the last success), the latest real-artifact restore receipt is no more than 35
> days old and the school keeps paper registers and receipt books, and the RTO
> is replaced by the measured staging-drill value plus 50 percent.

features/feature-01-academic-publication.md:369

> **Audit events (atomic, redacted):** roster opened, marks
> submitted/conflicted, bulk applied, draft saved, submitted, moderated,
> approved/rejected, published, corrected, withdrawn, appeal filed/resolved,
> refusals by reason. Original and corrected values and the reason stay linked
> in the audit chain (BP-CAND-0593). A missing required audit write blocks the
> mutation (BP-AUDIT-WRITE-001).

The former draft-classification question is closed by CTO-ATTENDANCE-AUDIT-001.
Atomicity for authoritative mutations remains a backend obligation, unproved by
these browser-harness unit fixtures.

## Historical R3 local proof commands and observed output

The commands below ran in the R3 session in this checkout, not the R4 session.
Code was formatted with `pnpm exec prettier --write` on only changed TypeScript
files before lint.

| Proof command                                                                                                                                                                                                             | Exit | Verbatim output lines                                                                      |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---- | ------------------------------------------------------------------------------------------ |
| `pnpm --dir apps/portal exec tsx --test e2e/audit-correlation.check.ts` (restored helper)                                                                                                                                 | 0    | `ℹ tests 22`; `ℹ pass 22`; `ℹ fail 0`; `RESTORED_AUDIT_CORRELATION_UNIT_EXIT=0`            |
| `pnpm --dir apps/portal run e2e:roles:typecheck`                                                                                                                                                                          | 0    | `> tsc --noEmit -p e2e/tsconfig.roles.json`; `ROLES_E2E_TYPECHECK_EXIT=0`                  |
| `pnpm --dir apps/portal exec tsc --noEmit -p tsconfig.e2e.json`                                                                                                                                                           | 0    | `FULL_E2E_TYPECHECK_EXIT=0`                                                                |
| `pnpm --dir apps/portal exec eslint -c e2e/eslint.roles.config.mjs e2e/audit-correlation.ts e2e/audit-correlation.check.ts e2e/list-a-audit.ts e2e/list-a-learners.spec.ts e2e/list-a-teacher-grades.ts --max-warnings=0` | 0    | `AUDIT_CORRELATION_LINT_EXIT=0`                                                            |
| `pnpm --dir apps/portal exec vitest run src/tests/tenant-isolation/us-37-1-audit-search.wire-shape.test.tsx --maxWorkers=3 --no-coverage`                                                                                 | 0    | ` Test Files  1 passed (1)`; `      Tests  2 passed (2)`; `AUDIT_WIRE_SHAPE_VITEST_EXIT=0` |

The roles-only tsconfig does not include these list-A files, so the full E2E
tsconfig was also checked. No browser execution is implied by either type check.

Mutation proof (expected failing run): temporarily remove the
actor/action/resource comparisons and request-start lower bound from
`matchesAuditMutation`, without changing a test assertion; run the same tsx
command. Exit 1, `ℹ pass 12`, `ℹ fail 10`, `MUTATION_REMOVED_BINDINGS_EXIT=1`.
Failures include the unrelated resource, wrong actor, wrong resource type,
validation of the same batch, unrelated operation, stale row in the same
displayed minute, and the grade writer binding. Restore those comparisons; the
unchanged checks pass 22/22 as quoted above. The mutant is not part of the
delivered tree.

## Assertion replacement / evidence accounting

- Original `apps/portal/e2e/list-a-audit.ts:56`:
  `expect(await facts.getByRole('row').count()).toBeGreaterThan(1)` (any recent
  row) -> `expectAuditSearchFindsMutation`: one full
  actor/action/resource/request-time match plus the same audit id and exact
  cells in the table. Existing empty/table assertions are retained in that
  helper; the draft-save UI assertion remains in the attendance NOT_PROVEN test.
  Attendance cannot satisfy the missing binding with an unrelated row. In R4 the
  explicit known-gap failure becomes a real zero-draft/one-publication
  assertion.
- No learner or grade assertion was deleted or weakened. No existing backend
  test was changed.
- Inventory rows 44 (`BP-AUDIT-WRITE-001`) and 45 (`BP-AUDIT-SEARCH-001`) remain
  NOT_PROVEN; local helper checks do not prove audit atomicity or staging
  behaviour. R6 / roadmap item 48 remains open. Other inventory statuses retain
  their historical meaning; this task does not certify them on the new tree.

## Exact staging / owner acts owed (NOT RUN)

1. An authorized local-staging operator supplies the managed admin/teacher
   credentials, current E2E fixture configuration, loopback origin and staging
   TLS leaf pin through the existing harness. No secrets are to be committed.
   Prepare a fresh teacher assessment with no grade versions and the existing
   learner/withdrawal fixtures; keep their existing scopes/capabilities, without
   granting capture to the administrator.
2. From the approved local staging environment, with `APP_URL` set to that
   loopback origin and its fixture/TLS variables already provided, run
   `E2E_LIST_A_JOURNEYS=true pnpm --dir apps/portal exec playwright test e2e/list-a-learners.spec.ts e2e/list-a-grades.spec.ts e2e/list-a-attendance.spec.ts --workers=2 --reporter=line`.
   Retain the source-bound browser output and exact request/fact/UI bindings.
   The attendance NOT_PROVEN test is expected to fail at the stated prerequisite
   until the separate backend follow-up is delivered; do not reinterpret it as a
   pass or hide it.
3. After the approved attendance audit follow-up, verify the actual writer
   conforms to the declared event/resource expectation, rerun the attendance
   journey, and re-record all affected journeys on the exact candidate. Only
   that evidence can move item 48 / rows 44-45 out of their present open state;
   atomic audit failure/rollback coverage remains a backend obligation, not this
   helper's claim.
4. Draft classification is resolved by CTO-ATTENDANCE-AUDIT-001; no further CTO
   question remains for this task. No owner approval, Docker/staging run,
   deployment, migration application, live-system access or push was performed
   here.

Recovery: reverse this harness-only commit through normal review if needed;
there is no schema or production state to roll back. Never restore the old
any-recent-row assertion as audit evidence.
