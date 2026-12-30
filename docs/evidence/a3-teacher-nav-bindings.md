# A3 teacher navigation — baseline inspection before implementation

Base: 6743a871c1. Scope: presentation bindings only, not backend authority.

## What happens on the base

The teacher grant set is ROLE_CAPABILITIES.teacher in
backend/src/auth/role-grants/first-school-role.catalogue.ts:225-233:
BP-ATTENDANCE-SESSION-001, BP-ATTENDANCE-CAPTURE-001,
BP-ATTENDANCE-COMMIT-001, BP-ATTENDANCE-CORRECT-001,
BP-ATTENDANCE-PROJECTION-001, BP-GRADE-DRAFT-001, BP-GRADE-SUBMIT-001.
A principal here means an authenticated identity, not necessarily the legacy
`principal` role label. With only these grants and no legacy roles, no teacher
sidebar entry renders. The teacher branch in nav-academic.ts:33 requires
/teacher/home; it has no binding. Even with every candidate offered, the
projection filter removes all nine teacher entries because none is bound.
useCapabilities.ts:66 does not admit /teacher/attendance as universal;
:67 has no legacy routes for a grant-only identity; :68 falls through to
routeAdmittedByGrant, which refuses the unbound route. grantHomeRoute is null
for the exact teacher grant set on the base.

The attendance journeys did not exercise sidebar discovery or grant-only
routing: e2e/list-a-attendance.spec.ts:82,124,157 directly page.goto the
/teacher/attendance/configured screen. The legacy teacher route list includes
/teacher/attendance (roles-academic.ts:114); capabilityRouteOwnsPath owns its
children, so useCapabilities.ts:67 admits the configured child for a legacy
teacher. This explains how that path can pass without a registry binding; it
is not a fresh browser execution in this job or proof of grant-only access.

## Screen-to-handler trace and deliberately unbound routes

The scope inventory is a list to inspect, not proof of actual screen calls.
Only /teacher/attendance/configured calls the declared first-school handlers:
ConfiguredSessionMark -> useConfiguredMarking -> openConfiguredSession ->
POST /attendance/configured-sessions. Its primary action is
@SchoolCapability('BP-ATTENDANCE-SESSION-001') in
backend/src/attendance/attendance-configured-session.controller.ts:57.
Commit, correction and roster reads remain separately authorized at the backend;
one entry binding does not claim to grant every action on the screen.

Leave these scope-listed screens unbound:

- /teacher/attendance: TeacherAttendance uses useTeacherTimetable and
  useAttendance -> GET /attendance/records (attendance.controller.ts:57-58,
  @Roles), then navigates to /attendance/mark/:classId, not configured sessions.
  Binding SESSION, COMMIT or PROJECTION would falsely name a handler it never calls.
- /teacher/assessments: TeacherAssessments -> useAssessmentsForManager /
  useCreateAssessment -> lib/api/exams/reports.ts:176,203 -> /assessments,
  not /academic/assessments or /academic-publication/grades/drafts.
- /teacher/grade-entry: GradeEntry -> teacherPortalService and timetable,
  legacy teacher term assessments/status reads, not versioned grade drafts.
- /teacher/grade-entry/:assessmentId: GradeEntryDetail reads /assessments/:id
  and the legacy teacher grade roster; saveGrades posts
  /teacher/assessments/:assessmentId/grades, not the first-school draft handler.
- /teacher/home and /teacher/dashboard: TeacherHome aggregates timetable,
  classes, legacy assessments and statistics. It does not call GET
  /reports/:projection, so REPORT-VIEW is not a truthful binding.

Other nine-entry teacher menu routes /teacher/my-classes, /teacher/materials,
/teacher/timetable, /teacher/messages and /teacher/analytics are not named as
first-school screens in the scope inventory and stay unbound.

## Intended bounded fix and landing contract

Append only the configured-session binding, preserving all earlier object
order. Offer a separate explicit operation-bound configured-attendance item
outside the legacy /teacher/home gate, with its operation taken from the
registry rather than a duplicated literal. This is necessary because that
home screen cannot truthfully be bound to a teacher operation.

Tests consume the backend's closed role catalogue directly. School
administrator and principal-with-school-administrator-grants land at
/admin/role-grants; finance officer with finance_preparer grants lands at
/finance/collection/fee-drafts. There is no first-school `principal` or
`finance_officer` role in that catalogue; these are actor descriptions, not
new grant sets. A teacher must land at /teacher/attendance/configured.

## Remaining scope and verification

Legacy teacher screen conversion to the first-school API is not authorized in
this lane. No fabricated binding is added to make those screens appear.
No generated contract changes are expected: no endpoint, DTO or inventory
input is changed. The integration orchestrator owns regeneration if a derived
receipt binds these source inputs.

Browser verification is intentionally unrun (job prohibits browsers/8080):
pnpm --filter @brightpath/portal exec playwright test e2e/list-a-attendance.spec.ts --workers=2

Existing UX_SPEC UX-NAV-AC-001 and BP-UX-WORKFLOW-SURFACE-001 govern the change;
no new invariant or floor is proposed.

## Execution receipts

Dependency sync: `CI=true timeout 300 pnpm install --frozen-lockfile --prefer-offline`
ended `Done in 33s`.

All Vitest commands below used the package's test script, one file per run,
with `--maxWorkers=3`. The explicit `run test` is necessary: this installed
pnpm intercepts `--maxWorkers` when using the `test` shorthand.

Command prefix: `pnpm --filter @brightpath/portal run test`.

- A3.teacherNavigation.test.ts (path prefix
  src/components/navigation/capability-projection/): failing-first base run
  had `Tests  2 failed | 4 passed (6)` and ended `A3 base test exit=1`.
- Removing the new registry pair, leaving the new menu entry in place:
  `Tests  3 failed | 3 passed (6)`; last line
  `A3 removed-binding mutation exit=1`.
- Restoring the pair: `Tests  6 passed (6)`; last line
  `A3 restored-binding test exit=0`.
- Inverting the new sidebar candidate condition:
  `Tests  2 failed | 4 passed (6)`; last line
  `A3 inverted-sidebar mutation exit=1`.
- Restoring the condition, final A3 run: `Tests  6 passed (6)`;
  last line `A3 final restored test exit=0`.
- BP-UX-WORKFLOW-SURFACE-001.grantRouting.test.ts: `Tests  30 passed (30)`;
  last line `A3 grant-routing regression exit=0`.
- FR-010.prototypeModulesAbsent.test.ts: exact binding snapshot initially
  rejected the appended pair (`Tests  1 failed | 6 passed (7)`). After adding
  only the reviewed pair and handler citation, `Tests  7 passed (7)`;
  last line `A3 absent-modules restored exit=0`. No assertion was removed.
- BP-RELEASE-AC-001.FR-005.feature-24-navigation.test.ts:
  `Tests  3 passed (3)`; last line `A3 navigation regression exit=0`.
- src/tests/release/release-navigation.G5.5.test.ts: `Tests  5 passed (5)`;
  last line `A3 release-navigation regression exit=0`.

`pnpm exec eslint` from apps/portal, with all five changed TypeScript files
named explicitly and `--no-warn-ignored --max-warnings=0`:
last line `A3 final changed-file eslint exit=0`.

The memory prerequisite returned
`OK level=1 swap_rate=0p/s available=70.5GB swap_used=0.0GB`.
The single allowed typecheck run was
`nice -n 10 pnpm --filter @brightpath/portal run typecheck`:
`portal typecheck: 0 errors (baseline 0, syntax-class 0)`, `PASS`;
wrapper last line `A3 portal typecheck exit=0`.

Additional read-only checks:

- `node scripts/check-backend-jest-mount-scope.mjs`:
  `PASS: 7012 backend jest specs read only inside backend/ (INV-VERIFY-097)`;
  wrapper last line `A3 mount-scope check exit=0`.
- `node --test scripts/script-tests-registered.test.mjs`:
  `ℹ pass 15`; wrapper last line `A3 test-registration check exit=0`.
- `nice -n 10 node scripts/check-tenancy-invariants.mjs --selftest`:
  `selftest OK: 38 probe and ratchet cases hold`.
- `nice -n 10 node scripts/check-tenancy-invariants.mjs` ended:
  `tenancy invariants: 483 findings (TENANCY-001=477, TENANCY-002=6); 161 current / 161 recorded identities; 12 sanctioned IDENTITY_LIFECYCLE decisions; 310 triaged BASELINE; 9265 tenant-scoped calls scanned`.
- `node scripts/security-inventories.mjs --check`:
  `security inventories: current`.

## Report disposition

verdict: DONE for truthful in-lane bindings; this does not convert legacy screens.
bound: /teacher/attendance/configured -> BP-ATTENDANCE-SESSION-001;
handler and all left_unbound reasons are enumerated above.
regen_needed: none identified; security inventories report current.
follow_ups: any conversion of the six scope-listed legacy screens must change
their actual API calls before adding a first-school binding; that is outside
this job's implementation lane. Browser verification remains unrun with the
exact command above. No Docker, database, production or whole-suite check ran.
commits: one commit on the assigned branch; its id is supplied in the final report.

## LESSONS

- Inventory requirements are not screen-call proof | bound only configured
  attendance, left legacy screens closed | scope inventory screen rows versus
  teacher.routes.tsx:48-63 and the concrete API helpers | A3 positive/negative
  actual-menu and deep-link tests | removed binding fails, restored passes.
- Home-gated candidate generation hid a valid grant-only workflow | independent
  explicit operation-bound candidate | nav-academic.ts:33 legacy home gate on
  the base | A3 actual-menu test without teacher/home | inverted condition
  fails two tests, restored passes all six.
- Reviewed-binding snapshot became stale | append the one cited pair, no
  assertion deletion | FR-010.prototypeModulesAbsent.test.ts:58 exact registry
  contract | existing exact snapshot | one failure before, seven passes after.
- pnpm shorthand consumed a runner flag | use `pnpm ... run test ...` |
  job command recipe's shorthand, not Vitest | verify the command output
  invokes vitest with `--maxWorkers=3` | initial exact error
  `ERROR  Unknown option: 'maxWorkers'`; explicit-run invocations execute the tests.
