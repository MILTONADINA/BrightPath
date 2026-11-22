# FIRST_SCHOOL_PORTAL_V1 — list A journey matrix

> Evidence inventory only. It approves nothing, settles no register cell and is
> not release evidence. A journey listed here proves nothing until it has run
> green on local staging and its run is retained.

Purpose: for every list A operation, name the existing Playwright journey that
already exercises it **end to end through the portal** (real UI action, real BFF
and backend, result visible to the user), or `NONE`.

## Sources

- The 54 list A operations, in order: `backend/src/auth/role-grants/first-school-role.catalogue.ts:25-87`
  (`LIST_A_OPERATION_IDS`), which is the 46 rows of
  [SUBSET_REVIEW_V2](FIRST_SCHOOL_PORTAL_V1_SUBSET_REVIEW_V2.md) section 4 (lines 72-94) plus the
  eight rows of section 3.22 (line 61). The conditional BP-GRADE-MODERATE-001 and
  BP-GRADE-APPEAL-001 are not list A and are not counted.
- Role holder: `ROLE_CAPABILITIES` in the same file — platform operator `:159`, school
  administrator `:169`, teacher `:195`, finance preparer `:204`, finance approver `:215`;
  rows no role holds `:230` (own-account ceremonies and system effects).
- Existing portal journeys: `apps/portal/e2e/*.spec.ts` (default Playwright project). The
  per-role suite `apps/portal/e2e/roles/` calls the API with tokens, not the portal UI, so it
  is not portal end-to-end proof for this matrix.

## Status vocabulary

- `COVERED` — an existing spec drives the operation through the portal against the real
  backend and asserts the user-visible outcome.
- `PARTIAL` — an existing spec touches the operation through the portal but does not prove
  it (part of the scope only, or no assertion on the operation's own result). Counted as
  NONE.
- `NONE` — no existing portal journey. Specs that answer the BFF with `page.route`
  (auth-password-signin, auth-recovery, auth-mfa-totp, bff-credential-canary) or only render
  a page do not count.
- `BLOCKED` — the operation answers `404 RELEASE.OPERATION.DISABLED` (or `503
  RELEASE_AUTHORITY_UNAVAILABLE`) until the ADR-007 signed profile / admission set admits
  it. No journey is written around the gate.

Shared gate citations:

- G-ID: identity rows — `backend/src/identity/identity-requirement-gate.ts:177-178` (the
  signed-profile admitted set is empty) and `:196-202` (refusal before any domain read).
- G-FIN: finance rows — the finance admission set comes only from a signed staging manifest
  (`backend/src/release-authority/finance-release-allowlist.ts:1-19`); without one the loader
  returns the empty set (`backend/src/release-authority/staging-boot-policy.loader.ts:93-95`)
  and the guards refuse (`backend/src/finance-collection/applicability/finance-collection-applicability.guard.ts:65`,
  `backend/src/finance-adjustments/finance-adjustments-admission.guard.ts:111-116`). Every
  finance list A row also still carries a `PENDING` AC-005 cell
  (`backend/src/finance-collection/finance-collection-activation.register.ts:38-57`).
- G-LOC: `backend/src/locale-policy/locale-policy-operations.catalogue.ts:11-14` ("the
  ADR-007 envelope is not signed, so NO operation is admitted"), rows `admitted: false`.

## Matrix

| # | Operation (catalogue line) | Role holder | Existing portal e2e proof | Status | Basis |
| --- | --- | --- | --- | --- | --- |
| 1 | BP-TENANT-PROVISION-001 (:26) | platform operator | NONE | NONE | no platform-operator principal in `apps/portal/e2e/auth-principals.ts:1-7` |
| 2 | BP-TENANT-RESTRICT-001 (:27) | platform operator | NONE | NONE | as row 1 |
| 3 | BP-SAAS-ACTIVATE-001 (:28) | platform operator | NONE | NONE | as row 1 |
| 4 | BP-PRINCIPAL-BIND-001 (:29) | none (ceremony) | NONE | BLOCKED | G-ID; `backend/src/identity/identity-account.controller.ts:59-65` ("always refused") |
| 5 | BP-IDENTITY-PASSWORD-001 (:30) | none (ceremony) | `apps/portal/e2e/auth.fixture.ts:44` loginViaUI (real form, real BFF), asserted by `apps/portal/e2e/auth.spec.ts:132` "an authenticated session can reach a protected portal route" | COVERED | success path only; the refusal cases in auth-password-signin.spec.ts are `page.route` mocks |
| 6 | BP-IDENTITY-RECOVERY-001 (:31) | none (ceremony) | NONE (`apps/portal/e2e/auth-recovery.spec.ts:47-55` mocks the BFF) | NONE | needs a recovery mailbox; flag-gated `backend/src/auth-ceremonies/ceremony-catalogue.ts:45-61` |
| 7 | BP-SESSION-CREATE-001 (:32) | none (ceremony) | `apps/portal/e2e/auth.spec.ts:132` "an authenticated session can reach a protected portal route" | COVERED | |
| 8 | BP-SESSION-REFRESH-001 (:33) | none (ceremony) | NONE | NONE | `apps/portal/e2e/auth.spec.ts:167` (AUTH-07 reload) does not force a refresh |
| 9 | BP-SESSION-REVOKE-001 (:34) | operator, school admin | `apps/portal/e2e/auth.spec.ts:137` "AUTH-02 uses the product sign-out action and loses protected access" | PARTIAL | scope (a) own session only; scope (b) all sessions of a named principal (SUBSET_REVIEW_V2 line 50) has no journey |
| 10 | BP-INVITATION-ISSUE-001 (:35) | school admin | NONE | BLOCKED | G-ID; `backend/src/identity/identity-invitations.controller.ts:82` |
| 11 | BP-INVITATION-ACCEPT-001 (:36) | none (ceremony) | NONE (`apps/portal/e2e/onboarding.spec.ts:33` renders only) | BLOCKED | G-ID; `backend/src/identity/identity-invitations.controller.ts:103` |
| 12 | BP-INVITATION-REVOKE-001 (:37) | school admin | NONE | BLOCKED | G-ID; `backend/src/identity/identity-invitations.controller.ts:126` |
| 13 | BP-GRANT-ISSUE-001 (:38) | operator, school admin | NONE | NONE | step-up `apps/portal/src/pages/admin/role-grants/RoleGrantsPage.tsx:63` needs a TOTP the fixtures do not hold |
| 14 | BP-GRANT-REVOKE-001 (:39) | operator, school admin | NONE | NONE | as row 13 |
| 15 | BP-ACADEMIC-CALENDAR-001 (:40) | school admin | NONE | NONE | no portal client calls `academic/calendars` |
| 16 | BP-ACADEMIC-LEVEL-001 (:41) | school admin | NONE | BLOCKED | G-LOC `:35` |
| 17 | BP-ACADEMIC-SUBJECT-001 (:42) | school admin | NONE | BLOCKED | G-LOC `:56` |
| 18 | BP-ACADEMIC-COHORT-001 (:43) | school admin | NONE | NONE | no portal client calls `academic/cohorts` |
| 19 | BP-ACADEMIC-ASSIGNMENT-001 (:44) | school admin | NONE | NONE | no portal client calls `academic/assignments` |
| 20 | BP-ASSESSMENT-POLICY-001 (:45) | school admin | NONE | NONE | no portal client calls `academic-publication/policy` |
| 21 | BP-ENROLMENT-CREATE-001 (:46) | school admin | NONE (`apps/portal/e2e/student-enrollment.spec.ts:118` validates an empty form only) | NONE | |
| 22 | BP-PROGRESSION-WITHDRAW-001 (:47) | school admin | NONE | NONE | |
| 23 | BP-ATTENDANCE-POLICY-001 (:48) | school admin | NONE | NONE | |
| 24 | BP-ATTENDANCE-SESSION-001 (:49) | teacher | `apps/portal/e2e/ux-attendance-lowend-usability.spec.ts:147` | PARTIAL | the waited response is the first non-GET attendance call (`:163-166`), no read-back; needs E2E_ATTENDANCE_CLASS_ID |
| 25 | BP-ATTENDANCE-CAPTURE-001 (:50) | teacher | `apps/portal/e2e/ux-attendance-lowend-usability.spec.ts:147` | PARTIAL | as row 24 |
| 26 | BP-ATTENDANCE-COMMIT-001 (:51) | teacher | `apps/portal/e2e/ux-attendance-lowend-usability.spec.ts:147` | PARTIAL | as row 24; may assert the session-open POST, not the commit |
| 27 | BP-ATTENDANCE-CORRECT-001 (:52) | teacher | NONE | NONE | the portal action is unbound: `apps/portal/src/pages/attendance/correction/attendanceCorrectionPayload.ts:28` is `null`, so "Correct with reason" never renders |
| 28 | BP-ATTENDANCE-PROJECTION-001 (:53) | school admin, teacher | NONE (`apps/portal/e2e/attendance.spec.ts:20-45` render only) | NONE | |
| 29 | BP-ASSESSMENT-DEFINE-001 (:54) | school admin | NONE | NONE | |
| 30 | BP-GRADE-DRAFT-001 (:55) | teacher | NONE (`apps/portal/e2e/academic.spec.ts:20` renders the legacy page) | NONE | `/grades/class-entry` is not a teacher route (`apps/portal/src/hooks/useCapabilities/roles-academic.ts:99-116`) |
| 31 | BP-GRADE-SUBMIT-001 (:56) | teacher | NONE | NONE | as row 30 |
| 32 | BP-GRADE-APPROVE-001 (:57) | school admin | NONE (`apps/portal/e2e/academic.spec.ts:49` render only) | NONE | |
| 33 | BP-GRADE-PUBLISH-001 (:58) | school admin | NONE | NONE | |
| 34 | BP-GRADE-CORRECT-001 (:59) | school admin | NONE | NONE | |
| 35 | BP-GRADE-WITHDRAW-001 (:60) | school admin | NONE | NONE | |
| 36 | BP-FEE-ITEM-001 (:61) | finance preparer | NONE | BLOCKED | G-FIN |
| 37 | BP-INVOICE-ISSUE-001 (:62) | finance preparer | NONE (`apps/portal/e2e/fee-payment-flow.spec.ts:104` render only) | BLOCKED | G-FIN |
| 38 | BP-FIN-MANUAL-SETTLEMENT-001 (:63) | finance preparer | NONE (`apps/portal/e2e/fee-payment-flow.spec.ts:129` render only) | BLOCKED | G-FIN |
| 39 | BP-PAYMENT-ALLOCATE-001 (:64) | finance preparer | NONE | BLOCKED | G-FIN |
| 40 | BP-FIN-CORRECTION-001 (:65) | preparer + approver | NONE | BLOCKED | G-FIN |
| 41 | BP-STATEMENT-VIEW-001 (:66) | preparer, approver | NONE | NONE | its admission path was not established in this inventory (open question) |
| 42 | BP-FIN-VIEW-001 (:67) | preparer, approver | NONE | BLOCKED | G-FIN |
| 43 | BP-REPORT-VIEW-001 (:68) | school admin | NONE | NONE | |
| 44 | BP-AUDIT-WRITE-001 (:69) | none (system effect) | NONE | NONE | |
| 45 | BP-AUDIT-SEARCH-001 (:70) | operator, school admin | NONE | NONE | |
| 46 | BP-OPS-SIGNAL-001 (:71) | platform operator | NONE | NONE | as row 1 |
| 47 | BP-PAYMENT-REVERSAL-001 (:74) | preparer + approver | NONE | BLOCKED | G-FIN |
| 48 | BP-FEE-POLICY-DRAFT-001 (:77) | finance preparer | NONE | BLOCKED | G-FIN |
| 49 | BP-FEE-POLICY-PUBLISH-001 (:78) | finance approver | NONE | BLOCKED | G-FIN |
| 50 | BP-LEARNER-ONBOARD-001 (:80) | school admin | NONE | NONE | no non-test backend or portal source names this row |
| 51 | BP-LEARNER-ONBOARD-BATCH-001 (:81) | school admin | NONE | NONE | |
| 52 | BP-IDENTITY-MFA-001 (:83) | none (ceremony) | NONE (`apps/portal/e2e/auth-mfa-totp.spec.ts:35` mocks the BFF) | NONE | |
| 53 | BP-SESSION-ELEVATE-001 (:84) | none (ceremony) | NONE | NONE | |
| 54 | BP-CRASH-EVENT-001 (:86) | none (system effect) | NONE | NONE | no portal surface (scrubbed backend reports, LB-26) |

## Counts

| Status | Rows |
| --- | --- |
| COVERED | 2 (rows 5, 7) |
| PARTIAL (counted as NONE) | 4 (rows 9, 24, 25, 26) |
| NONE | 33 |
| BLOCKED on ADR-007 | 15 (rows 4, 10, 11, 12, 16, 17, 36-40, 42, 47-49) |
| Total | 54 |

Not proven by an existing portal journey and not blocked: 33 + 4 = **37 rows**.

## Journeys written for the unblocked NONE rows

All are opt-in (`apps/portal/e2e/list-a-gate.ts`: `E2E_LIST_A_JOURNEYS=true`, a loopback
`APP_URL`, and the named principals and seed values) because they write school data. They
compile (`tsc -p tsconfig.e2e.json`) and lint (`eslint -c e2e/eslint.roles.config.mjs`) but
have **not run** against a stack; until a retained green run on local staging exists they
prove nothing and the rows above keep their status.

| Rows | Spec and test (path:line) | Extra seed |
| --- | --- | --- |
| 23 | `apps/portal/e2e/list-a-attendance.spec.ts:23` BP-ATTENDANCE-POLICY-001 | none |
| 24, 25, 26 | `apps/portal/e2e/list-a-attendance.spec.ts:58` BP-ATTENDANCE-SESSION-001 / -CAPTURE-001 / -COMMIT-001 | teacher cohort with at least one learner |
| 28 | `apps/portal/e2e/list-a-attendance.spec.ts:99` BP-ATTENDANCE-PROJECTION-001 | as above |
| 45 (and 44 indirectly) | `apps/portal/e2e/list-a-audit.spec.ts:19` BP-AUDIT-SEARCH-001 (reads BP-AUDIT-WRITE-001 facts) | none |
| 32 | `apps/portal/e2e/list-a-grades.spec.ts:55` BP-GRADE-APPROVE-001 | `E2E_GRADE_*` fresh SUBMITTED assessment |
| 33 | `apps/portal/e2e/list-a-grades.spec.ts:92` BP-GRADE-PUBLISH-001 | as above |
| 34 | `apps/portal/e2e/list-a-grades.spec.ts:121` BP-GRADE-CORRECT-001 | as above |
| 35 | `apps/portal/e2e/list-a-grades.spec.ts:143` BP-GRADE-WITHDRAW-001 | as above |
| 51, 21 | `apps/portal/e2e/list-a-learners.spec.ts:29` BP-LEARNER-ONBOARD-BATCH-001 / BP-ENROLMENT-CREATE-001 (composite outcome, SUBSET_REVIEW_V2 3.1) | `E2E_ROSTER_PERIOD`, `E2E_ROSTER_CLASS` |
| 22 | `apps/portal/e2e/list-a-learners.spec.ts:72` BP-PROGRESSION-WITHDRAW-001 | `E2E_WITHDRAW_ENROLMENT_ID` (fresh active enrolment) |

Rows with a journey written: 14 of the 37. Rows left without one: 23.

| Reason no journey was written | Rows |
| --- | --- |
| needs a platform-operator principal the fixtures do not define | 1, 2, 3, 46 |
| needs a TOTP step-up, a mailbox or a session expiry the fixtures cannot supply | 6, 8, 9 (scope b), 13, 14, 52, 53 |
| no portal surface calls the operation | 15, 18, 19, 20, 50 |
| portal action unbound (operation id `null`) | 27 |
| portal route not offered to the holding role | 30, 31 |
| expected portal behaviour not settled here (open question) | 29, 41, 43 |
| system effect with no portal surface | 54 |

## Open questions

1. BP-GRADE-DRAFT-001 / -SUBMIT-001: the versioned entry screen `/grades/class-entry` is not in
   the teacher role's routes and the teacher's `/teacher/grade-entry` uses the legacy save. Which
   portal route is the teacher's draft/submit journey?
2. BP-ATTENDANCE-CORRECT-001: `ATTENDANCE_MARK_CORRECTION_OPERATION_ID` is `null`, so no
   correction control renders. Is the binding pending a catalogue decision?
3. BP-GRADE-PUBLISH-001: may the approver of a version also publish it, or must publication be
   a different principal? The journey uses the admin for both.
4. BP-GRADE-CORRECT-001: is the appended correction immediately PUBLISHED or does it re-enter
   review? The journey asserts only the appended version and its kept reason.
5. BP-REPORT-VIEW-001: which projection names are list A for this profile, and is
   `/principal/reports/projections/:projection` the administrator's route?
6. BP-STATEMENT-VIEW-001 and BP-ASSESSMENT-DEFINE-001: their portal write/read journeys and
   admission path were not established in this inventory.
7. BP-SESSION-REVOKE-001 scope (b), BP-GRANT-*, BP-IDENTITY-MFA-001, BP-SESSION-ELEVATE-001: a
   journey needs a principal with an enrolled TOTP secret available to the test; enrolling one on
   the shared admin account would make every later sign-in require MFA. Should the fixtures gain
   a dedicated step-up principal?
8. Platform-operator rows (1, 2, 3, 46): should `auth-principals.ts` gain an operator principal?
9. BP-LEARNER-ONBOARD-001 (single record): no implementation was found outside tests. Is it
   delivered through the roster batch with one row, or still to be built?
