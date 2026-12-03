# PF G8.1: adjudication of HYPOTHESIS ledger entries (2026-12-02)

Base: dev 3807509eab, branch feature/pf-g8-1-ledger-hypothesis-20261202. Scope:
HYPOTHESIS entries in scripts/masterpiece/state.json. BINDING entries were not
touched.

## Count discrepancy

state.json holds 11 HYPOTHESIS entries, not 25. The count is from:

    ledger status {'CLOSED': 155, 'BINDING': 24, 'REFUTED': 16, 'HYPOTHESIS': 11} entries 206

The row G8.1 record (docs/evidence/preflight-v1-rows-20261130.json) and the task
cite 25 HYPOTHESIS entries. The 25 cannot be matched to this tree, so this table
covers the 11 entries present.

## Ledger state not edited

state.json was not hand-edited. The ledger still shows HYPOTHESIS for every
entry below. AGENTS.md forbids hand-editing canonical lifecycle state, and
status transitions belong to the control plane. The verdicts below are the
recorded outcome until that transition is applied.

## Verdicts

Columns: entry | verdict | test | result

| entry          | verdict             | test                                                                                                                                                                  | result                                |
| -------------- | ------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------- |
| attendance-10  | NEEDS-OWNER         | none (clause decides; question in Q1)                                                                                                                                 | n/a                                   |
| attendance-11  | REFUTED             | backend/src/audit/audit-log-failure-visibility.spec.ts, "keeps the failure visible as a warn line and never throws to the caller"                                     | Tests: 1 passed, 1 total              |
| enrollments-11 | NEEDS-OWNER         | none (no clause defines the shape; Q3)                                                                                                                                | n/a                                   |
| enrollments-12 | NEEDS-OWNER         | none (design choice; Q4)                                                                                                                                              | n/a                                   |
| grades-16      | REFUTED (narrow)    | backend/src/grades/grades-ownership.service.spec.ts, "never writes an import-decision audit with the subject id as resource id (ledger grades-16)"                    | Tests: 26 skipped, 1 passed, 27 total |
| onboarding-14  | NEEDS-OWNER         | none (no clause decides; Q6)                                                                                                                                          | n/a                                   |
| students-22    | NEEDS-OWNER         | none (silent drop confirmed by code; destination is the question, Q7)                                                                                                 | n/a                                   |
| users-4        | NEEDS-OWNER         | none (intent is the question, Q8)                                                                                                                                     | n/a                                   |
| users-5        | NEEDS-OWNER         | none (policy is the question, Q9)                                                                                                                                     | n/a                                   |
| users-17       | REFUTED (by design) | backend/src/users/users-notification-preferences-conflict.spec.ts, "users-17: a double-submitted first save loses the create race and is refused with 403, not a 500" | Tests: 2 passed, 2 total (file)       |
| users-18       | REFUTED             | backend/src/users/users-notification-preferences-conflict.spec.ts, "users-18: a foreign-tenant preference row yields a 403 refusal and no channel toggle is applied"  | Tests: 2 passed, 2 total (file)       |

## Refutation details

attendance-11. The entry says a failed persist becomes an error log line with no
retry. The code path is AuditService.log() -> logAwait(). logAwait() persists,
and for a non-READ, non-money, non-strict producer it calls
this.logger.warn(`Audit log failed: ...`) and returns. log()'s .catch never
fires. The failure is therefore visible at warn level, is not an error line, and
is not swallowed silently. INV-SEC-010 requires visibility or retry only for
authentication, authorization, money or other security-relevant producers, and
attendance is not one. The test asserts the warn line, asserts no error line,
and asserts log() does not throw.

grades-16. The entry says import decisions are audited with the subject id as
resource id. The call at backend/src/grades/grades-ownership.service.ts:116
passes subjectId as the resourceId argument. The helper
assertHodSubjectAuthorityAudited
(backend/src/grades/hod-department-guard.ts:270) takes the audit collaborator as
`_audit` and never uses it, so no audit row with that resource id is written
from this path. The test asserts audit.record is never called with resourceId
subj-sci. This This refutes the stated claim only. It does not show the path is
audited: see Q5.

users-17. The double-submit reaches the create branch of upsert()
(backend/src/users/users-notification-preferences.service.ts). A concurrent
first save loses the create race, the create raises P2002, and that maps to
ForbiddenException 'Notification preferences are out of scope'. The service
comment on the tenant-scoped branch says "A foreign-tenant row is intentionally
invisible; attempting a create then yields a conflict without exposing it." The
403 is the documented design, so the refutation rests on that comment and on the
test asserting it.

users-18. The stale-tenant write also reaches the create branch. A
foreign-tenant row is not updated, the create raises P2002, and the result is a
403 refusal, not a 500. The test asserts update, updateMany and $executeRaw are
never called, so no channel toggle or consent merge is applied. The entry's
reachability caveat (a stale JWT tenant) is not established here and is not
needed for the refutation.

## Open questions for the owner

Q1 (attendance-10). Should a school-wide attendance total or trend with zero
entries return null instead of 0? Locations:
backend/src/attendance/attendance-stats.service.ts:45 and
backend/src/attendance/attendance-trends.service.ts:104. INV-TENANCY-020
normative text says "no data is not 0% attendance" and requires null for a
covered grade and for the advanced overview. Its enumerated Falsified-by list
does not name the school total or the trend.

Q3 (enrollments-11). What per-item response contract should bulk enroll return?
Locations: backend/src/enrollments/enrollments-bulk.service.ts:184-190 returns
bare ids for enrolled, including pre-existing rows, and bare student ids for
failed with no reason. No clause in docs/architecture/specs/ defines this
response shape.

Q4 (enrollments-12). Should a transfer that loses the Serializable race return
the winner's result rather than 409? Locations:
backend/src/enrollments/enrollment-serializable-transaction.ts:26-29 maps P2034
to ConflictException. No clause defines a retry-to-winner contract.

Q5 (grades-16, follow-up). Should HOD import decisions write an audit row? The
helper at backend/src/grades/hod-department-guard.ts:270-272 discards its audit
argument. This is a separate possible gap from the one the ledger entry names.
It is not recorded as a ledger finding here.

Q6 (onboarding-14). Must invitation create, resend and cancel write an audit
row? INV-SEC-010 does not name them, and a search of the spec for invitation
plus audit found no clause requiring it.

Q7 (students-22). Where should p_email and p_phone be persisted, or should a
non-empty value be refused with 400?
backend/src/students/students-create-with-profile.service.ts:62-63 maps them
into the DTO. The students create path does not read dto.email or dto.phone
(grep for dto.email / dto.phone in backend/src/students returned no lines), and
the students model has guardian_email and guardian_phone only, no email or phone
column. The silent drop is confirmed. The intended destination is not.

Q8 (users-4). Is ORG_ADMIN meant to read /users/profiles-with-roles/page? The
controller at backend/src/users/users-profile-pages.controller.ts:30 admits
ADMIN, PRINCIPAL and OWNER only. USER_ADMIN_ROLES in
backend/src/users/users-admin.roles.ts includes ORG_ADMIN. No spec or doc states
intent.

Q9 (users-5). Should admin roles see phone and consents in the tenant profile
sweep? backend/src/users/users-profile-roles-complete.helper.ts
(PROFILE_APPLIED_SELECT) returns them. No clause governs it.

## Commands and result lines (this session)

Baseline before edits:

    cd backend && npx jest --runInBand --testPathPatterns 'src/audit/audit.service.spec.ts|users-notification-preferences.service.spec.ts|grades-ownership.service.spec.ts'
    Tests:       64 passed, 64 total

Per-entry tests:

    npx jest --runInBand --testPathPatterns 'src/audit/audit-log-failure-visibility.spec.ts'
    Tests:       1 passed, 1 total

    npx jest --runInBand --testPathPatterns 'src/users/users-notification-preferences-conflict.spec.ts'
    Tests:       2 passed, 2 total

    npx jest --runInBand --testPathPatterns 'src/grades/grades-ownership.service.spec.ts' -t 'ledger grades-16'
    Tests:       26 skipped, 1 passed, 27 total

Lint and format on changed files (backend eslint config; prettier from root):

    npx eslint --max-warnings=0 <three changed spec files>   exit 0, no output
    npx prettier --check <three changed spec files>
    All matched files use Prettier code style!

Ledger and lifecycle, unchanged state:

    python3 -B scripts/masterpiece/ledger_integrity.py --state scripts/masterpiece/state.json --root . | tail -1
    PASS: ledger integrity derivation holds (INV-VERIFY-066..075 ledger rules)
    node scripts/check-masterpiece-lifecycle.mjs | tail -1
    PASS: masterpiece lifecycle contract brightpath-masterpiece-lifecycle-v2 sha256=88a1ea72f1726b305cba07ff84e76aa312b987ab938259973d55a384ef62f5f9

Root checks:

    node scripts/check-backend-jest-mount-scope.mjs | tail -1
    PASS: 6635 backend jest specs read only inside backend/ (INV-VERIFY-097)
    node scripts/check-portal-orphan-tests.mjs apps/portal/src | tail -3
    PASS: 6711 backend suites — 0 orphans
    node --test scripts/r122-verification-wiring.test.mjs 2>&1 | grep -E "^ℹ (pass|fail)"
    ℹ pass 48
    ℹ fail 0

## Not proven

No entry was CONFIRMED, so there is no regression test, fix, or revert proof in
this change. The ledger status of all 11 entries is unchanged in state.json; the
transition needs the control plane. The 25-entry count in the row and task could
not be reconciled with the tree. The backend type check (tsconfig.build.json)
and gitleaks results are recorded in the report, not here. The canonical backend
receipt was not run; the Jest runs are focused only. The grades-16 refutation is
narrow: it shows no audit row carries the subject id. It does not show the path
is audited (Q5).
