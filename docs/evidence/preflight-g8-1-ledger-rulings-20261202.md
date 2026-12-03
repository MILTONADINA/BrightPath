# PF G8.1: ledger rulings carried out (2026-12-02)

Base: feature/pf-g8-1-ledger-hypothesis-20261202 (prior adjudication commits ddd78aca69 and earlier).
Scope: CTO rulings R1 to R9 on the eleven HYPOTHESIS entries and the grades-16 follow-up.
Each entry is one commit. Each verdict quotes a result line from a command run in this session.
state.json was not hand-edited; ledger status transitions are listed at the end for the CTO.

## Entry table

Columns: entry | ruling | verdict | test (file) | result line | revert proof

| entry | ruling | verdict | test | result line | revert proof |
| --- | --- | --- | --- | --- | --- |
| attendance-10 | R1 | CONFIRMED, fixed | backend/src/attendance/attendance-school-wide-null-rate.INV-TENANCY-020.spec.ts; apps/portal/src/tests/pages/attendance/school-attendance-no-data.INV-TENANCY-020.test.tsx | see R1 | see R1 |

## R1 attendance-10 (INV-TENANCY-020: no data is not 0%)

Finding. The school-wide total (GET /attendance/stats/school, attendance-stats.service.ts getSchoolStats) and each day of the trend (GET /attendance/trends, attendance-trends.service.ts) returned attendanceRate 0 for a window with no marked entries. INV-TENANCY-020's normative sentence says "no data is not 0% attendance"; its Falsified-by list did not name these two paths. The ruling is applied: both answer null.

Test first. The new spec was run before the fix:

    cd backend && NODE_OPTIONS=--max-old-space-size=8192 npx jest --runInBand --testPathPatterns 'attendance-school-wide-null-rate'
    Tests:       4 failed, 1 passed, 5 total

The one passing case is the control: marked entries still give 75 and 50.

Fix. getSchoolStats returns attendanceRate null when denominator is 0. getTrends returns attendanceRate null for a day with no marked entries (the trend type is number | null). One existing assertion ("should return 0 attendance rate for days with no records", attendance.service.spec.ts) encoded the old value. Its expected value is now null and it is renamed to cite the clause. No assertion was removed.

Consumers (grep of apps/portal/src and packages): the school total hook and the trend client were widened to number | null, and each consumer renders "No data" for null:

- apps/portal/src/pages/attendance/AttendanceStatsDashboard.tsx (was a crash on null: TypeError: Cannot read properties of null (reading 'toFixed'))
- apps/portal/src/pages/Attendance.tsx (was a 0% fallback)
- apps/portal/src/pages/analytics/AttendanceReports.tsx (rate card and weekly average; the average is hidden when no day has marks)
- apps/portal/src/hooks/useAttendanceStats.ts (new SchoolAttendanceStats type; the shared AttendanceStats keeps number because class and student stats are unchanged)
- apps/portal/src/hooks/queries/useAttendance.ts (duplicate school query, typed to match)
- apps/portal/src/lib/api/attendance.ts (AttendanceTrendPoint)
- apps/portal/src/hooks/usePrincipalDashboard.ts already handled null and needed no change.

Portal red (before fix):

    cd apps/portal && npx vitest run src/tests/pages/attendance/school-attendance-no-data.INV-TENANCY-020.test.tsx
    TypeError: Cannot read properties of null (reading 'toFixed')
    Test Files  1 failed (1)

Portal green (after fix, 10 files, including the attendance pages, hooks and API tests):

    Test Files  10 passed (10)
    Tests  78 passed (78)

Backend green (18 suites, including the new spec, attendance.service.spec, the school-wide role gates, the analytics school-wide and grade-level specs):

    Test Suites: 18 passed, 18 total
    Tests:       218 passed, 218 total

Mutation (revert both service files to HEAD; expected failure):

    git show HEAD:backend/src/attendance/attendance-stats.service.ts > ... ; git show HEAD:backend/src/attendance/attendance-trends.service.ts > ...
    Tests:       4 failed, 1 passed, 5 total

Both files were restored from a saved copy after the run.

Clause. INV-TENANCY-020 Falsified-by now names the school total and the trend (PLATFORM_INVARIANTS_SPEC.md), and Enforced-by names the two new specs.

Contract changes for the CTO to regenerate (not regenerated here):

- GET /attendance/stats/school response: attendanceRate is number | null (backend response built in attendance-stats.service.ts getSchoolStats).
- GET /attendance/trends response item: attendanceRate is number | null (attendance-trends.service.ts getTrends).
- Controllers and DTOs not changed: attendance-stats.controller.ts and attendance-trends.service.ts have no DTO class for the response; backend/openapi.json and the generated clients (packages/shared/src/api/generated, packages/dart-sdk) need regeneration.

Static checks:

    cd backend && npx tsc -p tsconfig.build.json --noEmit   -> tsc exit=0
    npx eslint --max-warnings=0 <changed backend files>      -> eslint_exit=0
    npx prettier --check <new backend spec>                  -> All matched files use Prettier code style!

Five portal files (hooks/useAttendanceStats.ts, lib/api/attendance.ts, pages/Attendance.tsx, pages/analytics/AttendanceReports.tsx, pages/attendance/AttendanceStatsDashboard.tsx) were already non-prettier at HEAD (the check against HEAD showed diff lines for each). They were not reformatted.

Portal typecheck ratchet (scripts/portal-typecheck-ratchet.sh, full run after the R1 portal edits; baseline 0):

    portal typecheck: 0 errors (baseline 0, syntax-class 0)
    PASS

Revert-proof for the portal edit: the dashboard test fails at HEAD with the TypeError above.

## R5 grades-16 follow-up (new finding): HOD grade-import denials are not logged

Finding. backend/src/grades/hod-department-guard.ts assertHodSubjectAuthorityAudited took its audit collaborator as `_audit` and never used it. A denied HOD grade import (grades-ownership.service.ts assertCanImport) wrote no audit row. CLAUDE.md rule 8 says authorization denials are logged without protected identifiers or payloads.

Scope decision. Mutate-path denials (assertCanMutate, assertCanMutateGradeBatch) use the same guard. Four existing tests assert that those denials write no audit row, and one asserts that an audit-writer failure does not change the denial. The ruling covers grade import only. The shared guard was therefore reverted to HEAD (git show HEAD:backend/src/grades/hod-department-guard.ts), and an import-only wrapper was added. Auditing inside the shared guard gave "Tests:       4 failed, 72 passed, 76 total" on the grades specs, from those four tests.

Test first (before the fix):

    cd backend && NODE_OPTIONS=--max-old-space-size=8192 npx jest --runInBand --testPathPatterns 'src/grades/grades-ownership.service.spec.ts' -t 'R5'
    Expected number of calls: 1
    Received number of calls: 0
    Tests:       1 failed, 27 skipped, 28 total

Fix. backend/src/grades/grades-ownership-hod.helper.ts assertHodGradeImportSubject writes one row {tenantId, userId, action 'grades.import.denied', resourceType 'grades'} on a ForbiddenException and rethrows the original 403. A failed audit write is logged at warn with constant text and the 403 is kept. Both import call sites in grades-ownership.service.ts (assertCanImport) use it. The row carries no subject id, section id, resource id or payload.

Green:

    cd backend && NODE_OPTIONS=--max-old-space-size=8192 npx jest --runInBand --testPathPatterns 'src/grades/(grades-ownership|grades-bulk-ownership|hod-department|grades-ownership-hod)'
    Test Suites: 4 passed, 4 total
    Tests:       76 passed, 76 total

Mutation (restore HEAD grades-ownership.service.ts, so the import calls stop using the wrapper; the restored file was then put back from a saved copy):

    git show HEAD:backend/src/grades/grades-ownership.service.ts > backend/src/grades/grades-ownership.service.ts   (run with -t 'R5')
    Expected number of calls: 1
    Received number of calls: 0
    Tests:       1 failed, 27 skipped, 28 total

Lint: `npx eslint --max-warnings=0` on the three changed grades files exits 0. grades-ownership.service.ts is 199 lines after the change (cap 200; `wc -l`).

Ledger entry for the CTO to apply. state.json is controlled by scripts/masterpiece/control_plane.py, and AGENTS.md forbids hand-editing lifecycle state, so the entry is recorded here. The next free numeric grades id is grades-22 (grades-17 to grades-21 and grades-F1/F2 exist). Regression-test body hash is of the committed spec:

    python3 -c "import hashlib;print(hashlib.sha256(open('backend/src/grades/grades-ownership.service.spec.ts','rb').read()).hexdigest())"
    9a73523b08f0ec76bf109fae168ccf97df33d15c249d295e48afd75d5a99d70a

    {"id": "grades-22", "module": "grades", "category": "general", "severity": "low", "status": "CLOSED", "artifact": "Follow-up of grades-16 at 5901ec827: backend/src/grades/hod-department-guard.ts assertHodSubjectAuthorityAudited discarded its audit argument, so a denied HOD grade import wrote no audit row (CLAUDE.md rule 8). Fixed by backend/src/grades/grades-ownership-hod.helper.ts assertHodGradeImportSubject, called from grades-ownership.service.ts assertCanImport.", "regression_test": {"path": "backend/src/grades/grades-ownership.service.spec.ts", "body_sha256": "9a73523b08f0ec76bf109fae168ccf97df33d15c249d295e48afd75d5a99d70a", "revert_proof": "HEAD grades-ownership.service.ts: Expected number of calls: 1 / Received number of calls: 0 (Tests: 1 failed, 27 skipped, 28 total)"}, "owner_decision_id": null}

Open for the CTO (not changed here): (a) the mutate-path denials (assertCanMutate, assertCanMutateGradeBatch) are still unaudited, and the existing tests assert that; (b) grades-ownership-hod.helper.ts assertHodAuthorityAudited (assessment path) records allowed decisions but not denials; (c) whether allowed grade-import decisions must also be logged (the ruling says denials always).

## R3 enrollments-11 (bulk enrol response): SPEC GAP, code unchanged

Verdict. The bulk enrolment response has no defined per-item contract in the spec, and the route is not in the first-school catalogue, so no shape was invented.

Evidence (commands and result lines from this session):

    grep -c "enrollments/bulk" backend/src/release-catalogue/release-catalogue.entries.ts
    0
    grep -c -i "per-item" docs/architecture/specs/API_DESIGN_SPEC.md
    1
    (that one line, API_DESIGN_SPEC.md:43, is idempotency effect cardinality: "a bounded per-item/effect-graph cardinality", not a response shape)
    grep -n "enrolled: created.map\|failed: uniqueStudentIds" backend/src/enrollments/enrollments-bulk.service.ts
    120:        enrolled: created.map((e) => ({ id: e.id })),
    121:        failed: uniqueStudentIds.filter((id) => !createdStudentIds.has(id)),

Current shape: enrolled is bare ids, failed is bare student ids with no reason. The route is POST /enrollments/bulk (enrollments-bulk.controller.ts:39).

NEW-CLAUSE (proposed text for the CTO; not added to PLATFORM_INVARIANTS_SPEC.md): "A bulk enrolment response MUST answer one result per requested student: { student_id, outcome: enrolled | already_present | failed, reason_code (typed, present only for failed) }. An already-enrolled membership MUST be reported as already_present, never as enrolled. The result set is complete (every requested student appears once)." Falsified by: a bare-id enrolled list that includes a pre-existing membership; a failed student with no reason code.

## R4 enrollments-12 (transfer after a lost Serializable race): REFUTED with test

Verdict. A lost race answers 409 by design (runEnrollmentSerializableTransaction maps exhausted P2034 to ConflictException). A same-request retry is safe. The route has no declared intent id or idempotency key (transfer-enrollment DTO has none; the route is not in the release catalogue). Replay safety is the state-based R86 path in enrollments-mutations-transfer.helper.ts (a retry finds the target row and the source already transferred to that section). This is noted as an open question below.

Test: backend/src/enrollments/enrollment-transfer-retry.ledger-enrollments-12.spec.ts (real compare-and-set and retry runner; tenant, capacity, audit and timezone helpers mocked).

    cd backend && npx jest --runInBand --testPathPatterns 'src/enrollments/enrollment-transfer-retry.ledger-enrollments-12'
    Tests:       3 passed, 3 total

Mutation (the runner maps exhausted P2034 to a plain Error instead of ConflictException; restored afterwards, git diff clean):

    Tests:       1 failed, 2 passed, 3 total

## R6 onboarding-14: NOT DONE (CONFIRMED against the catalogue, fix not written)

Catalogue: release-catalogue.entries.ts identity.invitation.issue (create, POST /identity/invitations) and identity.invitation.revoke (cancel, POST /identity/invitations/:id/revoke) both state audit_policy 'denial-audited-no-payload'. The catalogue has no entry for resend.

Code: identity-invitation-issue.helper.ts writes a success audit row (audit_logs.create at line 236). identity-invitation-revoke.helper.ts writes a success audit row (line 120). Denial branches are not audited:

    identity-invitation-issue.helper.ts:98:    throw new ForbiddenException('This action is not permitted.');
    identity-invitation-issue.helper.ts:118:    throw new ForbiddenException('This action is not permitted.');
    identity-invitation-issue.helper.ts:121:    throw new ForbiddenException('This action is not permitted.');

The onboarding resend and cancel routes (onboarding/invitations.controller.ts:81 and :94) are not catalogued; the ledger's onboarding-14 artifact cites onboarding/invitations-management.service.ts, which writes no audit row (grep count 0 per the ledger).

Left open: the denial audit row for identity issue and revoke needs a failing test first, and the service-level denials need an audit collaborator (IdentityInvitationsService has none today) and a config-gated test harness (requireIdentityCeremonyConfig). Not written in this session. Verdict pending CTO decision on whether onboarding resend and cancel are in scope.

## R7 students-22 (learner email and phone): FIXED

Commit e862e6684f. The fields are removed from CreateStudentWithProfileDto, so the global whitelist and forbidNonWhitelisted pipe refuses them with 400. Clients stop sending them: apps/portal/src/lib/csvParser/importStudents.ts, apps/portal/src/lib/api/student-import.ts, apps/portal/src/lib/api/data-ops.ts (CreateStudentParams). Staff creation is unchanged (importStaff.ts, createStaffMemberAtomic).

Red (before fix), backend:

    cd backend && npx jest --runInBand --testPathPatterns 'src/students/dto/create-student-with-profile.dto.spec.ts'
    Tests:       4 failed, 3 passed, 7 total

Green, backend students specs:

    Test Suites: 4 passed, 4 total
    Tests:       17 passed, 17 total

Mutation (HEAD DTO restored, students-22 tests selected with -t 'students-22'):

    Tests:       3 failed, 4 skipped, 7 total

Portal:

    Test Files  2 passed (2)   Tests  38 passed (38)     (student-import.test.ts, data-ops.test.ts)
    Test Files  5 passed (5)   Tests  177 passed (177)   (useImport, csvParser, csvParser-extended, csvParser-bulk, students-api)

Lint: eslint --max-warnings=0 on the five changed backend students files: eslint_exit=0.

Contract changes for the CTO to regenerate (not regenerated here): CreateStudentWithProfileDto (backend/src/students/dto/create-student-with-profile.dto.ts) loses p_email and p_phone; backend/openapi.json and backend/openapi.released.json; packages/dart-sdk/lib/src/model/create_student_with_profile_dto.dart (generated, with its .g.dart and serializers.dart entries); packages/shared generated operations if they carry the body type.

Gap, not fixed: the CSV students importer (importStudents.ts) no longer sends a student email or phone column, so those CSV values are dropped in the client without a row error. The ruling asked for client removal; a product decision on a row-level refusal for non-empty values is still open.

## R8 users-4 (ORG_ADMIN on profiles-with-roles/page): REFUTED, negative test added

Commit a794d5b5bf. Test: backend/src/users/users-profile-pages.controller.ledger-users-4.spec.ts.

    cd backend && npx jest --runInBand --testPathPatterns 'src/users/users-profile-pages.controller.ledger-users-4'
    Tests:       2 passed, 2 total

## R9 users-5 (tenant profile sweep, minimise fields): NOT DONE

Not started beyond reading the code. PROFILE_APPLIED_SELECT (backend/src/common/applied-schema-selects) is shared by five reads in backend/src/users/users-profile.service.ts and by the sweep helper users-profile-roles-complete.helper.ts. Removing phone and consents from the shared select changes every read. The consumers (portal screens and exports) were not audited, so the minimisation and the response-key tests are not written.

## R5 follow-up ledger entry

See the R5 section above: the complete entry for the CTO to apply (proposed id grades-22).

## Open questions for the CTO

1. R4: transfer has no declared intent or idempotency key; replay safety is state-based (R86). Does the catalogue need a transfer row with an intent contract?
2. R5: mutate-path denials (assertCanMutate, assertCanMutateGradeBatch) remain unaudited, and four existing tests assert it. Rule them.
3. R5: assertHodAuthorityAudited (assessment path) records allowed decisions but not denials.
4. R3: NEW-CLAUSE text above needs a decision and a clause id before any code.
5. R7: the CSV student importer drops email and phone without a row error. Choose refuse-with-row-error or accept the drop.
6. R6 and R9: not done; see sections above.

## Ledger status

state.json was not edited. Transitions for the CTO to apply through the control plane: attendance-10 CLOSED (fix 19a18b2dea); students-22 CLOSED (fix e862e6684f); users-4 REFUTED; enrollments-12 REFUTED; grades-22 new entry (R5, fix 62b3bad630); enrollments-11 remains HYPOTHESIS pending the NEW-CLAUSE; onboarding-14 remains HYPOTHESIS; users-5 remains HYPOTHESIS.

## Final root gates (this session, after R1 to R8 commits)

    cd backend && npx tsc -p tsconfig.build.json --noEmit    (log line) TSC_EXIT=0
    node scripts/check-backend-jest-mount-scope.mjs | tail -1
    PASS: 6638 backend jest specs read only inside backend/ (INV-VERIFY-097)
    node scripts/check-portal-orphan-tests.mjs apps/portal/src | tail -3
    PASS: 6714 backend suites — 0 orphans
    node --test scripts/r122-verification-wiring.test.mjs 2>&1 | grep -E "^ℹ (pass|fail)"
    ℹ pass 48
    ℹ fail 0
    gitleaks git --redact --log-opts "origin/dev..HEAD" 2>&1 | grep "leaks found"
    8:32PM INF no leaks found
