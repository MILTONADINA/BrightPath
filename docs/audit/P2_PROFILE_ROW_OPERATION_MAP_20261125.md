# P2 — PROFILE-R1 row → catalogue operation → route map (2026-11-25)

Read-only mapping on branch `feature/w-p2-map-20261125` (base `9a386a125e`,
`origin/dev`). One report file was written; no source file was edited.

## Inputs and method

- **Rows**: the 55 list A rows of the amended profile. The amendment
  `docs/product/pending-bound-edits/FIRST_SCHOOL_PORTAL_V1_AMENDMENT_2026-11-25.patch`
  was read from `origin/docs/profile-r1-receipt-20261120`
  (`git show origin/docs/profile-r1-receipt-20261120:docs/product/pending-bound-edits/FIRST_SCHOOL_PORTAL_V1_AMENDMENT_2026-11-25.patch`),
  applied with `patch -p1` to that branch's
  `docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1.md` in a scratch tree,
  and the renumbered `### A. Proposed ENABLED (55)` table extracted
  (`grep -c '^| [0-9]'` on the patched file returns `55`).
- **Catalogue evaluation, not regex**: `RELEASE_CATALOGUE_ENTRIES` was loaded by
  running node on the entries file through the repository's own evaluator
  (`loadCatalogueEntries` from `scripts/check-release-catalogue.mjs`, which
  transpiles `backend/src/release-catalogue/release-catalogue.entries.ts` and
  evaluates it in an isolated vm context). The load yields **68 entries**,
  matching `node scripts/check-release-catalogue.mjs`:
  `release-catalogue: entries=68 failures=0 catalogue_unmapped_binding_total=3144`.
- **Row → operation join**: an entry maps to a profile row when the row id
  equals the entry's `requirement_id` (no entry lists a `BP-…` profile row in
  its `acceptance_ids` other than via requirement_id). The 54
  `LIST_A_OPERATION_IDS` in
  `backend/src/auth/role-grants/first-school-role.catalogue.ts:25-87` equal
  amended-profile rows 1-54 in order (row 55 is `UNASSIGNED`); rows 47-54 of
  the amended list are the eight owner-added rows.
- **Operation → route**: each entry's `binding` is one exact
  `METHOD /api/v1/<path>` from the same file's `binding:` field; the controller
  path comes from `backend/operation-catalogue.json` (`source` for the matching
  `backend:<binding>` id) and the handler line was located in that controller
  source by its route decorator.

## Result

Only the finance (features 18/19) and academic-publication read-back (feature
39) catalogues exist today. None of the identity, academic-core, attendance,
enrolment, audit, telemetry or ceremony rows has a catalogue entry, so the
global `ReleaseOperationGuard` answers 404 RELEASE.OPERATION.DISABLED for them
in a release-restricted runtime (entries-file header comment, lines 5-11).
The learner-onboarding batch row has one catalogued sibling read
(`enrolment.batch.options.read`, `backend/src/release-catalogue/release-catalogue.entries.ts:1580`,
bound to register row `BP-BLUEPRINT-0472-001`, `backend/src/enrollments/learner-batch/learner-batch.controller.ts:99`),
but the batch contract itself carries no profile-row id — entries.ts:1570-1574
says the profile rows for this batch "are not register rows yet" — so it is
recorded as NONE for row 51.

`controller` = file:line of the route decorator (`@Controller` prefix at the
line shown in parentheses where the decorator is relative).

| # | Profile row | catalogue_operation_id | HTTP binding | controller |
| --- | --- | --- | --- | --- |
| 1 | `BP-TENANT-PROVISION-001` | NONE | — | — |
| 2 | `BP-TENANT-RESTRICT-001` | NONE | — | — |
| 3 | `BP-SAAS-ACTIVATE-001` | NONE | — | — |
| 4 | `BP-PRINCIPAL-BIND-001` | NONE | — | — |
| 5 | `BP-IDENTITY-PASSWORD-001` | NONE | — | — |
| 6 | `BP-IDENTITY-RECOVERY-001` | NONE | — | — |
| 7 | `BP-SESSION-CREATE-001` | NONE | — | — |
| 8 | `BP-SESSION-REFRESH-001` | NONE | — | — |
| 9 | `BP-SESSION-REVOKE-001` | NONE | — | — |
| 10 | `BP-INVITATION-ISSUE-001` | `identity.invitation.issue` | POST /api/v1/identity/invitations | `backend/src/identity/identity-invitations.controller.ts:83` (`@Controller` :71) |
| 11 | `BP-INVITATION-ACCEPT-001` | NOT_MAPPED (see Rows 10-14 below) | — | — |
| 12 | `BP-INVITATION-REVOKE-001` | `identity.invitation.revoke` | POST /api/v1/identity/invitations/:id/revoke | `backend/src/identity/identity-invitations.controller.ts:133` (`@Controller` :71) |
| 13 | `BP-GRANT-ISSUE-001` | `access.role_grant.issue` | POST /api/v1/access/role-grants | `backend/src/auth/role-grants/role-grants.controller.ts:80` (`@Controller` :55) |
| 14 | `BP-GRANT-REVOKE-001` | `access.role_grant.revoke` | POST /api/v1/access/role-grants/:id/revocations | `backend/src/auth/role-grants/role-grants.controller.ts:91` (`@Controller` :55) |
| 15 | `BP-ACADEMIC-CALENDAR-001` | `academic.calendar.draft`; `academic.calendar.publish` | POST /api/v1/academic/calendars · POST /api/v1/academic/calendars/:id/publish | `backend/src/academic-versions/academic-calendar-version.controller.ts:51` · `:99` (`@Controller` :46) |
| 16 | `BP-ACADEMIC-LEVEL-001` | `academic.level_structure.create`; `academic.level_structure.supersede` | POST /api/v1/academic/level-structures · POST /api/v1/academic/level-structures/:id/supersede | `backend/src/locale-policy/locale-policy-level-structure.controller.ts:50` · `:73` (`@Controller` :45) |
| 17 | `BP-ACADEMIC-SUBJECT-001` | `academic.subject.create`; `academic.subject.supersede`; `academic.subject.archive` | POST /api/v1/academic/subject-versions · POST /api/v1/academic/subject-versions/:id/supersede · POST /api/v1/academic/subject-versions/:id/archive | `backend/src/locale-policy/locale-policy-subject.controller.ts:50` · `:71` · `:92` (`@Controller` :45) |
| 18 | `BP-ACADEMIC-COHORT-001` | `academic.cohort.publish`; `academic.cohort.supersede` | POST /api/v1/academic/cohorts · POST /api/v1/academic/cohorts/:cohortKey/supersede | `backend/src/academic-versions/academic-cohort-version.controller.ts:54` · `:64` (`@Controller` :49) |
| 19 | `BP-ACADEMIC-ASSIGNMENT-001` | `academic.assignment.assign`; `academic.assignment.supersede`; `academic.assignment.end` | POST /api/v1/academic/assignments · POST /api/v1/academic/assignments/:assignmentKey/supersede · POST /api/v1/academic/assignments/:assignmentKey/end | `backend/src/academic-versions/academic-assignment-version.controller.ts:61` · `:70` · `:88` (`@Controller` :55) |
| 20 | `BP-ASSESSMENT-POLICY-001` | NOT_MAPPED (see Rows 15-22 below) | — | — |
| 21 | `BP-ENROLMENT-CREATE-001` | `enrolment.membership.create` | POST /api/v1/enrolment-memberships | `backend/src/enrolment-create/enrolment-create.controller.ts:39` (`@Controller` :33) |
| 22 | `BP-PROGRESSION-WITHDRAW-001` | `progression.enrolment.withdraw` | POST /api/v1/enrollments/:id/withdraw | `backend/src/enrollments/enrolment-exit.controller.ts:56` (`@Controller` :51) |
| 23 | `BP-ATTENDANCE-POLICY-001` | `attendance.policy.draft`; `attendance.policy.publish` (see Row 23 correction below) | POST /api/v1/attendance/policies · POST /api/v1/attendance/policies/:id/publish | `backend/src/attendance/attendance-policy.controller.ts:54` · `:118` (`@Controller('attendance/policies')` :48) |
| 24 | `BP-ATTENDANCE-SESSION-001` | `attendance.session.open` | POST /api/v1/attendance/configured-sessions | `backend/src/attendance/attendance-configured-session.controller.ts:56` (`@Controller` :50) |
| 25 | `BP-ATTENDANCE-CAPTURE-001` | NOT_MAPPED (see Rows 23-28 below) | — | — |
| 26 | `BP-ATTENDANCE-COMMIT-001` | `attendance.session.commit` | POST /api/v1/attendance/configured-sessions/:id/commits | `backend/src/attendance/attendance-configured-commit.controller.ts:53` (`@Controller` :47) |
| 27 | `BP-ATTENDANCE-CORRECT-001` | `attendance.mark.correct` | POST /api/v1/attendance/commits/:id/corrections | `backend/src/attendance/attendance-correction.controller.ts:42` (`@Controller` :36) |
| 28 | `BP-ATTENDANCE-PROJECTION-001` | NOT_MAPPED (see Rows 23-28 below) | — | — |
| 29 | `BP-ASSESSMENT-DEFINE-001` | `academic.assessment_definition.define`; `academic.assessment_definition.change` (see Rows (grades) update below) | POST /api/v1/academic/assessments · PUT /api/v1/academic/assessments/:id | `backend/src/academic/academic-structure.controller.ts:71` · `:101` (`@Controller('academic')` :60) |
| 30 | `BP-GRADE-DRAFT-001` | `publication.grade.draft.cohort.read` | GET /api/v1/academic-publication/grades/drafts/:assessmentId/cohort | `backend/src/academic-publication/academic-publication-grades.controller.ts:57` (`@Controller` :48) |
| 31 | `BP-GRADE-SUBMIT-001` | `publication.grade.submit` | POST /api/v1/academic-publication/grades/submissions | `backend/src/academic-publication/academic-publication-grades.controller.ts:110` (`@Controller` :48) |
| 32 | `BP-GRADE-APPROVE-001` | `publication.grade.history.read` | GET /api/v1/academic-publication/grades/history/:learnerId | `backend/src/academic-publication/academic-publication-reads.controller.ts:93` (`@Controller` :46) |
| 33 | `BP-GRADE-PUBLISH-001` | `publication.grade.published.read` | GET /api/v1/academic-publication/grades/published | `backend/src/academic-publication/academic-publication-reads.controller.ts:75` (`@Controller` :46) |
| 34 | `BP-GRADE-CORRECT-001` | `publication.grade.correct` | POST /api/v1/academic-publication/grades/:versionId/corrections | `backend/src/academic-publication/academic-publication-publication.controller.ts:78` (`@Controller` :46) |
| 35 | `BP-GRADE-WITHDRAW-001` | `publication.grade.withdraw` | POST /api/v1/academic-publication/grades/:versionId/withdrawal | `backend/src/academic-publication/academic-publication-publication.controller.ts:102` (`@Controller` :46) |
| 36 | `BP-FEE-ITEM-001` | `finance.fee_item.create`; `finance.fee_item.supersede` | POST /api/v1/finance/fee-items · POST /api/v1/finance/fee-items/:id/supersede | `backend/src/finance-collection/fee-policy/finance-fee-item.controller.ts:68` · `:88` (`@Controller('finance/fee-items')` :57) |
| 37 | `BP-INVOICE-ISSUE-001` | `finance.obligation.batch.create`; `finance.obligation.batch.resume` | POST /api/v1/finance/obligation-batches · POST /api/v1/finance/obligation-batches/:id/resume | `backend/src/finance-collection/obligations/finance-obligation-batch.controller.ts:69` · `:95` (`@Controller('finance/obligation-batches')` :57) |
| 38 | `BP-FIN-MANUAL-SETTLEMENT-001` | `finance.settlement.record_manual`; `finance.settlement.get` | POST /api/v1/finance/settlements/manual · GET /api/v1/finance/settlements/:id | `backend/src/finance-adjustments/finance-settlements.controller.ts:29` · `:42` (`@Controller('finance')` :22) |
| 39 | `BP-PAYMENT-ALLOCATE-001` | `finance.settlement.allocate` | POST /api/v1/finance/settlements/:id/allocations | `backend/src/finance-collection/ledger/ledger-allocation.controller.ts:66` (`@Controller('finance/settlements')` :55) |
| 40 | `BP-FIN-CORRECTION-001` | `finance.correction.prepare`; `finance.correction.approve`; `finance.correction.list`; `finance.correction.get` | POST /api/v1/finance/corrections · POST /api/v1/finance/corrections/:id/approve · GET /api/v1/finance/corrections · GET /api/v1/finance/corrections/:id | `backend/src/finance-adjustments/finance-settlements.controller.ts:54` · `:67`; `backend/src/finance-adjustments/finance-corrections.controller.ts:26` · `:38` (`@Controller('finance')` :22) |
| 41 | `BP-STATEMENT-VIEW-001` | NOT_MAPPED (see Rows (views) update below) | — | — |
| 42 | `BP-FIN-VIEW-001` | `finance.report.view` | GET /api/v1/finance/ledger-reports/:kind | `backend/src/finance-adjustments/finance-ledger-reports.controller.ts:29` (`@Controller('finance')` :22) |
| 43 | `BP-REPORT-VIEW-001` | NOT_MAPPED (see Rows (views) update below) | — | — |
| 44 | `BP-AUDIT-WRITE-001` | NOT_MAPPED (see Rows (views) update below) | — | — |
| 45 | `BP-AUDIT-SEARCH-001` | NOT_MAPPED (see Rows (views) update below) | — | — |
| 46 | `BP-OPS-SIGNAL-001` | NONE | — | — |
| 47 | `BP-PAYMENT-REVERSAL-001` | `finance.reversal.record`; `finance.reversal.decide` | POST /api/v1/finance/reversals · POST /api/v1/finance/reversals/:id/decision | `backend/src/finance-collection/ledger/ledger-reversal.controller.ts:70` · `:95` (`@Controller('finance/reversals')` :59) |
| 48 | `BP-FEE-POLICY-DRAFT-001` | `finance.fee_policy_draft.create`; `finance.fee_policy_draft.revise` | POST /api/v1/finance/fee-policy-drafts · PATCH /api/v1/finance/fee-policy-drafts/:id | `backend/src/finance/finance-fee-policy.controller.ts:47` · `:97` (`@Controller('finance')` :39) |
| 49 | `BP-FEE-POLICY-PUBLISH-001` | `finance.fee_policy.publish` | POST /api/v1/finance/fee-policy-drafts/:id/publish | `backend/src/finance/finance-fee-policy.controller.ts:119` (`@Controller('finance')` :39) |
| 50 | `BP-LEARNER-ONBOARD-001` | NOT_MAPPED (see Rows (views) update below) | — | — |
| 51 | `BP-LEARNER-ONBOARD-BATCH-001` | NOT_MAPPED (see Rows (views) update below; sibling read `enrolment.batch.options.read` is bound to `BP-BLUEPRINT-0472-001`, not this row) | — | — |
| 52 | `BP-IDENTITY-MFA-001` | NOT_MAPPED (see Rows (views) update below) | — | — |
| 53 | `BP-SESSION-ELEVATE-001` | NOT_MAPPED (see Rows (views) update below) | — | — |
| 54 | `BP-CRASH-EVENT-001` | NOT_MAPPED (see Rows (views) update below) | — | — |
| 55 | `UNASSIGNED` | NONE (the amendment forbids inventing its operation ID) | — | — |

## Rows 10-14 update (P2 piece P1, 2026-11-25)

Entries added to `backend/src/release-catalogue/release-catalogue.entries.ts`
(one entry per row, CTO decision OPEN-2; binding form per OPEN-1). All four are
`BUSINESS_HTTP`, `scope_kind: TENANT_SCHOOL_RESOURCE` (execution-registry kind
`SCHOOL`), `ZERO_OR_ONE` / `INTENT_ID`. Proof:
`backend/src/release-catalogue/release-catalogue-rows10-14.spec.ts` (entry
exists, binding equals the handler's compiled route and is present in
`backend/operation-catalogue.json`, and `buildExecutionRegistry` declares the
handler as `executionOperationId(binding)` at `SCHOOL` scope).
`backend/operation-catalogue.json` is a static controller scan and did not
change (`--check` passes).

- Row 10: the handler derives tenant and inviter from the session and the
  school from `req.organizationScope` (`identity-invitation-issuer-context.helper.ts`),
  guarded by `SchoolCapability('BP-INVITATION-ISSUE-001')`. The platform variant
  `POST /api/v1/platform/tenants/:tenantId/administrator-invitations`
  (`identity/platform-administrator-invitations.controller.ts`) also names this
  requirement, but it is a platform-operator act with no session school scope;
  it stays uncatalogued.
- Row 11: NOT_MAPPED. `POST /api/v1/identity/invitations/accept`
  (`identity-invitations.controller.ts:103`) predicates no session tenant or
  school: `tenantId` is `req.user?.tenant_id ?? null` and the hash-bound token
  selects the invitation (`identity-invitation-accept.helper.ts`). ADR-007:723-725
  classes invitation accept as `PRE_PRINCIPAL`, which the installed
  `BUSINESS_HTTP` execution adapter (`scopeKindOf`) cannot model, so a TENANT or
  SCHOOL entry would be false.
- Row 12: the handler predicates `tenant_id` plus
  `requiredOrganizationRecordScopeWhere(ctx.scope)` on `identity_invitations`,
  the store row 10 writes. The feature-96 route `POST /api/v1/invitations/:id/revoke`
  (`onboarding/invitation-revoke.controller.ts`) also cites this requirement but
  revokes `user_invitations_v2` rows under `@Roles` labels, not the invitations
  row 10 issues; it is not catalogued.
- Row 13: `issueRoleGrant` writes one `scope_kind: 'SCHOOL'` grant at the body
  `organization_id`, authorized by `grantorAuthorized` at that tenant and school
  and checked by `assertLeafSchool`. `POST /api/v1/access/role-grants/platform`
  (platform grants) and `POST /api/v1/access/grants` (feature-30 capability
  grants) are separate operations and are not catalogued.
- Row 14: `revokeRoleGrant` reads the grant by `id`, session `tenant_id` and
  `scope_kind: 'SCHOOL'`, then authorizes the grantor at the grant's school.

Status after this update: MAPPED=16 (rows 10, 12, 13, 14 added); row 11 stays
unmapped.

## Rows 15-22 update (P2 piece P1, 2026-11-25; redone under corrected OPEN-2)

All entries sit in `backend/src/release-catalogue/release-catalogue.entries.ts`
in one contiguous block headed
`// ------------- ACADEMIC SETUP AND ENROLMENT (FIRST_SCHOOL_PORTAL_V1 rows 15-22)`.
The separate `release-catalogue.entries-academic.ts` file, its import and its
spread are deleted, so `scripts/check-release-catalogue.mjs` (unchanged) loads
the entries file again.

Rule applied (OPEN-2 as corrected in
`docs/architecture/decisions/P2_CTO_DECISIONS_20261125.md`): each entry maps to
exactly one row; a row has one entry per route that is part of its atomic
effect (PRODUCT_SPEC.md:984-999); each such route must predicate the session
tenant plus one school, otherwise the row stays NOT_MAPPED. One binding per
entry (OPEN-1). Every entry is `BUSINESS_HTTP`, `scope_kind:
TENANT_SCHOOL_RESOURCE` (execution-registry kind `SCHOOL`), `ZERO_OR_ONE` /
`INTENT_ID`, `data_class: TENANT_ACADEMIC_RECORD`. Within a row, a route that
acts on the record a sibling route creates declares that sibling as its one
dependency (as `identity.invitation.revoke` does); no cross-row dependency is
declared. Proof: `backend/src/release-catalogue/release-catalogue-rows15-22.spec.ts`
(the block is contiguous; each row has exactly its listed entries; each entry's
fields; each binding equals the handler's compiled route and is present in
`backend/operation-catalogue.json`; `buildExecutionRegistry` declares each
handler as `executionOperationId(binding)` at `SCHOOL` with the translated
dependencies; no row 20 write handler and no sibling/legacy write is named or
declared). `operation-catalogue.json` is a static controller scan and did not
change (`--check` passes).

- Row 15, 2 entries. `POST /academic/calendars` writes one `draft` calendar
  version and `POST /academic/calendars/:id/publish` publishes it, superseding
  the reviewed published version (`academic-versions/academic-calendar-version.controller.ts:51`, `:99`).
  Both resolve the school with `attendanceSchoolScope` (session tenant, role
  scope, profile school) and predicate `tenant_id` + `organization_id` on every
  version and term read/write (`academic-calendar-version.service.ts`,
  `academic-calendar-publish.helper.ts`); the academic year is a tenant row read
  with an explicit tenant predicate. The legacy unversioned `/academic/terms`
  and `/academic-years` CRUD routes edit in place and are not this row.
- Row 16, 2 entries. Corrects the previous run, which looked only at the legacy
  `POST /academic/grade-levels`. The versioned implementation is
  `POST /academic/level-structures` (create the first version) and
  `POST /academic/level-structures/:id/supersede`
  (`locale-policy/locale-policy-level-structure.controller.ts:50`, `:73`).
  `LocalePolicyCapabilityGuard` sets the scope to the schools where the caller
  holds `academic.level.write`; `assertSchoolInScope` refuses any other school
  and every effect predicates `tenant_id` + `organization_id`
  (`locale-policy-level-structure-effects.helper.ts`). The legacy
  `POST /academic/grade-levels` (no school predicate when `organization_id` is
  omitted) and `POST /classes/grade-levels` stay uncatalogued.
- Row 17, 3 entries: create, supersede and archive
  (`locale-policy/locale-policy-subject.controller.ts:50`, `:71`, `:92`). Archive
  is included because the row's acceptance criterion covers "in-use archive".
  Same guard and predicates as row 16 (`academic.subject.write`). The legacy
  tenant-scoped `/academic/subjects` CRUD is not this row.
- Row 18, 2 entries: `POST /academic/cohorts` and
  `POST /academic/cohorts/:cohortKey/supersede`
  (`academic-versions/academic-cohort-version.controller.ts:54`, `:64`);
  `attendanceSchoolScope` plus `tenant_id` + `organization_id` predicates.
- Row 19, 3 entries: assign `POST /academic/assignments`, change
  `POST /academic/assignments/:assignmentKey/supersede` and remove
  `POST /academic/assignments/:assignmentKey/end`
  (`academic-versions/academic-assignment-version.controller.ts:61`, `:70`, `:88`).
  Supersede is included because the acceptance criterion covers "scope change".
  Guarded by `SchoolCapability('BP-ACADEMIC-ASSIGNMENT-001')`; tenant + school
  predicates on every version read/write. `POST /imports/staff/assign-class-teacher`
  and `POST /timetables/assign-teacher` reuse the same capability but write
  class-section/class-subject teacher columns, not assignment versions; they
  are not catalogued (finding: two uncatalogued writes under this row's grant).
- Row 20 NOT_MAPPED. Two complete, separate implementations exist:
  `POST /academic/assessment-policies` (+ `/:id/supersede`,
  `academic/academic-assessment-policy.controller.ts:70`, `:90`) writes
  `assessment_policy_versions`, and `POST /academic-publication/policy/drafts`
  (+ `/drafts/:id/sign`, `academic-publication/academic-publication-policy.controller.ts:67`, `:83`)
  writes `academic_publication_policies`, which the grade review queue reads
  (`academic-publication/grade-review-queue.helper.ts`). Both predicate tenant
  and school. Cataloguing both would give the row two authoritative policy
  stores; choosing one is a product/register decision (open question).
- Row 21 (unchanged): `EnrolmentCreateService.create` checks that the caller's
  `BP-ENROLMENT-CREATE-001` school grants cover the body `organization_id`.
  It then reads the policy, learner, cohort version and prerequisite at that
  tenant and school, and writes one `enrolment_memberships` row under an
  intent lock, consuming the prerequisite once. The plan's candidate
  `POST /academic/enrollment` writes `enrollment_history` under `@Roles` labels,
  with no period, cohort version, prerequisite or intent id. It is not this row and
  is not catalogued. `POST /enrolment-prerequisites` and
  `POST /enrolment-prerequisite-policies` (+ `/:id/publish`) are prerequisites of
  this row with no profile row of their own. They are not catalogued, so in a
  release-restricted runtime a membership can be created only against a
  prerequisite and policy written some other way.
- Row 22 (unchanged): `resolveEnrolmentExitCtx` reads the enrolment by path `id`, session
  `tenant_id` and `requiredOrganizationRecordScopeWhere(actor.scope)`, then
  `scopeCoversOrganization`. The guards are `SchoolCapability('BP-PROGRESSION-WITHDRAW-001')`
  and `EnrollmentWriteScopeGuard`. The legacy `POST /academic/enrollment/exit`
  (`misc/misc-enrollment-history.controller.ts:64`, `@Roles` labels) is not
  catalogued. Finding: the withdrawal closes `student_enrollments` (the table
  attendance rosters read), not the `enrolment_memberships` rows that row 21
  creates. A membership created through row 21 therefore cannot be ended
  through row 22, and the entry declares no dependency on row 21.

Finding (module admission, outside this slice's paths): a catalogue entry does
not make rows 16 and 17 servable. `LocalePolicyAdmissionGuard` runs first on
every locale-policy route and refuses unless `operationAdmitted(id)`, and every
row of `locale-policy/locale-policy-operations.catalogue.ts` is
`admitted: false` (its applicability cells 5 and 6 are also `PENDING`). Row 20's
feature-02 routes had the same kind of second gate (an empty
`FIRST_SCHOOL_PORTAL_V1_ADMITTED_ACADEMIC_OPERATIONS` set). Superseded
2026-12-17/18 (INV-AUTHZ-190): that set is deleted; in a release-restricted
runtime `AcademicCatalogueOperationGuard` and the locale-policy guard admit only
on the ADR-007 decision for the request's own route, and the PENDING cells
(`academic/academic-structure-applicability.ts`, the locale catalogue) remain
deny-only.

The previous tooling finding is closed: with the separate file gone,
`node scripts/check-release-catalogue.mjs` answers
`release-catalogue: entries=86 failures=0 catalogue_unmapped_binding_total=3126`.

Status after this update: MAPPED=23 (rows 15-19 added; 21, 22 kept); row 20 is
NOT_MAPPED.

## Rows 23-28 update (attendance, P2 piece P1, 2026-11-25)

Entries added to `backend/src/release-catalogue/release-catalogue.entries.ts`
in the contiguous block `// ------------- ATTENDANCE (FIRST_SCHOOL_PORTAL_V1 rows 23-28)`
(one entry per row, CTO decision OPEN-2; binding form per OPEN-1). All three
are `BUSINESS_HTTP`, `scope_kind: TENANT_SCHOOL_RESOURCE` (execution-registry
kind `SCHOOL`), `ZERO_OR_ONE` / `INTENT_ID`. Each handler passes the session
tenant (`requestTenantId`) and the caller's school capability grants to its
service, which resolves the cohort's school through
`resolveGrantedAttendanceCohort` (`backend/src/attendance/attendance-grant-cohort.helper.ts`)
inside that tenant. Proof:
`backend/src/release-catalogue/release-catalogue-rows23-28.spec.ts` (entry
exists, binding equals the handler's compiled route and is present in
`backend/operation-catalogue.json`, `buildExecutionRegistry` declares the
handler as `executionOperationId(binding)` at `SCHOOL` scope, dependencies
translate to binding ids, and the NOT_MAPPED rows have no entry).
`backend/operation-catalogue.json` is a static controller scan and did not
change (`--check` passes). The FR-007 pinned id map gained the three ids.

- Row 23: NOT_MAPPED. The policy effect needs two routes: `POST /api/v1/attendance/policies`
  drafts a version and `POST /api/v1/attendance/policies/:id/publish` publishes
  it (`attendance/attendance-policy.controller.ts`); no single route performs
  the row's effect.
- Row 24: `attendance.session.open` opens one configured session for a cohort
  and day (`SchoolCapability('BP-ATTENDANCE-SESSION-001')`). The list/get/roster
  reads on the same controller are capability-gated by
  `BP-ATTENDANCE-PROJECTION-001` and are not catalogued.
- Row 25: NOT_MAPPED. No configured-session capture route exists; marks travel
  only in the row 26 commit body. No route is invented for it.
- Row 26: `attendance.session.commit` commits one complete configured session
  (`SchoolCapability('BP-ATTENDANCE-COMMIT-001')`); depends on row 24.
- Row 27: `attendance.mark.correct` appends one reasoned correction of a
  committed mark (`SchoolCapability('BP-ATTENDANCE-CORRECT-001')`); depends on
  row 26.
- Row 28: NOT_MAPPED. The two projection reads
  (`GET /api/v1/attendance/projections/learners/:studentId/courses`,
  `GET /api/v1/attendance/projections/cohorts/:cohortId/learners`,
  `record-boundaries/attendance-projections/attendance-projections.controller.ts`)
  are `@Roles` label gated and held by no role (OWNER-GRANT-001); no single
  route implements the row.

Status after this update: MAPPED=19 (rows 24, 26, 27 added); rows 23, 25, 28
stay unmapped. (Row 23 was later mapped; see the correction below.)

## Row 23 correction (attendance policy, OPEN-2 as corrected, 2026-11-25)

What was wrong: the Rows 23-28 update recorded row 23 as NOT_MAPPED because
its effect needs two routes. That followed the first OPEN-2 wording ("one
catalogue entry per requirement row"), which was read as one route per row.
The corrected decision
(`docs/architecture/decisions/P2_CTO_DECISIONS_20261125.md`, OPEN-2) says each
entry maps to exactly one row and a row may have several entries when its
atomic effect spans several routes, as finance rows 36-40 already do.

Row 23 now has two `BUSINESS_HTTP` entries, both `requirement_id:
BP-ATTENDANCE-POLICY-001`, `scope_kind: TENANT_SCHOOL_RESOURCE` (registry kind
`SCHOOL`), `ZERO_OR_ONE` / `INTENT_ID`, with the register acceptance set
`BP-ATTENDANCE-POLICY-AC-001`, `BP-BLUEPRINT-0053-R02-AC-001`,
`BP-BLUEPRINT-0518-R01-AC-001`, `BP-BLUEPRINT-0529-R01-AC-001`
(`docs/product/PRODUCT_REQUIREMENT_REGISTER.csv`):

- `attendance.policy.draft` = `POST /api/v1/attendance/policies`
  (`createDraft`, `attendance-policy.controller.ts:54`).
- `attendance.policy.publish` = `POST /api/v1/attendance/policies/:id/publish`
  (`publish`, `attendance-policy.controller.ts:118`); depends on
  `attendance.policy.draft`.

Both handlers carry `SchoolCapability('BP-ATTENDANCE-POLICY-001')` and pass
the session tenant and role scope to `AttendancePolicyService`, which resolves
one school through `attendanceSchoolScope` and predicates `tenant_id` plus
`organization_id` on the policy row. Publish also carries
`@WorkflowTransition('ATTENDANCE_POLICY_PUBLISH')`; no catalogue entry uses a
workflow-transition gate name, so none was invented and both entries use the
same gate list as `attendance.session.open`. The policy reads
(`GET /api/v1/attendance/policies`, `GET /api/v1/attendance/policies/current`)
are also gated by `BP-ATTENDANCE-PROJECTION-001` and stay uncatalogued.

Proof: `backend/src/release-catalogue/release-catalogue-rows23-28.spec.ts`
asserts both bindings against the compiled handler routes and
`backend/operation-catalogue.json`, both scopes, that the execution registry
declares both handlers at `SCHOOL` scope with publish depending on draft, and
that rows 25 and 28 still have no entry. The FR-007 pinned id map gained the
two ids.

Status after this correction: MAPPED=20 (row 23 added); rows 25 and 28 stay
unmapped.

## Rows (grades) update (rows 29, 31, 34, 35; P2 piece P1, 2026-11-25)

Entries added to `backend/src/release-catalogue/release-catalogue.entries.ts`
in the contiguous block
`// ------------- GRADES (FIRST_SCHOOL_PORTAL_V1 rows 29, 31, 34, 35)`, placed
after the attendance block. Each entry maps to exactly one row (OPEN-2 as
corrected) and carries one `METHOD /api/v1/<path>` binding present in
`backend/operation-catalogue.json` (OPEN-1). All five are `BUSINESS_HTTP`,
`scope_kind: TENANT_SCHOOL_RESOURCE` (execution-registry kind `SCHOOL`),
`data_class: TENANT_ACADEMIC_RECORD`, `ZERO_OR_ONE` / `INTENT_ID`, with each
row's acceptance set copied from `docs/product/PRODUCT_REQUIREMENT_REGISTER.csv`.
Gate names are reused from the file (`release-applicability`,
`supabase-session`, `school-capability`, `tenant-school-predicate`,
`intent-idempotency`, `manifest-admission`); none was invented. No
cross-row dependency is declared.

- Row 29 `BP-ASSESSMENT-DEFINE-001`, 2 entries.
  `academic.assessment_definition.define` = `POST /api/v1/academic/assessments`
  (`define`, `academic/academic-structure.controller.ts:71`) and
  `academic.assessment_definition.change` = `PUT /api/v1/academic/assessments/:id`
  (`change`, `:101`), which writes version N+1 and keeps N; change depends on
  define. Both carry `SchoolCapability('BP-ASSESSMENT-DEFINE-001')` (:76, :107)
  and pass the session tenant and `req.organizationScope`. Define calls
  `lockSchoolRow` (`academic/academic-structure.helper.ts:442-454`:
  `assertSchoolInScope` on the body `organization_id`, then a row lock on
  `organizations` with `tenant_id`), and every later read/write passes tenant
  plus that school (`academic/assessment-definition-define.helper.ts:53-138`).
  Change loads the definition by `id` + `tenant_id`, refuses unless the
  caller scope covers its school (`academic/assessment-definition-persistence.helper.ts:55-67`)
  and locks that school (`academic/assessment-definition-change.helper.ts:50-51`).
  The ids reuse the module's own `@AcademicCatalogueOperation` ids. The
  definition reads and preview (`GET /academic/assessments`,
  `GET /academic/assessments/:id/versions`, `POST /academic/assessments/:id/preview`,
  `academic/academic-assessment-read.controller.ts`) are not catalogued.
- Row 31 `BP-GRADE-SUBMIT-001`: `publication.grade.submit` =
  `POST /api/v1/academic-publication/grades/submissions` (`submit`,
  `academic-publication/academic-publication-grades.controller.ts:110`,
  `SchoolCapability` :111). `admitAcademicOperation`
  (`academic-publication/academic-publication-actor.helper.ts:49-93`) reads the
  caller's current grants inside the session tenant, resolves one school among
  the granted schools and refuses a tenant mismatch; `GradeSubmissionService.submit`
  loads the assessment, roster and every version with `tenant_id` +
  `organization_id` (`grade-target.helper.ts:63-75`, `grade-version-store.helper.ts:15-20`).
- Row 34 `BP-GRADE-CORRECT-001`: `publication.grade.correct` =
  `POST /api/v1/academic-publication/grades/:versionId/corrections` (`correct`,
  `academic-publication/academic-publication-publication.controller.ts:78`,
  `SchoolCapability` :79). Same actor admission; the version is loaded by `id`
  plus `versionScope` (`grade-version-store.helper.ts:30-40`) before the
  correction is appended (`grade-correction.service.ts:32-80`).
- Row 35 `BP-GRADE-WITHDRAW-001`: `publication.grade.withdraw` =
  `POST /api/v1/academic-publication/grades/:versionId/withdrawal` (`withdraw`,
  `academic-publication-publication.controller.ts:102`, `SchoolCapability`
  :103). Same admission; `GradePublicationService.withdraw` loads the version
  and its publication with `versionScope` (`grade-publication.service.ts:118-148`).
- Not catalogued: the legacy `POST /api/v1/grades/:id/revisions`,
  `POST /api/v1/grades/:id/revisions/:revisionId/decision` and
  `GET /api/v1/grades/:id/revisions` (`grades/grades-revision.controller.ts:53`,
  `:93`, `:76`) also cite rows 34 and 35, but they are `@Roles` label gated,
  take only the session tenant (the school is copied from the grade, not
  checked against a caller school grant) and write `grade_revisions`, not the
  `grade_versions` store the feature-01 routes use.

Finding (module admission, outside this slice's paths): a catalogue entry does
not make row 29 servable. `AcademicCatalogueOperationGuard` runs first on both
routes. It then admitted only the (since deleted) empty
`FIRST_SCHOOL_PORTAL_V1_ADMITTED_ACADEMIC_OPERATIONS` set; since INV-AUTHZ-190 it
admits, in a release-restricted runtime, only on the ADR-007 decision for the
request's own route, and the row's PENDING register cells stay deny-only
(`academic/academic-structure-applicability.ts`). Rows 31, 34 and 35 have no such second
gate: `ACADEMIC_PUBLICATION_PROFILE_DENIED` names only the bulk operations.

Test fixture change: `release-catalogue-startup.spec.ts` builds one fixture
controller per catalogued binding from a method-to-decorator map that had no
`PUT`; row 29's `PUT` binding is the first catalogued `PUT`, so `Put` was
added to that map. No assertion changed.

Proof: `backend/src/release-catalogue/release-catalogue-rows-grades.spec.ts`
(the block is contiguous; each row has exactly its listed entries; each
entry's fields; each binding equals the handler's compiled route and is in
`backend/operation-catalogue.json`; `buildExecutionRegistry` declares each
handler as `executionOperationId(binding)` at `SCHOOL` with the translated
dependency; the legacy revision routes and the definition reads/preview are
not named or declared). The FR-007 pinned id map gained the five ids.
`node scripts/check-release-catalogue.mjs` answers
`release-catalogue: entries=96 failures=0 catalogue_unmapped_binding_total=3116`.
`operation-catalogue.json` did not change (`--check` passes).

Status after this update: rows 29, 31, 34 and 35 are mapped (4 rows, 5
entries).

## Rows (views) update (P2 piece P1, 2026-11-25)

Rows 41, 43, 44, 45, 50, 51, 52, 53 and 54. Rule applied (P2 CTO decisions
OPEN-1 and OPEN-2 as corrected): a route is mapped only when its handler
predicates the session tenant AND one school (a `SchoolCapability` guard or an
explicit school check in the service); a pre-principal or platform-scoped route
is not `TENANT_SCHOOL_RESOURCE`. No row qualifies, so no entry was added. The
block `// ------------- VIEWS (FIRST_SCHOOL_PORTAL_V1 rows 41, 43, 44, 45, 50, 51, 52, 53, 54)`
in `backend/src/release-catalogue/release-catalogue.entries.ts` records each
reason and holds no entry. Proof:
`backend/src/release-catalogue/release-catalogue-rows-views.spec.ts`. It checks
that the block exists and holds no entry, and that no entry names any of the nine
rows. It checks that each candidate route is a real compiled route present in
`backend/operation-catalogue.json`, that no entry binds it, and that the
execution registry declares none of the candidate handlers. It also pins the
source fact behind each reason below. The FR-007 pinned id map is unchanged
(no new id), with a comment pointing at the views spec.
`scripts/check-release-catalogue.mjs` is unchanged.

- Row 41 `BP-STATEMENT-VIEW-001`: NOT_MAPPED. Both candidates are role-label
  gated. `GET /api/v1/finance/statements/:studentId`
  (`record-boundaries/finance/statement-cohort.controller.ts:57`, `@Roles` :58,
  `@UseGuards(SupabaseGuard, RolesGuard)` :53) and
  `GET /api/v1/finance/students/:studentId/statement`
  (`finance/finance-students.controller.ts:94`, `@Roles` :95, `@Controller('finance')` :38)
  pass the RolesGuard role scope to `getStudentStatementSnapshot`. A role row with
  `organization_id` null makes that scope `tenantWide`
  (`common/organization-scope.helper.ts:87-90`), and `invoiceOrganizationWhere`
  then returns tenant relations only, with no school predicate
  (`finance/finance-organization-scope.helper.ts:607-608`). There is no
  `SchoolCapability` guard. The plan also leaves the binding choice between
  the two routes open (`P2_RUNTIME_PLAN_20261125.md` §5, "register binding
  choice for rows ... 41").
- Row 43 `BP-REPORT-VIEW-001`: NOT_MAPPED. `GET /api/v1/reports/:projection`
  (`reports/report-projection.controller.ts:41`, `@Roles` :43) is role-label
  gated. Its capability input is `grantedTenantIsolationCapabilities()`
  (:63), which returns `[]` for every caller
  (`common/capabilities/tenant-isolation.capabilities.ts:36-38`,
  OWNER-GRANT-001), so `ReportProjectionService.view` answers 404 for every
  request (`reports/report-projection.service.ts:65`). The projection also spans
  every school in the caller scope (network projection,
  `report-projection.service.ts:73-77`), not one school.
- Row 44 `BP-AUDIT-WRITE-001`: NOT_MAPPED (OPEN-4). No route performs the audit
  write. The fact is written inside each protected mutation's own transaction
  (`audit/integrity/audit-fact-writer.helper.ts:137`; e.g.
  `departments/departments.service.ts:54`), and the role catalogue lists it as no
  role capability and no system effect
  (`auth/role-grants/first-school-role.catalogue.ts:143-146`).
- Row 45 `BP-AUDIT-SEARCH-001`: NOT_MAPPED. `GET /api/v1/audit/search` and
  `POST /api/v1/audit/search/snapshots`
  (`audit/audit-search-snapshot.controller.ts:59`, `:84`; `@SchoolCapability`
  :61, :86) are guarded by `AuditSearchAuthorityGuard` (:55). That guard admits
  the school lane through `SchoolCapabilityGuard` only when the session has a
  tenant (`audit/audit-search-authority.guard.ts:56`). A tenantless principal
  with a live PLATFORM operator grant gets the operator lane, with no school
  scope (:67-86), on the same binding. `platform_operator` holds
  `BP-AUDIT-SEARCH-001` (`first-school-role.catalogue.ts:178`), and the service
  then writes `scope_kind: 'PLATFORM_CONTROL_PLANE'` with `tenant_id` null
  (`audit/audit-search-snapshot.service.ts:99-100`). One entry for that binding
  cannot truthfully declare `TENANT_SCHOOL_RESOURCE`.
- Row 50 `BP-LEARNER-ONBOARD-001`: NOT_MAPPED. The route would qualify on
  scope: `POST /api/v1/schools/:organizationId/learner-onboarding`
  (`learner-onboard/learner-onboard.controller.ts:50`,
  `@SchoolCapability('BP-LEARNER-ONBOARD-001')` :52, guard :46) is re-checked
  in the service (`learner-onboard/learner-onboard.service.ts:63`), and every
  query predicates `tenant_id` + `organization_id`. The blocker was that the
  row was not a register row. PR #753 adds the register row
  (`BP-LEARNER-ONBOARD-AC-001`, FULL_SCOPE_PROPOSAL_UNAPPROVED, cells PENDING).
  The row stays NOT_MAPPED because `docs/product/PRODUCT_SPEC.md` states no
  acceptance text for that id, and the two blind classifications (A2, B) are
  not yet reconciled (delegated advisor decision 2026-11-25). No acceptance
  is invented.
- Row 51 `BP-LEARNER-ONBOARD-BATCH-001`: NOT_MAPPED, for the same reason. The
  batch routes (`enrollments/learner-batch/learner-batch.controller.ts`,
  `@Controller('enrollments/batches')` :59, class-level
  `@SchoolCapability(LEARNER_BATCH_CAPABILITY)` :61) are school-scoped, but
  its own acceptance (`BP-LEARNER-ONBOARD-BATCH-AC-001`, register row added in
  PR #753) has no PRODUCT_SPEC.md text and is not yet classified.
- Row 52 `BP-IDENTITY-MFA-001`: NOT_MAPPED. The MFA routes are principal
  ceremonies on the caller's own BFF session, not tenant/school resources:
  `POST /api/v1/auth/web-session/mfa/{enroll,replace,verify}`
  (`auth/web-ceremonies/mfa-ceremony.controller.ts:66`, `:84`, `:102`,
  `@BffRoute('principal')` :67, :85, :103),
  `GET …/mfa/factors` and `POST …/mfa/challenge`
  (`auth/web-ceremonies/bff-mfa-challenge.controller.ts:61`, `:79`), and the
  `/auth/mfa/*` ceremony controller (`auth-ceremonies/mfa-ceremony.controller.ts:62-64`,
  `@CeremonyOperation('BP-IDENTITY-MFA-001')`). None carries a school
  predicate, and no role holds the row (`first-school-role.catalogue.ts:143-146`).
- Row 53 `BP-SESSION-ELEVATE-001`: NOT_MAPPED. `POST /api/v1/auth/web-session/elevate`
  (`auth/web-ceremonies/elevation-ceremony.controller.ts:48`,
  `@BffRoute('principal')` :49) is a purpose-bound step-up on the caller's own
  session, with no tenant or school predicate, and no role holds it.
- Row 54 `BP-CRASH-EVENT-001`: NOT_MAPPED. No crash route exists. The nearest,
  `POST /api/v1/logs/errors` (`logs/logs.controller.ts:56`), is `@Public()` (:57,
  pre-principal, auth optional) with no school predicate. It writes
  `error_logs` by session tenant only, or only logs to the console when there is
  no tenant (:83-85). The row's crash diagnostic is a backend emission
  (`privacy-rights/crash-diagnostic.helper.ts`, `common/monitoring/sentry.service.ts`),
  not a route.

Open questions raised here: (1) register rows and acceptance ids for rows 50
and 51, which would make both catalogable; (2) whether audit search should split
its operator lane onto a separate binding (row 45); (3) a grant source for
report capabilities (row 43, OWNER-GRANT-001); (4) the row 41 binding choice and
a school-capability guard for it.

Status after this update: no row added; rows 41, 43, 44, 45, 50, 51, 52, 53 and
54 are NOT_MAPPED.

## Summary

MAPPED=12 UNMAPPED=BP-TENANT-PROVISION-001,BP-TENANT-RESTRICT-001,BP-SAAS-ACTIVATE-001,BP-PRINCIPAL-BIND-001,BP-IDENTITY-PASSWORD-001,BP-IDENTITY-RECOVERY-001,BP-SESSION-CREATE-001,BP-SESSION-REFRESH-001,BP-SESSION-REVOKE-001,BP-INVITATION-ISSUE-001,BP-INVITATION-ACCEPT-001,BP-INVITATION-REVOKE-001,BP-GRANT-ISSUE-001,BP-GRANT-REVOKE-001,BP-ACADEMIC-CALENDAR-001,BP-ACADEMIC-LEVEL-001,BP-ACADEMIC-SUBJECT-001,BP-ACADEMIC-COHORT-001,BP-ACADEMIC-ASSIGNMENT-001,BP-ASSESSMENT-POLICY-001,BP-ENROLMENT-CREATE-001,BP-PROGRESSION-WITHDRAW-001,BP-ATTENDANCE-POLICY-001,BP-ATTENDANCE-SESSION-001,BP-ATTENDANCE-CAPTURE-001,BP-ATTENDANCE-COMMIT-001,BP-ATTENDANCE-CORRECT-001,BP-ATTENDANCE-PROJECTION-001,BP-ASSESSMENT-DEFINE-001,BP-GRADE-SUBMIT-001,BP-GRADE-CORRECT-001,BP-GRADE-WITHDRAW-001,BP-STATEMENT-VIEW-001,BP-REPORT-VIEW-001,BP-AUDIT-WRITE-001,BP-AUDIT-SEARCH-001,BP-OPS-SIGNAL-001,BP-LEARNER-ONBOARD-001,BP-LEARNER-ONBOARD-BATCH-001,BP-IDENTITY-MFA-001,BP-SESSION-ELEVATE-001,BP-CRASH-EVENT-001,UNASSIGNED

12 of 55 amended rows map; 43 do not. The 20 mapped catalogue entries carry 20
distinct HTTP bindings, and every one of those bindings is present in the
generated route inventory `backend/operation-catalogue.json` (the build check
reports `failures=0`, which is exactly the UNRECOGNIZED_BINDING condition being
empty). The BFF session operations, health and release-control entries all
carry `requirement_id: BP-RELEASE-TCB-001` / `BP-RELEASE-OPERATIONS-001`, not a
profile row id, so they contribute no mapped rows here — consistent with
`docs/audit/P2_ABSENCE_MEASUREMENT_20261125.md` §1.2 (the "catalogue" candidate
is 68 entries) and §1.3 (ceremony routes are not catalogued).

## Commands run

```
git show origin/docs/profile-r1-receipt-20261120:docs/product/pending-bound-edits/FIRST_SCHOOL_PORTAL_V1_AMENDMENT_2026-11-25.patch
patch -p1 < docs/product/pending-bound-edits/FIRST_SCHOOL_PORTAL_V1_AMENDMENT_2026-11-25.patch   # scratch tree
grep -c '^| [0-9]' docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1.md                        # → 55
node --input-type=module -e "… loadCatalogueEntries('backend/src/release-catalogue/release-catalogue.entries.ts') …"
  # → PROFILE_ROWS=55 / MAPPED=12 UNMAPPED=43 / UNMAPPED_IDS=…
node scripts/check-release-catalogue.mjs
  # → release-catalogue: entries=68 failures=0 catalogue_unmapped_binding_total=3144 …
grep -n "@Controller\|@Get(\|@Post(\|@Patch(" <10 controller files>                                # decorator lines
```
