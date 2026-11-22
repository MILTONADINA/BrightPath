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
- Portal route ownership: `RBACRoute` reads `ROLE_CAPABILITIES` in
  `apps/portal/src/hooks/useCapabilities/` (`roles-admin.ts` school administrator routes `:43-156`,
  `roles-academic.ts` teacher routes `:100-116`). These are presentation controls only; a route
  missing for the holding role still means the portal offers that role no control.

## Status vocabulary

- `COVERED` — an existing spec drives the operation through the portal against the real
  backend and asserts the user-visible outcome.
- `PARTIAL` — an existing spec touches the operation through the portal but does not prove
  it (part of the scope only, or no assertion on the operation's own result). Counted as
  NONE.
- `NONE` — no existing portal journey. Specs that answer the BFF with `page.route`
  (auth-password-signin, auth-recovery, auth-mfa-totp, bff-credential-canary) or only render
  a page do not count. A journey written in this branch but not yet run keeps `NONE`.
- `BLOCKED` — the backend refuses the operation in every runtime until something outside the
  portal changes: either it answers `404 RELEASE.OPERATION.DISABLED` (or `503
  RELEASE_AUTHORITY_UNAVAILABLE`) until the ADR-007 signed profile / admission set admits it,
  or a required backend port is bound to an implementation that always refuses (cited per
  row). No journey is written around the gate.
- `PORTAL-GAP` — the backend operation exists but the portal offers its holding role no
  control for it; the exact missing control is cited (path:line). No journey is written; a
  gap is not a journey.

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
- G-LIFE: tenant lifecycle rows — `TenancyLifecycleAuthority.assert` requires a fresh
  purpose-bound step-up (`backend/src/tenancy-lifecycle/tenancy-lifecycle-authority.port.ts:64-81`)
  and the module binds the step-up port to `UnverifiedTenancyLifecycleStepUp`
  (`backend/src/tenancy-lifecycle/tenancy-lifecycle.module.ts:84`), which always answers "not
  elevated" (`tenancy-lifecycle-authority.port.ts:44-48`), so every call is refused with
  `LIFECYCLE.STEP_UP.REQUIRED`. The portal dialogs also send no step-up
  (`apps/portal/src/pages/tenancy-lifecycle/TenantRestrictionDialog.tsx:103-113`).

## Matrix

| # | Operation (catalogue line) | Role holder | Existing portal e2e proof | Status | Basis |
| --- | --- | --- | --- | --- | --- |
| 1 | BP-TENANT-PROVISION-001 (:26) | platform operator | NONE | BLOCKED | the provider-subject verifier is bound to `UnboundProvisioningSubjectVerifier` (`backend/src/domain-persistence/domain-persistence.module.ts:23-26`), which always rejects (`backend/src/domain-persistence/tenant-provisioning-verifier.ts:23-29`); the portal has no way to obtain the proof the form asks for (`apps/portal/src/pages/platform/tenant-lifecycle/ProvisioningRequestForm.tsx:72-81`) |
| 2 | BP-TENANT-RESTRICT-001 (:27) | platform operator | NONE | BLOCKED | G-LIFE (`backend/src/tenancy-lifecycle/tenant-restriction.controller.ts:67`) |
| 3 | BP-SAAS-ACTIVATE-001 (:28) | platform operator | NONE | BLOCKED | G-LIFE (`backend/src/tenancy-lifecycle/tenant-subscription-terms.controller.ts:68`) |
| 4 | BP-PRINCIPAL-BIND-001 (:29) | none (ceremony) | NONE | BLOCKED | G-ID; `backend/src/identity/identity-account.controller.ts:59-65` ("always refused") |
| 5 | BP-IDENTITY-PASSWORD-001 (:30) | none (ceremony) | `apps/portal/e2e/auth.fixture.ts:44` loginViaUI (real form, real BFF), asserted by `apps/portal/e2e/auth.spec.ts:132` "an authenticated session can reach a protected portal route" | COVERED | success path only; the refusal cases in auth-password-signin.spec.ts are `page.route` mocks |
| 6 | BP-IDENTITY-RECOVERY-001 (:31) | none (ceremony) | NONE (`apps/portal/e2e/auth-recovery.spec.ts:47-55` mocks the BFF) | NONE | needs a recovery mailbox; flag-gated `backend/src/auth-ceremonies/ceremony-catalogue.ts:45-61` |
| 7 | BP-SESSION-CREATE-001 (:32) | none (ceremony) | `apps/portal/e2e/auth.spec.ts:132` "an authenticated session can reach a protected portal route" | COVERED | |
| 8 | BP-SESSION-REFRESH-001 (:33) | none (ceremony) | NONE | NONE | `apps/portal/e2e/auth.spec.ts:167` (AUTH-07 reload) does not force a refresh |
| 9 | BP-SESSION-REVOKE-001 (:34) | operator, school admin | `apps/portal/e2e/auth.spec.ts:137` "AUTH-02 uses the product sign-out action and loses protected access" | PARTIAL | scope (a) own session only. Scope (b) all sessions of a named principal (SUBSET_REVIEW_V2 line 50) is a PORTAL-GAP: no portal source calls `POST /security/sessions/:userId/revoke-all` (`backend/src/security/security-write.controller.ts:105-111`); every portal revoke-all acts on the caller's own sessions (`apps/portal/src/hooks/useUserSessions.ts:58`, `apps/portal/src/hooks/useSessionManagement.ts:197-201`) |
| 10 | BP-INVITATION-ISSUE-001 (:35) | school admin | NONE | BLOCKED | G-ID; `backend/src/identity/identity-invitations.controller.ts:82` |
| 11 | BP-INVITATION-ACCEPT-001 (:36) | none (ceremony) | NONE (`apps/portal/e2e/onboarding.spec.ts:33` renders only) | BLOCKED | G-ID; `backend/src/identity/identity-invitations.controller.ts:103` |
| 12 | BP-INVITATION-REVOKE-001 (:37) | school admin | NONE | BLOCKED | G-ID; `backend/src/identity/identity-invitations.controller.ts:126` |
| 13 | BP-GRANT-ISSUE-001 (:38) | operator, school admin | NONE | NONE | school administrator journey written (below). Operator scope is a PORTAL-GAP: no portal source calls `POST /access/role-grants/platform` (`backend/src/auth/role-grants/role-grants.controller.ts:103-113`) and the grants page admits only school administrators with a current school (`apps/portal/src/pages/admin/role-grants/grant-access.ts:7-16`, `RoleGrantsPage.tsx:21-23`) |
| 14 | BP-GRANT-REVOKE-001 (:39) | operator, school admin | NONE | NONE | as row 13 (operator scope: `role-grants.controller.ts:115-125` has no portal caller) |
| 15 | BP-ACADEMIC-CALENDAR-001 (:40) | school admin | NONE | NONE | no portal client calls `academic/calendars` |
| 16 | BP-ACADEMIC-LEVEL-001 (:41) | school admin | NONE | BLOCKED | G-LOC `:35` |
| 17 | BP-ACADEMIC-SUBJECT-001 (:42) | school admin | NONE | BLOCKED | G-LOC `:56` |
| 18 | BP-ACADEMIC-COHORT-001 (:43) | school admin | NONE | NONE | no portal client calls `academic/cohorts` |
| 19 | BP-ACADEMIC-ASSIGNMENT-001 (:44) | school admin | NONE | NONE | no portal client calls `academic/assignments` |
| 20 | BP-ASSESSMENT-POLICY-001 (:45) | school admin | NONE | NONE | correction of the first inventory: the portal does call this row's feature-02 routes (`apps/portal/src/pages/academic/AssessmentPolicyManager.tsx:61-81` → `/academic/assessment-policies`, admin route `roles-admin.ts:53`); only the grade-review policy (`academic-publication/policy`) has no portal client. No journey written yet |
| 21 | BP-ENROLMENT-CREATE-001 (:46) | school admin | NONE (`apps/portal/e2e/student-enrollment.spec.ts:118` validates an empty form only) | NONE | |
| 22 | BP-PROGRESSION-WITHDRAW-001 (:47) | school admin | NONE | NONE | |
| 23 | BP-ATTENDANCE-POLICY-001 (:48) | school admin | NONE | NONE | |
| 24 | BP-ATTENDANCE-SESSION-001 (:49) | teacher | `apps/portal/e2e/ux-attendance-lowend-usability.spec.ts:147` | PARTIAL | the waited response is the first non-GET attendance call (`:163-166`), no read-back; needs E2E_ATTENDANCE_CLASS_ID |
| 25 | BP-ATTENDANCE-CAPTURE-001 (:50) | teacher | `apps/portal/e2e/ux-attendance-lowend-usability.spec.ts:147` | PARTIAL | as row 24 |
| 26 | BP-ATTENDANCE-COMMIT-001 (:51) | teacher | `apps/portal/e2e/ux-attendance-lowend-usability.spec.ts:147` | PARTIAL | as row 24; may assert the session-open POST, not the commit |
| 27 | BP-ATTENDANCE-CORRECT-001 (:52) | teacher | NONE | PORTAL-GAP | the correction control's operation id is `null` (`apps/portal/src/pages/attendance/correction/attendanceCorrectionPayload.ts:28`), so `AttendanceMarkCorrection` renders nothing (`apps/portal/src/pages/attendance/correction/AttendanceMarkCorrection.tsx:37,55`) |
| 28 | BP-ATTENDANCE-PROJECTION-001 (:53) | school admin, teacher | NONE (`apps/portal/e2e/attendance.spec.ts:20-45` render only) | NONE | |
| 29 | BP-ASSESSMENT-DEFINE-001 (:54) | school admin | NONE | PORTAL-GAP | the definition screen `/academic/assessment-definitions` (`apps/portal/src/routes/shared.routes.tsx:243`) is offered to hod and teacher (`roles-academic.ts:48`, `:106`) but not to the school administrator who holds the row (`roles-admin.ts:43-156`) |
| 30 | BP-GRADE-DRAFT-001 (:55) | teacher | NONE (`apps/portal/e2e/academic.spec.ts:20` renders the legacy page) | PORTAL-GAP | the versioned draft/submit control (`apps/portal/src/pages/grades/GradeEntry.tsx:95` `GradeLifecycleEntry`) is mounted only at `/grades/class-entry` (`apps/portal/src/routes/shared.routes.tsx:212`), which the teacher routes do not offer (`roles-academic.ts:100-116`); the teacher's `/teacher/grade-entry/:assessmentId` (`apps/portal/src/routes/teacher.routes.tsx:63`) saves through the legacy `saveGrades` (`apps/portal/src/pages/teacher/GradeEntryDetail.tsx:156`) |
| 31 | BP-GRADE-SUBMIT-001 (:56) | teacher | NONE | PORTAL-GAP | as row 30 |
| 32 | BP-GRADE-APPROVE-001 (:57) | school admin | NONE (`apps/portal/e2e/academic.spec.ts:49` render only) | NONE | |
| 33 | BP-GRADE-PUBLISH-001 (:58) | school admin | NONE | NONE | |
| 34 | BP-GRADE-CORRECT-001 (:59) | school admin | NONE | NONE | |
| 35 | BP-GRADE-WITHDRAW-001 (:60) | school admin | NONE | NONE | |
| 36 | BP-FEE-ITEM-001 (:61) | finance preparer | NONE | BLOCKED | G-FIN |
| 37 | BP-INVOICE-ISSUE-001 (:62) | finance preparer | NONE (`apps/portal/e2e/fee-payment-flow.spec.ts:104` render only) | BLOCKED | G-FIN |
| 38 | BP-FIN-MANUAL-SETTLEMENT-001 (:63) | finance preparer | NONE (`apps/portal/e2e/fee-payment-flow.spec.ts:129` render only) | BLOCKED | G-FIN |
| 39 | BP-PAYMENT-ALLOCATE-001 (:64) | finance preparer | NONE | BLOCKED | G-FIN |
| 40 | BP-FIN-CORRECTION-001 (:65) | preparer + approver | NONE | BLOCKED | G-FIN |
| 41 | BP-STATEMENT-VIEW-001 (:66) | preparer, approver | NONE | NONE | portal control: `/finance/reports` (finance route `roles-academic.ts:91`) → "Generate Statements" → `GET /finance/students/:studentId/statement` (`backend/src/finance/finance-students.controller.ts:94-109`); journey written (below). Runtime admission of the read is not settled by source and shows in the run |
| 42 | BP-FIN-VIEW-001 (:67) | preparer, approver | NONE | BLOCKED | G-FIN |
| 43 | BP-REPORT-VIEW-001 (:68) | school admin | NONE | PORTAL-GAP | the backend admits the administrator (`backend/src/reports/report-projection.controller.ts:41-43`), but the portal view `/principal/reports/projections/:projection` (`apps/portal/src/routes/principal.routes.tsx:91`) is offered only to principal roles (`roles-academic.ts:15`, `roles-extended.ts:64`), not to the school administrator (`roles-admin.ts:43-156`). Projection names are a runtime capability catalogue (`report.view.<projection>`, `report-projection.controller.ts:27-30`), not settled here |
| 44 | BP-AUDIT-WRITE-001 (:69) | none (system effect) | NONE | NONE | |
| 45 | BP-AUDIT-SEARCH-001 (:70) | operator, school admin | NONE | NONE | |
| 46 | BP-OPS-SIGNAL-001 (:71) | platform operator | NONE | NONE | journey written (below) |
| 47 | BP-PAYMENT-REVERSAL-001 (:74) | preparer + approver | NONE | BLOCKED | G-FIN |
| 48 | BP-FEE-POLICY-DRAFT-001 (:77) | finance preparer | NONE | BLOCKED | G-FIN |
| 49 | BP-FEE-POLICY-PUBLISH-001 (:78) | finance approver | NONE | BLOCKED | G-FIN |
| 50 | BP-LEARNER-ONBOARD-001 (:80) | school admin | NONE | NONE | no non-test backend or portal source names this row |
| 51 | BP-LEARNER-ONBOARD-BATCH-001 (:81) | school admin | NONE | NONE | |
| 52 | BP-IDENTITY-MFA-001 (:83) | none (ceremony) | NONE (`apps/portal/e2e/auth-mfa-totp.spec.ts:35` mocks the BFF) | NONE | sign-in challenge journey written (below); enrolment through the portal (`apps/portal/src/components/auth-ceremonies/mfa/SignInMfaStep.tsx:194`) is not journeyed: the seed enrols the factor through the BFF API |
| 53 | BP-SESSION-ELEVATE-001 (:84) | none (ceremony) | NONE | NONE | journey written (below), with a refused wrong code first |
| 54 | BP-CRASH-EVENT-001 (:86) | none (system effect) | NONE | NONE | no portal surface (scrubbed backend reports, LB-26) |

## Counts

| Status | Rows |
| --- | --- |
| COVERED | 2 (rows 5, 7) |
| PARTIAL (counted as NONE) | 4 (rows 9, 24, 25, 26) |
| NONE | 25 |
| PORTAL-GAP | 5 (rows 27, 29, 30, 31, 43) |
| BLOCKED on ADR-007 | 15 (rows 4, 10, 11, 12, 16, 17, 36-40, 42, 47-49) |
| BLOCKED, backend refuses unconditionally | 3 (rows 1, 2, 3) |
| Total | 54 |

Not proven by an existing portal journey and not blocked: 25 + 4 + 5 = **34 rows**.

## Journeys written for the unblocked NONE rows

All are opt-in (`apps/portal/e2e/list-a-gate.ts`: `E2E_LIST_A_JOURNEYS=true`, a loopback
`APP_URL`, and the named principals and seed values) because they write school data. They
compile (`tsc -p tsconfig.e2e.json`) and lint (`eslint -c e2e/eslint.roles.config.mjs`) but
have **not run** against a stack; until a retained green run on local staging exists they
prove nothing and the rows above keep their status.

| Rows | Spec and test (path:line) | Principal | Extra seed |
| --- | --- | --- | --- |
| 23 | `apps/portal/e2e/list-a-attendance.spec.ts:23` BP-ATTENDANCE-POLICY-001 | admin | none |
| 24, 25, 26 | `apps/portal/e2e/list-a-attendance.spec.ts:58` BP-ATTENDANCE-SESSION-001 / -CAPTURE-001 / -COMMIT-001 | teacher | teacher cohort with at least one learner |
| 28 | `apps/portal/e2e/list-a-attendance.spec.ts:99` BP-ATTENDANCE-PROJECTION-001 | admin, teacher | as above |
| 45 (and 44 indirectly) | `apps/portal/e2e/list-a-audit.spec.ts:19` BP-AUDIT-SEARCH-001 (reads BP-AUDIT-WRITE-001 facts) | admin | none |
| 32 | `apps/portal/e2e/list-a-grades.spec.ts:141` BP-GRADE-APPROVE-001 (asserts the configured policy: approval stage, no moderation; no Publish before approval) | admin | `E2E_GRADE_*` fresh SUBMITTED assessment |
| 33 | `apps/portal/e2e/list-a-grades.spec.ts:162` BP-GRADE-PUBLISH-001 (records and asserts the configured policy's answer to "the approver publishes") | admin | as above |
| 34 | `apps/portal/e2e/list-a-grades.spec.ts:185` BP-GRADE-CORRECT-001 (the correction is SUBMITTED, re-enters review, the published projection keeps the prior version until approval, then re-publication) | admin | as above |
| 35 | `apps/portal/e2e/list-a-grades.spec.ts:232` BP-GRADE-WITHDRAW-001 | admin | as above |
| 51, 21 | `apps/portal/e2e/list-a-learners.spec.ts:29` BP-LEARNER-ONBOARD-BATCH-001 / BP-ENROLMENT-CREATE-001 (composite outcome, SUBSET_REVIEW_V2 3.1) | admin | `E2E_ROSTER_PERIOD`, `E2E_ROSTER_CLASS` |
| 22 | `apps/portal/e2e/list-a-learners.spec.ts:72` BP-PROGRESSION-WITHDRAW-001 | admin | `E2E_WITHDRAW_ENROLMENT_ID` (fresh active enrolment) |
| 52 | `apps/portal/e2e/list-a-identity.spec.ts:48` BP-IDENTITY-MFA-001 (sign-in challenge: wrong code refused, fresh code admitted) | stepup | `deploy/selfhost/seed/e2e-principals.mjs` |
| 13, 53 | `apps/portal/e2e/list-a-identity.spec.ts:69` BP-GRANT-ISSUE-001 and BP-SESSION-ELEVATE-001 | stepup | as above (grantee "Synthetic Grantee" without a grant) |
| 14 | `apps/portal/e2e/list-a-identity.spec.ts:94` BP-GRANT-REVOKE-001 | stepup | as above |
| 46 | `apps/portal/e2e/list-a-operator.spec.ts:25` BP-OPS-SIGNAL-001 | operator | `E2E_OPS_SIGNAL_JOURNEY` (journey with an APPROVED operations signal inventory) |
| 41 | `apps/portal/e2e/list-a-statement.spec.ts:25` BP-STATEMENT-VIEW-001 | finance | `E2E_STATEMENT_ADMISSION_NUMBER` (learner with an issued invoice) |

Rows with a journey written: 20 of the 34. Rows left without one: 14.

| Reason no journey was written | Rows |
| --- | --- |
| needs a mailbox or a session expiry the fixtures cannot supply | 6, 8 |
| PORTAL-GAP (cited in the matrix) | 9 (scope b), 27, 29, 30, 31, 43 |
| no portal surface calls the operation (first inventory, not re-checked here) | 15, 18, 19, 50 |
| portal control exists, journey not yet written | 20 |
| system effect with no portal surface | 54 |

## Fixture principals

Added under the CTO's answer 3 (`apps/portal/e2e/auth-principals.ts`):

- `stepup` — the dedicated synthetic school administrator `synthetic.stepup@example.org`
  with one enrolled TOTP factor and a live school_administrator grant obtained through the
  operator's administrator invitation and its acceptance.
- `operator` — the self-hosted seed's synthetic platform operator (`seed.sh` bootstraps its
  PLATFORM grant) with one enrolled TOTP factor.
- `admin` — the self-hosted seed's shared school administrator `synthetic.admin@example.org`
  (MFA-required population) with one enrolled TOTP factor (`SYNTH_ADMIN_TOTP_SECRET`).

All three are written on the local staging stack by `node seed/e2e-principals.mjs` (from
`deploy/selfhost`, after `seed.sh`; SQL in `deploy/selfhost/seed/e2e-principals.sql`). Their
password and TOTP secrets go only to the git-ignored `deploy/selfhost/seed-credentials.local.env`
(mode 600), which `apps/portal/e2e/auth.fixture.ts` reads (`BP_SEED_CREDENTIALS` names another
path). A rerun of `seed.sh` rewrites that file, so the principals step is rerun after it. The
script has **not been run** here: no staging stack was started in this session.

## Answered questions (CTO, 2026-11-22; none is an owner signature)

1. BP-GRADE-CORRECT-001: a correction re-enters the configured review (features/feature-01
   :150, BP-BLUEPRINT-0055-R01-AC-001). Applied: the backend appends it as SUBMITTED
   (`backend/src/academic-publication/grade-correction.helper.ts:62`) and the journey asserts it.
2. BP-GRADE-PUBLISH-001: FR-009 does not forbid the approver publishing; separation of duties
   is configured on approval (FR-008). Applied: the journey follows the seeded configured
   policy and asserts the server's answer. In source the publication refuses only the
   preparer (`backend/src/academic-publication/grade-publication.service.ts:52-62`).
3. Fixture principals: added (above).
4. Teacher draft/submit route, attendance correction binding, report projection names,
   statement/assessment journeys: resolved from code as PORTAL-GAP rows 27, 29, 30, 31, 43 and
   the statement journey (row 41).

## Open questions

1. Answered (CTO): the shared admin principal gets a recorded synthetic TOTP factor through the
   same mechanism as the step-up principal. `deploy/selfhost/seed/e2e-principals.sql` removes the
   stale factors of `synthetic.admin@example.org` (n = 2) with the operator's and step-up
   principal's, and `seed/e2e-principals.mjs` enrols one factor for it through the BFF and writes
   `SYNTH_ADMIN_TOTP_SECRET` only to the git-ignored accounts file. `apps/portal/e2e/auth-principals.ts`
   attaches that secret to `admin` only when `E2E_ADMIN_EMAIL` names the seeded account (or uses the
   seeded triple when `E2E_ADMIN_*` is unset), so `loginViaUI` answers the sign-in challenge. Not run
   against a stack here.
2. The seed obtains the step-up grant through the operator invitation and its acceptance; G-ID
   (rows 10-12) says the identity invitation routes refuse until the signed profile admits them.
   `deploy/selfhost/staging-proofs/bff-invitation.test.mjs` expects them to work on staging, so
   staging admission is assumed, not verified here.
3. Answered (CTO): `apps/portal/e2e/list-a-gate.ts` also admits names under the RFC 6761
   `.localhost` loopback domain, so the staging origin `https://bp-staging.localhost:18443` passes;
   every other gate condition is unchanged. Unit check: `npx tsx --test e2e/list-a-gate.check.ts`
   (not wired into `scripts/ci-local-gates.sh`, which is outside the portal tree).
4. BP-LEARNER-ONBOARD-001 (single record): no implementation was found outside tests. Is it
   delivered through the roster batch with one row, or still to be built?
5. Rows 9 (scope b), 13/14 (operator scope), 27, 29, 30, 31, 43: each needs a portal change
   (route ownership or a control) before a journey can exist. Which of these are in scope for
   FIRST_SCHOOL_PORTAL_V1?
