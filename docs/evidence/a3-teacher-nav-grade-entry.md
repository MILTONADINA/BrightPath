# A3b teacher grade entry — versioned draft navigation

Base: 8b989cb6377468afa1098851a093f4cbe5a13e6c.
Scope: presentation binding and sidebar discovery only; no backend authority changes.
Continues docs/evidence/a3-teacher-nav-bindings.md without changing its historical receipts.
Existing BP-UX-WORKFLOW-SURFACE-001 / UX-NAV-AC-001 govern this change.

## Screen-to-handler trace

Route: apps/portal/src/routes/shared.routes.tsx:213 mounts /grades/class-entry
as ClassGradeEntry, imported from pages/grades/GradeEntry.tsx. This is NOT
/teacher/grade-entry or /teacher/grade-entry/:assessmentId (legacy screens).
The exact teacher catalogue at backend/src/auth/role-grants/first-school-role.catalogue.ts:225-233
holds five attendance operations plus BP-GRADE-DRAFT-001 and BP-GRADE-SUBMIT-001.
"Admitted" below means the operation grant admits the request, not a claim that
assignment, policy, release, tenant or resource checks necessarily succeed.

Initial load: GradeEntry.tsx:41-55 starts with an empty assessmentId, so both
screen queries are disabled. No assessment, cohort or grade write is requested
until the user deliberately opens a valid assessment UUID (lines 131-150).
There is no assessment-list/picker request on this screen.

| Trigger / client call | Request (relative to backend API) | Backend handler and decorator | Teacher grant admission |
| --- | --- | --- | --- |
| Open assessment; GradeEntry.tsx:46-50 -> fetchAssessmentById, lib/api/grades/assessments.ts:38-40 | GET /assessments/:id | AssessmentsReadController.findOne, backend/src/assessments/assessments-read.controller.ts:82-94; @AssessmentReadRoles(), no operation id | NO for a grant-only teacher: assessments-read-route.decorator.ts:13-14 uses RolesGuard and ASSESSMENT_READ_ROLES, not SchoolCapability. A live legacy teacher role is a separate authorization path. |
| Open assessment; GradeEntry.tsx:51-55 -> fetchGradeDraftCohort, lib/api/academic-publication/grade-drafts.ts:246-252 | GET /academic-publication/grades/drafts/:assessmentId/cohort | AcademicPublicationGradesController.draftCohort, academic-publication-grades.controller.ts:59-79; @SchoolCapability('BP-GRADE-DRAFT-001') | YES, BP-GRADE-DRAFT-001 held |
| Explicit per-learner Save; GradeLifecycleEntry.tsx:154-162 -> use-grade-draft-cells.ts:105-129 -> saveGradeDraft, grade-drafts.ts:159-172 | PUT /academic-publication/grades/drafts/:assessmentId/:learnerId | AcademicPublicationGradesController.saveDraft, academic-publication-grades.controller.ts:82-110; @SchoolCapability('BP-GRADE-DRAFT-001') | YES, BP-GRADE-DRAFT-001 held |
| Explicit submission; GradeLifecycleEntry.tsx:164-169 -> use-grade-submission.ts:44-68 -> submitGrades, grade-drafts.ts:176-188 | POST /academic-publication/grades/submissions | AcademicPublicationGradesController.submit, academic-publication-grades.controller.ts:113-135; @SchoolCapability('BP-GRADE-SUBMIT-001') | YES, BP-GRADE-SUBMIT-001 held; draft entry alone does not grant submission |
| Cohort retry, stale/incomplete/invalid-transition submission reload, conflict refresh or scale reload; GradeEntry.tsx:56-58, use-grade-draft-cells.ts:150-156, use-grade-submission.ts:87-116 | GET /academic-publication/grades/drafts/:assessmentId/cohort | Same draftCohort handler, @SchoolCapability('BP-GRADE-DRAFT-001') | YES, same draft read |

Save transmits intent_id, base_version, exact decimal value (or null), and
drafted_max_value; Idempotency-Key equals intent_id. A short-window throttle
retries the same save once. Unknown outcomes retain the authored intent for an
explicit retry. Submission transmits intent_id, assessment_id, base_versions
(learner_id/version pairs), with the same idempotency header; its unknown-outcome
retry retains the same intent. These are existing contracts, not changed here.

use-grade-cohort.ts:15-65 performs no transport: it merges newest cohort/save/
submission versions locally. No class roster or per-learner history route is
called. GradeEntry.tsx:69 supplies resolveBulkDraftAvailability(null), so the
bulk panel is not mounted (GradeLifecycleEntry.tsx:171-179); no bulk preview or
confirm request is made. Screen entry, typing and blur do not save drafts.

## Read gap and follow-up (not worked around)

The assessment detail request is not admitted by the teacher grant set alone.
It is display-only: GradeEntry.tsx:114 uses assessment.data?.name ?? 'Assessment',
and rendering/error/loading/roster/maximum decisions depend on the cohort query,
not the assessment detail query. Thus the denied label read does not block
entry once a valid assessment UUID is known. No new role, grant, backend read,
client bypass or unrelated operation binding is introduced here.

Follow-up: remove or replace the unauthorized display-name read through an
approved draft-supporting contract, and provide an authorized teacher assessment
discovery path rather than requiring a known UUID. GET /assessments is not called
here; its AssessmentListRead adapter admits review/publish/correct/withdraw duties,
not DRAFT/SUBMIT (role-grant-module-adapters.ts:86-103). Grant-only assessment
selection therefore needs separate review. No assertion of live/browser success
is made by this navigation-only job.

## Bounded change and landing contract

Append only /grades/class-entry -> BP-GRADE-DRAFT-001 to the registry, citing
academic-publication-grades.controller.ts:60,83. The explicit Grade Entry sidebar
candidate is outside the legacy /teacher/home gate and takes operationId from
NAV_OPERATION_BINDINGS, just like configured attendance. No other route is bound.

The test reads the backend's closed catalogue. With teacher grants, real
academic menu generation and filtering offer configured attendance then versioned
grade entry, and the grade deep link is admitted. Removing DRAFT while retaining
SUBMIT hides grade entry and refuses its deep link. Other teacher grants are not
invented prerequisites for the draft entry. Loading/stale projections stay closed.

Landing remains: school administrator and principal-with-administrator-grants
/admin/role-grants; finance officer with finance_preparer grants
/finance/collection/fee-drafts; teacher /teacher/attendance/configured.
With attendance SESSION absent but DRAFT retained, grade entry is now the honest
fallback rather than null. The original baseline fixture excludes both new
teacher entry bindings, preserving the historical base-refusal assertions.
FR-010's exact reviewed-binding snapshot adds only this cited pair; no assertion,
floor, baseline or ratchet is removed or weakened.

## Execution receipts

Dependency prerequisite:
`CI=true timeout 300 pnpm install --frozen-lockfile --prefer-offline`
Last line: `Done in 16.7s`.

Every Vitest invocation below uses the package test script with --maxWorkers=3,
one file per invocation. The failing-first run preceded production edits. The
new binding was then added and removed explicitly with the menu entry left in
place for the mutation proof. It was restored before the sole passing A3 run.
Each listed regression ran once; no passing test invocation was repeated.

Common prefix: `pnpm --filter @brightpath/portal run test`.
Path prefix unless stated: `src/components/navigation/capability-projection/`.

| File / state | Result line | Wrapper last line |
| --- | --- | --- |
| A3.teacherNavigation.test.ts, failing-first on base | Tests  3 failed \| 5 passed (8) | A3b failing-first test exit=1 |
| A3.teacherNavigation.test.ts, new binding removed | Tests  3 failed \| 5 passed (8) | A3b removed-binding mutation exit=1 |
| A3.teacherNavigation.test.ts, binding restored | Tests  8 passed (8) | A3b restored-binding test exit=0 |
| FR-010.prototypeModulesAbsent.test.ts | Tests  7 passed (7) | A3b reviewed-bindings regression exit=0 |
| BP-UX-WORKFLOW-SURFACE-001.grantRouting.test.ts | Tests  30 passed (30) | A3b grant-routing regression exit=0 |
| BP-RELEASE-AC-001.FR-005.feature-24-navigation.test.ts | Tests  3 passed (3) | A3b academic-navigation regression exit=0 |
| src/tests/release/release-navigation.G5.5.test.ts (no prefix) | Tests  5 passed (5) | A3b release-navigation regression exit=0 |

Changed-file lint from apps/portal:
`pnpm exec eslint src/components/navigation/capability-projection/A3.teacherNavigation.test.ts src/components/navigation/capability-projection/navOperationBindings.ts src/components/navigation/capability-projection/FR-010.prototypeModulesAbsent.test.ts src/hooks/useRoleNavigation/nav-academic.ts --no-warn-ignored --max-warnings=0`
Last line: `A3b changed-file eslint exit=0`.

Read-only checks (scripts inspected for remote/live calls before execution):

- `node scripts/check-backend-jest-mount-scope.mjs`: `PASS: 7012 backend jest specs read only inside backend/ (INV-VERIFY-097)`; last line `A3b mount-scope check exit=0`.
- `node --test scripts/script-tests-registered.test.mjs`: `ℹ pass 15`; last line `A3b test-registration check exit=0`.
- Memory prerequisite returned `OK level=1 swap_rate=0p/s available=68.6GB swap_used=0.0GB` before tenancy checks.
- `nice -n 10 node scripts/check-tenancy-invariants.mjs --selftest`: `selftest OK: 38 probe and ratchet cases hold`.
- `nice -n 10 node scripts/check-tenancy-invariants.mjs`: `tenancy invariants: 483 findings (TENANCY-001=477, TENANCY-002=6); 161 current / 161 recorded identities; 12 sanctioned IDENTITY_LIFECYCLE decisions; 310 triaged BASELINE; 9265 tenant-scoped calls scanned`; combined last line `A3b tenancy checks exit=0`.
- `node scripts/security-inventories.mjs --check`: `security inventories: current`; last line `A3b security inventories check exit=0`.

The sole allowed portal typecheck ran at the end:
`nice -n 10 pnpm --filter @brightpath/portal run typecheck`, after the memory
guard returned `OK level=1 swap_rate=0p/s available=70.7GB swap_used=0.0GB`.
Result: `portal typecheck: 0 errors (baseline 0, syntax-class 0)`, `PASS`.
Wrapper last line: `A3b portal typecheck exit=0`.

## Disposition

verdict: DONE for bounded navigation work, not browser or release admission.
regen_needed: none identified; no endpoint/DTO/generated contract changed and
security inventories are current. No tracked generated files regenerated.
follow_ups: unauthorized display-name read and assessment discovery as described above.
unrun: browser grade journey (prohibited by this job):
`pnpm --filter @brightpath/portal exec playwright test e2e/list-a-grades.spec.ts --workers=2`
The pre-existing scripts/r122-verification-wiring.test.mjs red named in the brief
was not executed or modified. No whole suite, Docker, stack or port-8080 service
was run by this job. Commit id is supplied by the final report.

## LESSONS

- The teacher menu helper previously selected only /teacher/* | include the
  separately mounted /grades/class-entry in its teacher workflow candidates |
  A3.teacherNavigation.test.ts:36-40 | real menu positive/negative draft tests |
  failing-first and removed-binding each fail three tests, restored passes eight.
- A route binding does not authorize every request the screen emits | trace the
  role-gated optional label read without widening authority | GradeEntry.tsx:46-50
  and assessments-read-route.decorator.ts:13-14 | in-lane navigation admission
  tests plus explicit screen-call review | browser/backend read repair deferred,
  not claimed as a tested fix.
