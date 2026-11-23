# P3 — Guardian, student and payer access: requirement-to-code matrix

| Field | Value |
| --- | --- |
| Status | MEASUREMENT ONLY. Nothing here approves, enables or builds anything |
| Measured on | Branch `docs/p3-guardian-student-matrix-20261122`, base `1f58f7c8a9` (origin/dev), 2026-11-22 |
| Sources read | `docs/product/owner-decisions/LB-08-LEGAL-PRIVACY.md`, `docs/product/owner-decisions/LB-04-FIRST-SCHOOL-TOPOLOGY.md`, `docs/product/owner-decisions/OWNER-INVITE-001.md`, `docs/architecture/RBAC.md`, `docs/architecture/ADR/ADR-006-SCHOOL-AUTHORIZATION-SCOPE.md`, `features/feature-21-identity-relationships.md` and the guardian/payer/learner clauses of features 01, 09, 19, 23, 31, 64 and 83 |
| Method | Spec clause, then `grep -n` of the backend controllers/helpers, portal routes/API clients, Flutter screens and test files. Paths are repository-root-relative; `:N` is the line at the measured commit |
| Not done | No code, build, test run, graph run or live system read. No test was executed; "existing tests" means a test file exists and names the requirement |

## Headline facts

1. **No LB-08 matrix exists.** LB-08 is `OPEN` (`LB-08-LEGAL-PRIVACY.md:7`). It is a
   brief for counsel and contains no consent, custody or age rule. The only
   LB-08 statement about this milestone is a prohibition (rule R1 below). Every
   consent/custody rule used here comes from feature 21, feature 83 and
   `RBAC.md`, and each one says the jurisdiction matrix still has to supply the
   values.
2. **The release position is "dark".** Feature 21 decision O-21-3 says guardian,
   payer and pickup rows are "Not in release 1; only with a guardian cohort (LB-04
   Option B) and counsel's matrix" (`features/feature-21-identity-relationships.md:458`).
   LB-04 is OPEN with Option A, staff-only, recommended (`LB-04-FIRST-SCHOOL-TOPOLOGY.md:20`).
3. **There is no atomic requirement for a learner (student) portal.** The
   requirement register has guardian, payer, sponsor, pickup, emergency-contact and
   age-transition rows, but no row for learner self-access to grades, attendance,
   fees, timetable or announcements (search of
   `docs/product/PRODUCT_REQUIREMENT_REGISTER.csv` for
   LEARNER/STUDENT/GUARDIAN/PARENT/PAYER/CONSENT/RELATIONSHIP ids). The
   student journey is code without an approved requirement, except for LMS
   assignment submission (feature 64) and the library borrower self-view
   (feature 23).
4. **Most of the parent and student surface already exists in code, built on the
   legacy model.** Legacy model here means `student_guardians` links, role labels
   `PARENT`/`STUDENT` and a caller-supplied `:parentId`. The feature-21 target
   model (`learner_relationships`, purpose projections, live set) exists in the
   backend. It is behind the server flag `BP_FLAG_IDENTITY_RELATIONSHIPS`, which
   is off by default (`backend/src/identity/learner-relationship-live-set.helper.ts:29`
   and `:35-39`). While the flag is off, legacy links remain the projection
   source and the new table "can therefore only REMOVE a learner"
   (`backend/src/parents/parents-live-learners.helper.ts:23-27`).
5. **Every relationship write capability is granted to nobody.**
   `IDENTITY_CAPABILITY_GRANTS` is an empty frozen object, "Empty until
   OWNER-GRANT-001 is decided" (`backend/src/common/capabilities/identity.capabilities.ts:33-36`).
   Scoped consent grants are also empty
   (`backend/src/common/capabilities/consent-scope.capabilities.ts:26-27`). The
   consent age basis resolves to UNKNOWN until counsel's matrix exists
   (`backend/src/consents/consent-age-basis.ts:5-8`).

## Consent, custody and scope rules (verbatim)

Each row of the matrix cites the rule keys below.

| Key | Source | Verbatim rule |
| --- | --- | --- |
| R1 | `docs/product/owner-decisions/LB-08-LEGAL-PRIVACY.md:39` | "No guardian data and no learner or guardian logins in the first release." |
| R2 | `docs/product/owner-decisions/LB-08-LEGAL-PRIVACY.md:113-115` | "No real student data anywhere, including staging. Dependent collection, disclosure, retention and provider capabilities stay disabled (`OWNER-LEGAL-001`)." |
| R3 | `docs/architecture/RBAC.md:49-50` | "A guardian relationship is learner- and purpose-specific. It is not a tenant role and may be narrowed or revoked independently." |
| R4 | `docs/architecture/RBAC.md:51-52` | "A payer/sponsor relationship does not imply guardian, learner, admissions or general finance access." |
| R5 | `features/feature-21-identity-relationships.md:140` (BP-GUARDIAN-LINK-AC-001) | "identity, consent/authority, custody dispute, effective time and sibling-learner cases independently gate each projection/action and preserve disputed history." |
| R6 | `features/feature-21-identity-relationships.md:140` (BP-BLUEPRINT-0349-R01-AC-001) | "Revoked custody removes relevant access despite an old enrollment consent box; rights/deletion preserves lawful immutable history and uses the exact country's approved deadline." |
| R7 | `features/feature-21-identity-relationships.md:143` (BP-PAYER-LINK-AC-001) | "the payer sees/settles only delegated obligations; ending payer scope changes neither guardian authority nor settled financial history." |
| R8 | `features/feature-21-identity-relationships.md:144` (BP-PICKUP-LINK-AC-001) | "A payer or guardian role cannot itself authorize pickup; disputed custody, wrong learner, expired interval and revocation deny pickup while independent financial access remains unchanged." |
| R9 | `features/feature-21-identity-relationships.md:139` (BP-EMERGENCY-CONTACT-LINK-AC-001) | "An emergency contact can receive only the policy-permitted minimum incident contact projection; it grants no routine grade, health-record, payer or pickup access and revokes independently." |
| R10 | `features/feature-21-identity-relationships.md:146` (BP-SPONSOR-LINK-AC-001) | "A sponsorship proof cannot expose grades, family circumstances or unrelated obligations; ending sponsorship leaves separately valid payer/guardian links intact and preserves disputed provenance." |
| R11 | `features/feature-21-identity-relationships.md:135` (BP-ACCOUNT-AGE-TRANSITION-AC-001) | "disputed age, custody restrictions, existing consents/relationships, notice, data access and correction preserve lawful history without silently retaining or removing guardian authority." |
| R12 | `features/feature-21-identity-relationships.md:134` (FR-012) | "A relationship change MUST propagate to every disclosure and replay path (list and detail, grades, attendance, finance, messaging, notifications, documents, exports, downloads and any offline replay) and each path independently denies newly unauthorized access" |
| R13 | `features/feature-21-identity-relationships.md:452` (LB-08-MATRIX-QUESTIONS) | "Default binding until counsel's matrix answers each: the dependent operation stays disabled and absent; no field beyond the minimum list of LB-06-F01 is collected; ... no consent is inferred from legacy flags (is_contactable, can_pickup)" |
| R14 | `features/feature-21-identity-relationships.md:208` | "A relationship at one leaf grants nothing at a sibling leaf; a multi-school guardian needs a separate relationship per learner and school." |
| R15 | `features/feature-21-identity-relationships.md:131` (FR-009) | "a host name, header, body, query, token role or tenant claim, route visibility or cached state can never create membership or scope." |
| R16 | `features/feature-83-security-privacy-telemetry.md:128` (FR-007) | "A consent-dependent operation MUST require a valid, specific, informed, versioned grant for its purpose, field and audience and the correct age or representative authority. Other lawful bases are separately evidenced policy inputs; no consent or legal basis MAY be invented." |
| R17 | `features/feature-01-academic-publication.md:209` (FR-014) | "publication MUST be an explicit act to the school's authorized staff only (no learner or guardian sees it through BrightPath in the first profile)" |
| R18 | `features/feature-31-record-boundaries.md:122` (FR-028) | "After guardian relationship revocation or blocking, search and historical conversation reload MUST return only currently allowed data and no hit count" |
| R19 | `features/feature-09-communication-moderation.md:87` (FR-015) | "a stored address or guardian or payer link MUST NOT silently subscribe a person, and current purpose, effective interval and revocation MUST be rechecked before delayed recipient dispatch." |
| R20 | `features/feature-31-record-boundaries.md:116` (FR-022) | "Enrolment MUST emit no guardian or payer grant, invoice, transport/boarding/activity placement, school email or marketing consent" |
| R21 | `features/feature-64-lms-assignment-journey.md:66` (FR-004) | "A learner MUST only read the exact published version and permitted resources of an assignment addressed to a roster they are currently enrolled in within the same tenant and school leaf; any other assignment answers `404`." |
| R22 | `docs/product/owner-decisions/OWNER-INVITE-001.md:57` | "Staff only (no guardian/student invitations) — Option C needs LB-04 Option B and LB-08 first (this record)" |
| R23 | `features/feature-21-identity-relationships.md:338` | `learner_relationships` constraint: "unique active (learner, party, purpose); no default-true pickup or emergency flags" |
| R24 | `features/feature-19-finance-collection.md:143` (BP-PAYMENT-ACCESSIBLE-UX-AC-001) | "A shared-device low-literacy payer sees exact fees/currency and safe alternatives; a timeout says reconciliation pending and prior payment timing cannot restrict a learner." |
| R25 | `docs/architecture/RBAC.md:155-157` | "Grants are deny-by-default: the only shipped grant source grants nothing until the owner decides the grant model (OWNER-GRANT-001), so every route annotated with one of them answers `LMS_CAPABILITY_DENIED` (403)." |
| R26 | `features/feature-21-identity-relationships.md:127` (FR-005) | "A requirement not named by an approved release profile MUST have no reachable success path: its routes, navigation and jobs are absent or denied at the server, and an installed route, role label or client flag never enables it." |

## Status definitions

- **EXISTS**: a backend operation, a surface and a test file all exist, and the
  code follows the quoted rule as written. This still does not mean enabled:
  every row stays release-dark (R26).
- **PARTIAL**: some of these exist, but part of the quoted rule is not
  implemented, the path relies on the legacy model, or the operation can never
  succeed today (empty grants, flag off, age basis UNKNOWN).
- **MISSING**: there is no backend operation, or no approved requirement for the
  journey.

## Matrix

### Guardian (parent) journey

| ID | Requirement | Spec path:line | Actor | Backend operation(s) | Portal / native surface | Existing tests | Status | Rules |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| G-01 | BP-GUARDIAN-LINK-001: establish one guardian relationship | `features/feature-21-identity-relationships.md:87`, `:140` | School administrator | Target: `POST /relationships`, `backend/src/identity/learner-relationships.controller.ts:65` (release gate `:76`, capability `:79`). Legacy: `POST /guardians/link`, `backend/src/guardians/guardians-links.controller.ts:44` | Portal: no create call. `apps/portal/src/lib/api/identity/identity-api.ts` issues only GET `:189`, PATCH `:202` and revoke `:217` for relationships. Legacy admin screen: `apps/portal/src/pages/student/GuardiansManager.tsx:22`. Native: NONE | `backend/src/identity/identity-US-21.8-FR-011.spec.ts:96`; `backend/src/identity/identity-BP-RELATIONSHIPS-US-21.8-US-21.9-US-21.10-proof.spec.ts:239`; `apps/portal/src/tests/pages/student/GuardiansManager.test.tsx` | PARTIAL: the target write can never succeed while the grants are empty (`backend/src/common/capabilities/identity.capabilities.ts:34-36`); there is no portal create screen; the legacy link writes `student_guardians`, which has `can_pickup` and `is_emergency_contact` defaulting to true (`features/feature-21-identity-relationships.md:328`) | R3, R5, R13, R14, R23 |
| G-02 | BP-GUARDIAN-LINK-001: narrow, dispute, supersede or revoke | `features/feature-21-identity-relationships.md:87`, `:133` (FR-011) | School administrator | `PATCH /relationships/:id` `learner-relationships.controller.ts:84`; `POST /relationships/:id/revoke` `:98` | `apps/portal/src/pages/identity/LearnerRelationshipsPage.tsx:15` at route `apps/portal/src/routes/identity.routes.tsx:53` | `identity-US-21.8-FR-011.spec.ts:96`; `apps/portal/src/components/identity/__tests__/identity-FR-007.test.tsx` | PARTIAL: same empty grants; the release gate needs the row admitted (`backend/src/identity/learner-relationships-release.guard.ts:21-27`) | R3, R5, R6 |
| G-03 | BP-GUARDIAN-LINK-001: list one learner's relationships (staff view) | `features/feature-21-identity-relationships.md:317` | School administrator | `GET /learners/:learnerId/relationships` `learner-relationships.controller.ts:127` | `LearnerRelationshipsPage.tsx:15` | `identity-BP-RELATIONSHIPS-US-21.8-US-21.9-US-21.10-proof.spec.ts:239` | PARTIAL: `relationship.read` is also ungranted | R3, R14 |
| G-04 | Guardian self-view: "The live learner set and purposes only (later profiles)" | `features/feature-21-identity-relationships.md:318`; BP-BLUEPRINT-0110-R01-AC-001 at `:140` | Guardian | `GET /parents/:parentId/children` `backend/src/parents/parents.controller.ts:38`; `/linked-students` `:61`; `/children/active` `:84`; live-set narrowing `backend/src/parents/parents-live-learners.helper.ts:86-102` | Portal `apps/portal/src/pages/parent/ParentHome.tsx:43` through `apps/portal/src/lib/api/students/dashboard-extended.ts:43`. Native: `apps/flutter/lib/features/dashboard/screens/parent_home_screen.dart` lists no children, by its own comment "There is no parent \"list my children\" endpoint" (`apps/flutter/lib/features/dashboard/widgets/parent_dashboard_widgets.dart:129`) | `backend/src/parents/parents.controller.spec.ts:9`; `backend/src/identity/identity-FR-012-US-21.8-propagation.spec.ts:146`; `apps/portal/src/tests/pages/parent/ParentHome.test.tsx` | PARTIAL: (a) the actor arrives as path `:parentId` and is compared with the session subject (`backend/src/parents/parents-access-scope.helper.ts:54`), not derived by the server (R15); (b) purposes are not returned; (c) the source is still `student_guardians`, so with the flag off revocation in `learner_relationships` is invisible | R3, R12, R14, R15 |
| G-05 | FR-012 propagation of a relationship change to every disclosure path | `features/feature-21-identity-relationships.md:134` | Guardian (denied party) | `ParentChildGuard` legacy link plus `liveGuardianPath` (`backend/src/common/guards/parent-child.guard.ts:22-39`, `:220-248`). It guards grades, attendance, fees, library and student routes (24+ controllers) | n/a (server boundary) | `backend/src/identity/identity-FR-012-FR-017-FR-022-disclosure-paths.spec.ts:330`; `backend/src/common/guards/parent-child.guard.spec.ts:16` | PARTIAL: two paths still read only legacy links. Class info: `backend/src/parents/parents-access-scope.helper.ts:102-113`. Consent representative check: `backend/src/consents/consent-authority.helper.ts:44-60`. (Attendance notification fan-out already narrows legacy pairs through `narrowGuardianRecipientPairs` with the school scope and `GUARDIAN_PATH_PROJECTION`, `backend/src/attendance/attendance-mark.service.ts:151-166`, so it rechecks live relationships once the flag is on.) Revocation in `learner_relationships` therefore does not reach them | R6, R12, R18 |
| G-06 | Guardian reads a child's attendance | No approved requirement names guardian disclosure of school attendance (gap; see Q-05) | Guardian | `GET /attendance/stats/student/:studentId` `backend/src/attendance/attendance-stats.controller.ts:45`; `GET /attendance/student/:studentId/records` `backend/src/attendance/attendance.controller.ts:71` | `apps/portal/src/pages/parent/ChildAttendance.tsx:25` | `apps/portal/src/tests/pages/parent/ChildAttendance.test.tsx` | PARTIAL: the code exists, but no requirement or projection (`PURPOSE_PROJECTIONS.guardian = ['learner_summary']`, `backend/src/identity/learner-relationship.rules.ts:120`) defines what attendance a guardian may see | R3, R5, R12 |
| G-07 | Guardian reads a child's grades and report card | BP-GRADE-PUBLISH-001 `features/feature-01-academic-publication.md:179`; FR-014 `:209`; US-31.7 `features/feature-31-record-boundaries.md:71` | Guardian | `GET /grades/student/:studentId/card` `backend/src/grades/grades-student-report.controller.ts:85`; `/subject-performance` `:109` | `apps/portal/src/pages/parent/ChildGrades.tsx:20`; `apps/portal/src/pages/parent/ParentGrades.tsx` | `apps/portal/src/tests/pages/parent/ChildGrades.test.tsx`; `ParentGrades.test.tsx` | PARTIAL: the only approved publication audience is staff (R17). A guardian audience needs a new publication-audience decision, which is not in any spec | R5, R12, R17 |
| G-08 | Guardian and teacher messaging | BP-MESSAGE-DIRECT-001 `features/feature-31-record-boundaries.md:122`; BP-COMMS-RECIPIENT-LINK-001 `features/feature-09-communication-moderation.md:87` | Guardian, teacher | `backend/src/messages/conversations-parent-teacher.controller.ts:39`, `:61`, `:70`, `:81` | `apps/portal/src/pages/parent/ParentMessages.tsx:31`; native `/messages` route | `apps/portal/src/tests/pages/parent/ParentMessages.test.tsx` | PARTIAL: the `communication` purpose maps to no requirement (`backend/src/identity/learner-relationship.rules.ts:36`, `communication: null`) and projects nothing (`:125`) | R18, R19 |
| G-09 | Guardian gives or withdraws consent for a learner | BP-BLUEPRINT-0434-CONSENT-001 `features/feature-83-security-privacy-telemetry.md:128-129` | Guardian (representative) | Legacy: `backend/src/parents/parents-consents.controller.ts:47`, `:67`, `:105`, `:126`; `backend/src/parents/parents-consent-batch.controller.ts:42`, `:67`. Target: `POST /consents/scoped` `backend/src/consents/consent-scope.controller.ts:61`, withdraw `:86`, check `:107` | `apps/portal/src/pages/parent/ParentalConsentPage.tsx:36` | `backend/src/consents/consent-scope.fr-007.spec.ts:68`; `backend/src/consents/consent-queued-recheck.fr-008.spec.ts:58`; `backend/src/parents/parents-consent-write-contract.spec.ts:4`; `apps/portal/src/tests/pages/parent/ParentalConsentPage.test.tsx` | PARTIAL: target grants are empty (`consent-scope.capabilities.ts:26-27`); the age basis is UNKNOWN by design (`consent-age-basis.ts:5-8`); the representative check uses legacy links, not the live guardian relationship (`consent-authority.helper.ts:44-60`, against R6) | R6, R13, R16 |
| G-10 | Guardian account: invitation, principal binding and acceptance | BP-INVITATION-ISSUE-001 / ACCEPT-001 / PRINCIPAL-BIND-001 `features/feature-21-identity-relationships.md:141-145` | Guardian (invitee), school administrator | Staff-only `POST /identity/invitations` `backend/src/identity/identity-invitations.controller.ts:78`, accept `:92`. Legacy guardian OTP verification `backend/src/misc/misc-guardian-verify.controller.ts:34`, `:50`, `:83` | `apps/portal/src/pages/identity/IdentityAcceptInvitationPage.tsx` (staff ceremony) | `backend/src/identity/identity-US-21.2-US-21.3-invitation-flow.spec.ts` (staff) | MISSING: OWNER-INVITE-001 limits invitations to staff (R22). There is no guardian invitation, binding or relationship-bound ceremony | R1, R13, R22 |
| G-11 | BP-ACCOUNT-AGE-TRANSITION-001: minor to adult authority | `features/feature-21-identity-relationships.md:77`, `:135` | School administrator, learner | `POST /identity/learners/:id/authority-transition` `backend/src/identity/identity-account.controller.ts:116` | NONE | `backend/src/identity/identity-US-21.1-21.4-21.5-21.6-21.7.spec.ts:49` (server-denied) | PARTIAL: the route exists and is server-denied; the age of adult authority waits on counsel (`features/feature-21-identity-relationships.md:433`) | R11 |

### Payer and sponsor journey

| ID | Requirement | Spec path:line | Actor | Backend operation(s) | Portal / native surface | Existing tests | Status | Rules |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| P-01 | BP-PAYER-LINK-001: establish, narrow or end a payer relationship | `features/feature-21-identity-relationships.md:97`, `:143` | Finance preparer | `POST /relationships` with `purpose=payer` `learner-relationships.controller.ts:65` | NONE (no create screen) | `backend/src/identity/identity-FR-021-FR-024-US-21.9-payer-items.spec.ts:87`; `backend/src/identity/identity-FR-017-FR-018-FR-021-FR-022-FR-024-US-21.9-US-21.10.spec.ts:33` | PARTIAL: empty grants | R4, R7 |
| P-02 | Payer sees and settles only delegated obligations | `features/feature-21-identity-relationships.md:143`; Gherkin `:961-966` | Payer (Gherkin: "a payer who is not a guardian", `:962`) | Per-item view `parentPayerObligationView` `backend/src/parents/parents-live-learners.helper.ts:134-159`, used by `backend/src/financial/financial-child-scope.helper.ts:338-348` and `backend/src/finance/payments-scope.util.ts:181`. Routes: `backend/src/finance/finance-student-fees.controller.ts:44`, `:62`; `backend/src/finance/finance-payments.controller.ts:98`; `backend/src/finance/finance-parent-receipts.controller.ts:41`; `backend/src/finance/finance-documents.controller.ts:73` | `apps/portal/src/pages/parent/ChildFees.tsx:20`; `apps/portal/src/pages/parent/ParentFees.tsx:33` | `apps/portal/src/tests/pages/parent/ChildFees.test.tsx`; `ParentFees.test.tsx`; `identity-FR-021-FR-024-US-21.9-payer-items.spec.ts:87` | PARTIAL: (a) `finance-student-fees.controller.ts:40` applies `ParentChildGuard`, which admits a non-staff caller only as the student or a legacy-linked guardian (`parent-child.guard.ts:128-148`), so a payer who is not a guardian is refused; (b) the portal mapper hard-codes `can_view_fees: true, can_make_payments: true` (`apps/portal/src/lib/api/guardians/parent-links.ts:36`, `:55`, `:60`), which conflicts with purpose separation (presentation only, but it misstates authority); (c) the per-item view is null while the flag is off (`parents-live-learners.helper.ts:142`) | R4, R7, R24 |
| P-03 | Payer statement (US-31.8) | `features/feature-31-record-boundaries.md:80` | Payer | `GET /finance/students/:studentId/statement` `backend/src/finance/finance-students.controller.ts:94` is `@Roles(...FIN_ROLES)` only | NONE for a payer | NONE found for a payer actor | MISSING (payer path) | R4, R7 |
| P-04 | Payer-initiated provider payment (BP-PAYMENT-INITIATE-001) | `features/feature-19-finance-collection.md:67`, `:147` | Payer | Provider routes exist (`backend/src/finance/finance-gateway-payments.controller.ts:44`, `:85`, `:99`; `backend/src/financial/financial.controller.ts:118`) and are kept off: LB-08 lists the payment providers as "Present in code, kept off in the first release" (`LB-08-LEGAL-PRIVACY.md:51-55`) | `apps/portal/src/pages/parent/FeesPaymentDialogs.tsx` | `apps/portal/src/tests/pages/parent/FeesPaymentDialogs.test.tsx` | PARTIAL, and out of the minimum plan: manual settlement is recorded by staff | R2, R24 |
| P-05 | BP-SPONSOR-LINK-001 | `features/feature-21-identity-relationships.md:97`, `:146` | Sponsor | Write through `POST /relationships` (`purpose=sponsor`); projection `sponsorship_proof` `learner-relationship.rules.ts:122` has no read route | NONE | `identity-FR-017-FR-018-FR-021-FR-022-FR-024-US-21.9-US-21.10.spec.ts:33` | PARTIAL (write only, ungranted) | R4, R10 |
| P-06 | BP-PICKUP-LINK-001 | `features/feature-21-identity-relationships.md:107`, `:144` | School staff at release point | Write through `POST /relationships` (`purpose=pickup`); path projection `PICKUP_PATH_PROJECTION` `backend/src/identity/learner-relationship-path-narrowing.helper.ts:45` | NONE | `identity-FR-012-FR-017-FR-022-disclosure-paths.spec.ts:330` | PARTIAL; not needed for the parent portal journey | R8, R13, R23 |
| P-07 | BP-EMERGENCY-CONTACT-LINK-001 | `features/feature-21-identity-relationships.md:107`, `:139` | Emergency contact | Write through `POST /relationships` (`purpose=emergency_contact`); projection `incident_contact_minimum` `learner-relationship.rules.ts:124` | NONE | `identity-FR-017-FR-018-FR-021-FR-022-FR-024-US-21.9-US-21.10.spec.ts:33` | PARTIAL; not needed for the portal journeys | R9, R13 |

### Student (learner) journey

| ID | Requirement | Spec path:line | Actor | Backend operation(s) | Portal / native surface | Existing tests | Status | Rules |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| S-01 | Learner account: invitation, binding and self-context | No atomic requirement (headline fact 3) | Learner | Self mapping by `students.profile_id`: `backend/src/students/students-by-profile.controller.ts:37`, `:69`, `:98`. No learner invitation (R22) | Portal login is shared; native `apps/flutter/lib/core/api/self_scope.dart:40` resolves its own `students.id` | `apps/portal/src/tests/pages/student/StudentHome.test.tsx:98` | MISSING: no requirement and no ceremony | R1, R22 |
| S-02 | Learner reads own grades, attendance, fees and timetable | No atomic requirement; grades additionally blocked by R17 | Learner | Self branch of `ParentChildGuard.isStudentSelf` `backend/src/common/guards/parent-child.guard.ts:194-208` on the same routes as G-06, G-07 and P-02 | `apps/portal/src/pages/student/StudentHome.tsx:44`, `StudentGrades.tsx:34`, `StudentAttendance.tsx:37`, `StudentFees.tsx:39`, `StudentTimetable.tsx:43` (routes `apps/portal/src/routes/student.routes.tsx:35-50`); native `apps/flutter/lib/features/dashboard/screens/student_home_screen.dart` | `apps/portal/src/tests/pages/student/StudentGrades.test.tsx:127`; `StudentTimetable.test.tsx`; `apps/portal/src/tests/lib/api/student-portal.test.ts:27` | PARTIAL: the code works only on role label plus `profile_id`; no requirement defines the learner projection | R1, R17 |
| S-03 | Learner views and submits an assignment (BP-BLUEPRINT-0654-001) | `features/feature-64-lms-assignment-journey.md:27`, `:66` | Enrolled learner | `backend/src/assignments/journey/lms-assignment-journey-learner.controller.ts:50`, `:64`, `:79`, `:93` | `apps/portal/src/pages/student/StudentAssignmentDetail.tsx:25` | `apps/portal/src/tests/pages/student/StudentAssignmentDetail.test.tsx:63` | PARTIAL: LMS capabilities are granted to nobody (R25) | R21, R25 |
| S-04 | Library borrower self-view | `features/feature-23-library.md:257` | Learner borrower | `GET /library/borrowings/student/:studentId` `backend/src/library/library-student.controller.ts:46` (with `ParentChildGuard` `:54`) | `apps/portal/src/pages/student/StudentLibrary.tsx` | `apps/portal/src/tests/pages/student/StudentLibraryGrid.test.tsx` | PARTIAL: not on the minimum path | R1 |
| S-05 | Learner's own consent or assent | `features/feature-83-security-privacy-telemetry.md:128` | Learner | `consent-scope.controller.ts:61`, `:86`, `:107` | NONE | `consent-scope.fr-007.spec.ts:68` | PARTIAL: age basis UNKNOWN, so every grant is refused (`consent-age-basis.ts:5-8`) | R16 |

### Cross-cutting

| ID | Requirement | Spec path:line | Actor | Backend operation(s) | Portal / native surface | Existing tests | Status | Rules |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| X-01 | FR-005: no reachable success path outside the profile; DoD "absent from navigation, OpenAPI discovery and the SDK" | `features/feature-21-identity-relationships.md:127`, `:1339` | All | `ReleaseAdmissionGuard` containment (`backend/src/common/guards/release-admission.guard.ts`); `RelationshipReleaseGate` (`learner-relationships-release.guard.ts:21-34`) | Parent and student routes are mounted unconditionally (`apps/portal/src/routes/index.tsx:89-90`), and the build profile lists only `/departments` (`apps/portal/src/routes/release-profile-routes.ts:22-24`) | `backend/src/identity/identity-FR-005-FR-008.spec.ts`; `backend/src/identity/identity-FR-005-O-21-2-legacy-inventory.spec.ts` | PARTIAL: server denial exists; navigation is not absent | R26 |
| X-02 | ADR-006 leaf scope plus FR-001 explicit predicates on learner-only reads | `docs/architecture/ADR/ADR-006-SCHOOL-AUTHORIZATION-SCOPE.md:41-49`; `features/feature-21-identity-relationships.md:123` | Guardian, learner | `parentReadOrganizationIds` enumerates the tenant's organizations for a self read (`parents-live-learners.helper.ts:44-57`); `ParentChildGuard` lets any caller with a non-learner role through (`parent-child.guard.ts:100-105`) and leaves the decision to the route's own scoping | n/a | `parent-child.guard.spec.ts:16`; `backend/src/guardians/guardians-access-boundary.spec.ts:24` | PARTIAL: R14 sibling-leaf isolation is enforced only on the live-set path (`learner-relationship-live-set.helper.ts:116-120`), not on the legacy link | R14, R15 |

## Behaviours the specifications do not settle (open questions)

Every item below is open. No answer is assumed anywhere in this document.

- **Q-01 Jurisdiction and age of adult authority.** No value exists; counsel is to
  supply it via LB-08 (`features/feature-21-identity-relationships.md:433`). This
  blocks G-09, G-11 and S-05.
- **Q-02 Whether a guardian cohort enters any profile.** LB-04 is OPEN, Option A
  (staff-only) is recommended, and O-21-3 says "Not in release 1"
  (`features/feature-21-identity-relationships.md:458`). P3 has no approved
  profile.
- **Q-03 Custody rule content.** The specs require custody restrictions and
  dispute holds to gate access (R5, R6, R8). They do not define who may record
  a custody restriction, what evidence is required, what a dispute hold
  suspends, or who lifts it.
- **Q-04 Consent purposes and lawful bases for guardian disclosures.** Feature 83
  FR-007 needs "a valid, specific, informed, versioned grant for its purpose,
  field and audience" (R16). No purpose list for guardian or learner portal
  disclosures (grades, attendance, fees, messages) exists, and the specs do not
  say which of them are consent-based and which rest on another lawful basis.
- **Q-05 Guardian projection content.** The guardian purpose projects only
  `learner_summary` (`backend/src/identity/learner-relationship.rules.ts:120`).
  No spec defines which fields `learner_summary` contains, or whether a guardian
  may see attendance, timetable, assignments, conduct or announcements.
- **Q-06 Grade publication audience beyond staff.** R17 limits the first profile
  to staff. No spec states the guardian or learner publication rule (timing,
  withdrawal visibility, report-card issue to a guardian).
- **Q-07 Learner self-access requirement.** No atomic requirement exists for a
  learner portal (headline fact 3). Owner and reviewer decisions are needed on
  whether learners log in at all, from what age, on shared devices, and which
  projections they see.
- **Q-08 Guardian and learner identity ceremony.** OWNER-INVITE-001 is staff-only
  (R22). The specs do not say how a guardian invitation is bound to the verified
  relationship. They also do not say whether the legacy guardian OTP path
  (`misc-guardian-verify.controller.ts:50`) is retired or reused, or what proof of
  guardianship is acceptable (R13 forbids contact equality).
- **Q-09 Grant model.** OWNER-GRANT-001 has not decided which roles hold
  `relationship.*`, `consent.scoped.*` or `lms.assignment.*`. All are empty
  (headline fact 5).
- **Q-10 Payer without a guardian relationship.** The spec requires it (Gherkin
  `features/feature-21-identity-relationships.md:962`). Falsifier 5 at `:1399`
  allows that counsel may forbid it in a jurisdiction. The account model of an
  external payer (invited principal or non-login record) is not specified.
- **Q-11 Revocation propagation bound.** It is a profile threshold that stays
  OPEN (`features/feature-21-identity-relationships.md:374`). LB-33 adopted
  p99 <= 5 s only as a provisional planning target (`:454`).
- **Q-12 Multi-school guardians.** R14 needs one relationship per learner and
  school. The specs do not say whether the guardian self-view shows a merged
  list or requires a school context switch (US-21.6 covers staff only).
- **Q-13 Local staging admission set.** The staging boot policy and manifest
  live outside the repository (`docs/architecture/ADR/ADR-007-SIGNED-RELEASE-AUTHORITY.md:320-321`).
  This measurement cannot see which requirement ids it admits.
- **Q-14 Legacy `student_guardians` retirement.** Rollout steps 5 to 7 are
  specified (`features/feature-21-identity-relationships.md:413`). The specs do
  not say when the flag flips on staging, or who signs off on the dual-read
  comparison (step 4).

## Ordered build plan (smallest set to run the parent and student journeys on local staging)

Preconditions. These are owner and counsel acts, not build steps, and each is
named so that nothing is assumed:

- Synthetic data only (R2).
- A staging-only grant table (Q-09).
- A staging manifest that admits the rows used (Q-13).
- A recorded placeholder age basis for synthetic learners, if S-05 or G-09 is in
  scope (Q-01).

Until these exist, every step below can reach only VERIFIED dark code, not a
runnable journey. Steps are ordered by dependency.

1. **Flip the relationship model on staging (backend, no new operations).** Run
   the staging stack with `BP_FLAG_IDENTITY_RELATIONSHIPS=on`. Complete the
   feature-21 backfill and dual-read comparison (rollout steps 3-4,
   `features/feature-21-identity-relationships.md:413`) on synthetic data.
   This makes G-04 and G-05 read live relationships. Covers G-04, G-05.
2. **Close the two legacy-only disclosure paths.** Route class info
   (`parents-access-scope.helper.ts:102-113`) and the consent representative
   check (`consent-authority.helper.ts:44-60`) through `learnerPathAllowed`.
   Attendance fan-out already narrows through `narrowGuardianRecipientPairs`
   (`attendance-mark.service.ts:151-166`). Covers G-05, G-09 and R6.
3. **Server-derived guardian self-view operation.** Add a `GET` "my learners"
   operation that takes no `:parentId` and returns the live learner set with
   purposes, per leaf. This answers R15 and the screen row at
   `features/feature-21-identity-relationships.md:318`. Keep
   `/parents/:parentId/*` for staff only. Covers G-04.
4. **Guardian invitation bound to a relationship.** Extend the staff invitation
   ceremony with a guardian purpose that binds acceptance to one existing
   `learner_relationships` row (needs Q-08 and an OWNER-INVITE-001 amendment).
   Covers G-10.
5. **Payer read path that does not require a guardian link.** Replace
   `ParentChildGuard` on the fee and receipt reads with a purpose check:
   `payer` gives `delegated_obligations`, `guardian` gives `learner_summary`.
   Remove the hard-coded `can_*: true` mapper in
   `apps/portal/src/lib/api/guardians/parent-links.ts`. Covers P-02 (and P-03 if
   statements are in scope).
6. **Portal relationship create screen.** Add the create form to
   `LearnerRelationshipsPage` (`POST /relationships` already exists).
   Covers G-01.
7. **Parent portal journey (portal, existing screens re-pointed).**
   `ParentHome` uses the step-3 operation; `ChildAttendance` and `ChildFees`
   keep their routes behind the purpose checks from steps 2 and 5. Keep
   `ChildGrades` and `ParentGrades` absent until Q-06 is decided. Add the
   parent routes to `release-profile-routes.ts` as `ABSENT` in release builds
   (X-01). Covers G-04, G-06, P-02, X-01.
8. **Student journey (portal).** This needs Q-07 first. Then: a learner invitation
   purpose (as in step 4), `StudentHome`, `StudentAttendance` and `StudentFees`
   on the existing self paths, and `StudentAssignmentDetail` with staging
   `lms.assignment.*` grants. Keep `StudentGrades` absent until Q-06. Covers
   S-01, S-02, S-03.
9. **Journey proofs on local staging.** Record one browser run per journey:

   - The guardian signs in, sees only live learners, and loses a learner
     immediately after a revoke.
   - A non-guardian payer sees only delegated invoices.
   - A learner sees only their own attendance and fees.
   - A sibling-leaf learner and a cross-tenant learner are refused.

   Use two tenants and two sibling leaves
   (`features/feature-21-identity-relationships.md:1338`).

Deliberately left out of the minimum: P-04 provider payments (kept off by
LB-08), P-05 to P-07 sponsor, pickup and emergency contact, G-08 messaging
(Q-04, R19), G-11 age transition (Q-01) and S-04 library.
