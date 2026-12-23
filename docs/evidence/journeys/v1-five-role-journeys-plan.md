# V1 five role journeys: connection plan

Item 13, plan only. Read at `b197fcd8c6`. No product code changed, no journey
recorded, no journey test run. Nothing is admitted, enabled or activated.

## Verdict

| Journey | Result | First thing that stops it |
| --- | --- | --- |
| 1. Platform operator | NOT CONNECTED | No commercial offer can be created or approved, so no tenant can be activated |
| 2. School administrator | NOT CONNECTED | 402 until activation; then the academic setup chain breaks |
| 3. Teacher | NOT CONNECTED | No product path writes the classes and teaching links that attendance and grades read |
| 4. Finance preparer | NOT CONNECTED | Every finance write is a PENDING register cell in production |
| 5. Finance approver | NOT CONNECTED | No approval screen opens, plus the same PENDING cells |

No step is marked CONNECTED, because the bar needs a test through the real route
or routed screen and this item ran none. "Passes" below means **the check admits
the stored record when read in code**. It is not proof.

## How to read the tables

- `B/` is `backend/src/`. `P/` is `apps/portal/src/`.
- **Screen admission** for an account with grants and no role label is the same
  for every screen: `P/components/RBACRoute.tsx:24-132` calls `canAccessRoute`
  (`P/hooks/useCapabilities/useCapabilities.ts:18-75`), which asks
  `routeAdmittedByGrant`
  (`P/components/navigation/capability-projection/grantRouting.ts:89-101`).
  `nav:N` is line N of
  `P/components/navigation/capability-projection/navOperationBindings.ts`. A
  screen with no line there stays shut.
- **School grant**: an `access_grants` row, written by an administrator's issue
  (`B/auth/role-grants/role-grant-issue.helper.ts:86`) or by invitation
  acceptance (`B/auth/role-grants/role-grant-invitation.ports.ts:72-87`, with
  `profiles.tenant_id` set in
  `B/identity/identity-invitation-accept.helper.ts:278-284`).
- **Operator grant**: a platform-scope `access_grants` row, written by the
  bootstrap command
  (`B/auth/role-grants/platform-operator-bootstrap.helper.ts:125`). That is a
  command, not a product route.
- No operator or invitation path writes `user_roles`. Self sign-up is off
  (`deploy/selfhost/docker-compose.yml:91`). So every `@Roles` route refuses
  these accounts (`B/auth/roles.guard.ts:215-222`).
- Role capabilities: `B/auth/role-grants/first-school-role.catalogue.ts:183-252`.

Results: **passes**, **label** (role label), **source** (refuses everyone),
**screen** (no routed or bound screen), **data** (needs a record nobody can
write).

## Gates every journey meets first

| # | Gate | File and line | Effect |
| --- | --- | --- | --- |
| G1 | `GET /api/v1/me/capabilities` has no release-catalogue entry | `backend/release-catalogue-unmapped.baseline:913`; `B/common/guards/release-operation.guard.ts:100-115` | In a release-restricted runtime (production) the route answers 404, so no grant-only screen opens. `GET /api/v1/users/me/profile` is the same (baseline `:1491`) |
| G2 | The projection needs an installed signed profile or staging manifest | `B/ux-journeys/verified-release-catalogue.adapter.ts:206-227` | Without one, the grant source is deny-all |
| G3 | Subscription must be active for any tenant account | `B/common/guards/subscription.guard.ts:80-169` | 402 on the school routes below, `/me/capabilities` included. None of them carries `@SkipSubscription`. Activation is the only thing that clears it (journey 1, step 5) |

G1 and G2 are release authority. They are owner work and must not be built
around.

## Journey 1: platform operator

Stored record for every step: the operator grant.

| # | Step | Screen | Route | Check (file and line) | Result |
| --- | --- | --- | --- | --- | --- |
| 1 | Sign in with MFA | `/auth` | `POST /auth/web-session/login` | `B/auth/bff-web-session.controller.ts:78-110`; `B/auth/web-ceremonies/mfa-ceremony.controller.ts:78-144` | passes |
| 2 | Read capabilities | all | `GET /me/capabilities` | tenantless branch, `B/ux-journeys/ux-journeys-capabilities.service.ts:102-138` | G1, G2 |
| 3 | Provision the tenant | `/platform-admin/tenants/provisioning` (nav:100) | `POST /platform/tenants/provision` | `B/domain-persistence/tenant-platform-lifecycle.controller.ts:81-84` (step-up guard, `@SkipRoles`) | passes |
| 4 | Invite the first administrator | `/platform-admin/administrator-invitations` (nav:137) | `POST /platform/tenants/:tenantId/administrator-invitations` | `B/identity/platform-administrator-invitations.controller.ts:64-91` | backend passes. The screen asks for `identity.platform_administrator.invitation_issue`, not a `BP-*` id (bar c) |
| 5a | Create and approve the commercial offer | none found bound | commercial offer routes | `B/tenancy-lifecycle/commercial-offer.controller.ts:46-48` (`@Roles`), `:90` `saas.catalog.manage`, `:111` `saas.catalog.approve`; neither is in `B/auth/role-grants/role-grant-module-adapters.ts:22-28` | **label** and **source** |
| 5b | Activate the subscription | `/platform-admin/tenants/:id/lifecycle` (nav:102) | page reads `GET /platform/tenants/:id`, then `POST /platform/tenants/:tenantId/subscriptions` | the read is `@Roles(PLATFORM_ADMIN)`, `B/platform/platform-tenants.controller.ts:93-95`; the page hides its actions on that error, `P/pages/tenancy-lifecycle/platform/PlatformTenantLifecyclePage.tsx:91-94`. The POST itself is grant-checked, `B/tenancy-lifecycle/tenant-subscription-terms.controller.ts:95-96` | **label** (screen's read); **data** (no approved offer) |
| 6 | Restrict or lift | `/platform-admin/tenants/:id/restriction` (nav:101) | `POST /platform/tenants/:tenantId/restrictions` | `B/tenancy-lifecycle/tenant-restriction.controller.ts:47-48` (`RolesGuard`, `@Roles`) runs before the grant check at `:75`; the page's tenant read is the same label route (`P/pages/tenancy-lifecycle/PlatformTenantRestrictionPage.tsx:62,80`) | **label** (both layers) |
| 7 | Search control-plane audit | `/platform-admin/audit-logs/control-plane` (`P/routes/platform.routes.tsx:129`) | `GET /audit/search` | `B/audit/audit-search-authority.guard.ts:56-86` admits the operator grant | backend passes; **screen** (no binding) |
| 8 | End a person's sessions | none for the operator | `POST /security/sessions/:userId/revoke-all` | `B/security/principal-session-revoke.controller.ts:49` takes school grants only, although the catalogue gives the operator `BP-SESSION-REVOKE-001` (`:190`) | **source** for the operator; **screen** |
| 9 | Issue or revoke a platform grant | none bound | `POST /access/role-grants/platform` | `B/auth/role-grants/role-grants.controller.ts:103-104,115-116` | **screen** |
| 10 | Read operational signals | `/platform-admin/signals` (nav:103) | `GET /ops/signals/:journey` | `B/cohort-profiles/ops-signals.controller.ts:93-96` admits the grant. Approving an inventory needs `ops.signal_inventory.approve` (`:76`), which `role-grant-module-adapters.ts:30-34` does not map | screen passes; **source** (no holder can approve an inventory) |

Also label-gated, outside the steps above: the lifecycle timeline
(`B/tenancy-lifecycle/lifecycle-timeline.controller.ts:95-96`), tenant archive
and restore (`tenant-platform-lifecycle.controller.ts:111-113,131-133`) and
trials (`tenant-subscription-terms.controller.ts:125-126`).

Charged offers would also meet `UnconfiguredCollectionEvidence`
(`B/tenancy-lifecycle/tenancy-lifecycle.module.ts:98`).

Activation does move a `pending` tenant to `active`
(`B/tenancy-lifecycle/subscription-entitlement.helper.ts:103-107`).

Existing tests: `apps/portal/e2e/list-a-operator.spec.ts`,
`list-a-platform.spec.ts` (seeded stack; its SQL seed writes `user_roles`,
`deploy/selfhost/seed/synthetic-seed.sql:359`, so they fail bar d);
`P/components/navigation/capability-projection/BP-UX-WORKFLOW-SURFACE-001.operatorJourney.test.tsx`
(mocks the API, so it fails bar b).

## Journey 2: school administrator

Stored record for every step: the school grant written at invitation
acceptance. G3 applies from step 3 on.

| # | Step | Screen | Route | Check (file and line) | Result |
| --- | --- | --- | --- | --- | --- |
| 1 | Accept the invitation | `/accept` | `POST /auth/web-session/setup/complete` | `B/auth/web-ceremonies/recovery-ceremony.controller.ts:103-131` | passes |
| 2 | Sign in with MFA | `/auth` | as operator step 1 | as operator step 1 | passes |
| 3 | Invite and revoke staff | `/identity/invitations` (nav:88) | `POST /identity/invitations`, `.../revoke` | `B/identity/identity-invitations.controller.ts:89,139` | passes |
| 4 | Grant and revoke roles | `/admin/role-grants` (nav:9) | `/access/role-grants` | `B/auth/role-grants/role-grants.controller.ts:80-92` | passes |
| 5 | End a leaver's sessions | same page, `PrincipalSessionRevokePanel` | `POST /security/sessions/:userId/revoke-all` | `B/security/principal-session-revoke.controller.ts:49-50` | passes |
| 6 | Create the academic year | `/admin/academic-years` (`P/routes/admin.routes.tsx:198`) | `POST /academic/calendar-years` | `B/academic-versions/academic-year-create.controller.ts:29-30` | backend passes; **screen** (no binding) |
| 7 | Publish the calendar version | `/academic/calendar-versions` (nav:115) | `/academic/calendars` | `B/academic-versions/academic-calendar-version.controller.ts:54-55` | backend passes. The screen asks for the year's UUID (`CalendarVersionsPage.tsx:127`), which step 6 cannot supply |
| 8 | Level structure | `/settings/locale-policy/level-structures` (nav:116) | `/academic/level-structures` | `B/locale-policy/locale-policy-operations.catalogue.ts:159` (APPLIES; admitted only by a signed release) | G2 |
| 9 | Subjects | `/settings/locale-policy/subjects` (nav:117) | `/academic/subject-versions` | PENDING cells, `locale-policy-operations.catalogue.ts:148,160`; `B/locale-policy/locale-policy-admission.guard.ts:49-63` | **source**: 404 in every runtime |
| 10 | Cohort version | `/academic/cohort-versions` (nav:118) | `/academic/cohorts` | `B/academic-versions/academic-cohort-version.controller.ts:61-62` | passes; needs step 7 |
| 11 | Legacy classes, subjects, grade levels | `/admin/classes` and others | `POST /classes`, `/academic/subjects`, `/academic/grade-levels` | `B/classes/classes.controller.ts:31,35`; `B/academic/subjects-admin.controller.ts:45-59`; `B/academic-grade-levels.controller.ts:45-46`; `B/classes/classes-grade-levels.controller.ts:79-80` | **label** |
| 12 | Staff assignment | `/academic/staff-assignments` (nav:119) | `/academic/assignments` | `B/academic-versions/academic-assignment-version.controller.ts:53-54` | passes, but writes an academic-version assignment, not the `class_subjects` row that steps 17 and journey 3 read |
| 13 | Teaching assignment (`class_subjects`) | none bound | `POST /timetables/assign-teacher` | `B/timetable/timetable-teacher-assignment.controller.ts:30-32` | **screen**; **data** (needs step 11) |
| 14 | Enrolment prerequisite policy | `P/pages/academic/EnrolmentPolicyPanel.tsx` is mounted nowhere | `POST /enrolment-prerequisite-policies`, `/:id/publish` | `B/enrolment-create/enrolment-policy.controller.ts:45-76` | backend passes; **screen** |
| 15 | Onboard learners (one, or a roster batch) | `/students/onboard` (nav:91); `/students/roster-batch` (nav:17) | `/schools/:id/learner-onboarding`; learner batch | `B/learner-onboard/learner-onboard.controller.ts:45-52`; `B/enrollments/learner-batch/learner-batch.controller.ts:61` | single onboarding refuses without step 14 (`B/learner-onboard/learner-onboard.service.ts:93-103`) |
| 16 | Enrol, enrolment batch | no portal screen | `POST /enrolment-memberships`; enrolment batch | `B/enrolment-create/enrolment-create.controller.ts:34-40`; `B/enrollments/enrolment-batch/enrolment-batch.controller.ts:47` | backend passes; **screen** |
| 17 | Define an assessment | `/academic/assessment-definitions` (nav:70) | `POST /academic/assessments` | `B/academic/academic-structure.controller.ts:76`; pickers read `class_subjects`, `class_sections`, `subjects` (`B/academic/assessment-assignments-school.helper.ts:29-85`) | **data** (steps 11 and 13) |
| 18 | Assessment and publication policy | `/academic/assessment-policies` (nav:69) | `/academic/assessment-policies`; `/academic-publication/policy/drafts` | `B/academic/academic-assessment-policy.controller.ts:74,94`; `B/academic-publication/academic-publication-policy.controller.ts:48-94` | passes |
| 19 | Attendance policy | `/attendance/policy` (nav:14) | `/attendance/policies` | `B/attendance/attendance-policy.controller.ts:56,121` | passes |
| 20 | Attendance projections | none bound | projections | `B/attendance/attendance-configured-session.controller.ts:85,107,127` | **screen** |
| 21 | Withdraw a learner | `/academic/enrollments/:enrolmentId/withdraw` (nav:42) | `/enrollments/:id/exit` | `B/enrollments/enrolment-exit.controller.ts:59,82` | passes; needs an enrolment |
| 22 | Approve grades | `/grades/assessment/:id` (nav:30) | review queue and reviews | `B/academic-publication/academic-publication-reads.controller.ts:61`; `...-reviews.controller.ts:85` | **data** (no grades, journey 3) |
| 23 | Publish, correct, withdraw | `/grades/manager` (nav:26) | publication routes | `B/academic-publication/academic-publication-publication.controller.ts:55,82,110` | **data** |
| 24 | View reports | `/principal/reports/projections` (nav:82) | `GET /reports/:projection` | `B/reports/report-projection.controller.ts:45-46,74`; `attendance.daily` is registered (`B/reports/report-projection.definitions.ts:13-14`) and has a version row (`supabase/migrations/20261128200000_report_projection_attendance_daily_version.sql:21`) | passes; rows depend on journey 3. The comment at nav:79-81 is stale |
| 25 | Search school audit | `/admin/audit-search` (nav:21) | `GET /audit/search` | `B/audit/audit-search-snapshot.controller.ts:55,61,86` | passes |

Existing tests: `list-a-identity.spec.ts`, `list-a-learners.spec.ts`,
`list-a-grades.spec.ts`, `list-a-role-boundaries.spec.ts` (seeded stack, same
limit as above; the invited step-up administrator in
`deploy/selfhost/seed/e2e-principals.mjs:5-9` is grant-only, the other accounts
are not); `P/tests/routes/J052-J054.grade-lifecycle-route.test.tsx` and
`P/pages/admin/role-grants/grant-navigation.test.tsx` (mocked, bar b).

## Journey 3: teacher

Stored record for every step: a `teacher` school grant issued by the
administrator. G3 applies.

| # | Step | Screen | Route | Check (file and line) | Result |
| --- | --- | --- | --- | --- | --- |
| 1 | Accept, sign in with MFA | `/accept`, `/auth` | as journey 2 | as journey 2 | passes |
| 2 | Open an attendance session | `/teacher/attendance/configured` (nav:126) | `POST /attendance/configured-sessions` | `B/attendance/attendance-configured-session.controller.ts:57` | check passes; **data**: candidates are legacy `classes` with a current year (`B/attendance/attendance-markable-classes.service.ts:49-101`) |
| 3 | Capture | same screen | same | `B/attendance/attendance-capture-grant.helper.ts:47`; `B/attendance/attendance-class-ownership.helper.ts:62` | **data**: roster is `student_enrollments` joined to `class_sections` (`B/attendance/attendance-configured-session.helper.ts:94-105`) |
| 4 | Commit | same screen | commit | `B/attendance/attendance-configured-commit.controller.ts:55` | **data** |
| 5 | Correct | same screen | correction | `B/attendance/attendance-correction.controller.ts:44` | **data** |
| 6 | Draft grades | `/grades/class-entry` (nav:132) | cohort read and draft | `B/academic-publication/academic-publication-grades.controller.ts:60,83`; teaching authority `B/teacher/teacher-effective-assignment.helper.ts:167` | **data** (journey 2 steps 13 and 17). The screen has no picker: the teacher types an Assessment ID (`P/pages/grades/GradeEntry.tsx:141`) |
| 7 | Submit | same screen | submit | `academic-publication-grades.controller.ts:114` | **data** |

`GET /classes` (`B/classes/classes.controller.ts:46-47`) is label-gated; the
attendance screen catches that failure, so it does not block.

Existing tests: `list-a-attendance.spec.ts`, `list-a-grades.spec.ts` (seeded
stack); `P/tests/pages/attendance/FR-010.BP-ATTENDANCE-CORRECT-001.correction-screen.test.tsx`
(mocked, bar b).

## Journey 4: finance preparer

Stored record for every step: a `finance_preparer` school grant. G3 applies.

"Pending" below: the row has PENDING cells in its applicability register.
Production runs the frozen registers, so it refuses. Outside a
release-restricted runtime only a staging boot policy's signed override admits
(`B/finance-collection/applicability/finance-collection-release-admission.helper.ts:13-16`).

- Collection rows:
  `B/finance-collection/applicability/finance-collection-applicability.register.ts:55-87`,
  refused at `.../finance-collection-applicability.guard.ts:53-66`.
- Adjustment rows:
  `B/finance-adjustments/finance-adjustments-applicability.register.ts:70-79`,
  refused at `B/finance-adjustments/finance-adjustments.catalogue.ts:405-412`.

| # | Step | Screen | Route | Check (file and line) | Result |
| --- | --- | --- | --- | --- | --- |
| 1 | Accept, sign in with MFA | as journey 2 | as journey 2 | as journey 2 | passes |
| 2 | Fee items | `/finance/collection/fee-items` (nav:74) | `/finance/fee-items` | `B/finance-collection/fee-policy/finance-fee-item.controller.ts:58` | **source** (pending); **data**: the scope reads `academic_years` and, when chosen, `grade_levels` (`.../finance-fee-item-rules.helper.ts:57,71`) |
| 3 | Fee policy draft | `/finance/collection/fee-drafts` (nav:54) | fee-policy draft routes | `B/finance/fee-policy-controller.helper.ts:47-66` | **source** (pending) |
| 4 | Issue invoices | `/finance/collection/issue` (nav:55) | `POST /finance/obligation-batches` | `B/finance-collection/obligations/finance-obligation-batch.controller.ts:58` | **source**; **data** (a published policy) |
| 5 | Record a manual settlement | `/finance/adjustments/settlements/new` (nav:56) | `POST /finance/settlements/manual` | `B/finance-adjustments/finance-settlements.controller.ts:50` | **source** |
| 6 | Allocate | `/finance/collection/settlements/:settlementId` (nav:57) | allocations | `B/finance-collection/ledger/ledger-allocation.controller.ts:56` | **source** |
| 7 | Record a reversal | `/finance/collection/reversals` (nav:59) | `/finance/reversals` | `B/finance-collection/ledger/ledger-reversal.controller.ts:60` | **source** |
| 8 | Prepare a correction | `/finance/adjustments/corrections` (nav:58) | `/finance/corrections` | `finance-settlements.controller.ts:77` | **source** |
| 9 | View a statement | `/finance/reports` (`P/routes/finance.routes.tsx:68`) | `GET /finance/students/:studentId/statement` | `B/finance/finance-students.controller.ts:65-117` admits the grant | backend passes; **screen** (no binding) |
| 10 | Ledger report | `/finance/adjustments/reports` (nav:78) | `GET /finance/ledger-reports/settlements` | `B/finance-adjustments/finance-ledger-reports.controller.ts:51` | **source** (pending) |

Existing tests: `list-a-finance.spec.ts`, `list-a-statement.spec.ts`,
`list-a-finance-reports.spec.ts` (seeded stack with labels, bar d); portal
screen tests such as `FeeItemsPage.fr-014` and `AllocationForm.fr-022`
(mocked, bar b).

## Journey 5: finance approver

Stored record for every step: a `finance_approver` school grant. G3 applies.
"Pending" as in journey 4.

The role holds `BP-FEE-POLICY-PUBLISH-001`, `BP-PAYMENT-REVERSAL-001:APPROVE`,
`BP-FIN-CORRECTION-001:APPROVE`, `BP-STATEMENT-VIEW-001` and `BP-FIN-VIEW-001`
(`first-school-role.catalogue.ts:245-251`). Only the last one opens a screen.

| # | Step | Screen | Route | Check (file and line) | Result |
| --- | --- | --- | --- | --- | --- |
| 1 | Accept, sign in with MFA | as journey 2 | as journey 2 | as journey 2 | passes |
| 2 | Publish the fee policy | publish dialog inside `/finance/collection/fee-drafts`, bound to the DRAFT id (nav:54) | publish | `B/finance/fee-policy-controller.helper.ts:84-91`; the draft read admits the publisher (`:73-82`) | **screen**; **source** (pending) |
| 3 | Approve a reversal | `/finance/collection/reversals`, bound to the base id the approver lacks (nav:59) | decision | `ledger-reversal.controller.ts:60` | **screen**; **source** |
| 4 | Approve a correction | child of `/finance/adjustments/corrections`, same problem (nav:58) | approval | `finance-settlements.controller.ts:93` | **screen**; **source** |
| 5 | View a statement | `/finance/reports` | as journey 4 step 9 | as journey 4 step 9 | **screen** |
| 6 | Ledger report | `/finance/adjustments/reports` (nav:78) | as journey 4 step 10 | as journey 4 step 10 | screen opens; **source** (pending) |

Existing tests: the same finance specs, through labelled accounts (bar d).

## Order that unblocks the most

1. Owner: release authority for G1 and G2, then the PENDING cells (locale
   subjects, finance).
2. Operator chain: a grant-based holder for the offer catalogue operations; move
   the tenant read, restriction and offer routes off `@Roles`.
3. Portal: bind the screens marked **screen** (academic year, control-plane
   audit, statement, the three approval screens) and mount the enrolment policy
   panel.
4. School data: decide which records are authoritative for classes, subjects,
   grade levels and teaching links, then give them a grant-gated writer or point
   attendance, grades and fees at the academic-version records.
5. Then write one real-route test per step, with accounts created only by the
   operator chain.

Steps 2 to 4 decide product behaviour (who holds a capability, which record is
authoritative) and need a spec before code.
