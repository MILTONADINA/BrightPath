disproved: 6
ready: 7
needs_owner: 42
needs_architecture: 143
waits: 5

# Sorted proposed jobs (PARTIAL)

Static source evidence only. Existing audit artifacts are preserved. All jobs occur exactly once. Ready means bounded implementation or evidence work, not release admission. Unchecked writer rows make their engineering buckets provisional; those are NOT confirmed product gaps. Test-only fixtures refute literal no-writer but do not create a product lifecycle. Running dependencies are task-supplied names, not independently observed scheduler state.

## Ready — first-school rows first

### J045 — Trace portal reachability for AttendanceCommitReadController_committed

Group: ready; confidence: source-and-spec-confirmed; rows: BP-ATTENDANCE-CORRECT-001.
The missing UI call is confirmed and existing spec/controller defines the actor, scope and versioned transition. Build work only: no activation or production authorization.
Action: Wire the existing committed-register read into the configured attendance correction view, preserving capability gating and cursor paging; no new creator or authority.
- docs/evidence/unbuilt-product-audit-20261221/jobs.json:1312 — "title": "Trace portal reachability for AttendanceCommitReadController_committed",
- backend/src/attendance/attendance-commit-read.controller.ts:50 — @Get(':id/commit')
- features/feature-31-record-boundaries.md:104 — - **FR-010** (BP-ATTENDANCE-CORRECT-001): A correction MUST append one authorized, reasoned version superseding a committed aggregate; prior version and provenance remain immutable and a stale or concurrent correction, removed authority, notice/appeal or lost response yields one correction outcome with no timed undo and no in-place overwrite.
- features/feature-31-record-boundaries.md:202 — | **Roles** | Teachers act only within current assignments; school administrators configure; finance preparer and approver are separate principals; exam officer exists only if LB-07 says so; learners and guardians (when enabled) read only their own via relationships. Role labels grant nothing (feature 30). |
- backend/src/attendance/attendance-commit-read.controller.ts:50 — @Get(':id/commit')
- backend/src/attendance/attendance-commit-read.controller.ts:51 — @SchoolCapability('BP-ATTENDANCE-CORRECT-001', 'BP-ATTENDANCE-PROJECTION-001')

### J046 — Trace portal reachability for AcademicCohortVersionController_supersede

Group: ready; confidence: source-and-spec-confirmed; rows: BP-ACADEMIC-COHORT-001.
The missing UI call is confirmed and existing spec/controller defines the actor, scope and versioned transition. Build work only: no activation or production authorization.
Action: Add the missing supersede action to the existing cohort page using the existing scoped immutable-version endpoint.
- docs/evidence/unbuilt-product-audit-20261221/jobs.json:1342 — "title": "Trace portal reachability for AcademicCohortVersionController_supersede",
- backend/src/academic-versions/academic-cohort-version.controller.ts:86 — @Post(':cohortKey/supersede')
- features/feature-31-record-boundaries.md:99 — - **FR-005** (BP-ACADEMIC-COHORT-001): A class/cohort MUST be created or superseded in exactly one academic period with a valid level and capacity; period, level, capacity, sibling-school and concurrent-change cases MUST NOT create an invalid or cross-scope cohort.
- features/feature-31-record-boundaries.md:202 — | **Roles** | Teachers act only within current assignments; school administrators configure; finance preparer and approver are separate principals; exam officer exists only if LB-07 says so; learners and guardians (when enabled) read only their own via relationships. Role labels grant nothing (feature 30). |
- backend/src/academic-versions/academic-cohort-version.controller.ts:62 — @SchoolCapability('BP-ACADEMIC-COHORT-001')
- backend/src/academic-versions/academic-cohort-version.controller.ts:86 — @Post(':cohortKey/supersede')

### J047 — Trace portal reachability for AcademicAssignmentVersionController_supersede

Group: ready; confidence: source-and-spec-confirmed; rows: BP-ACADEMIC-ASSIGNMENT-001.
The missing UI call is confirmed and existing spec/controller defines the actor, scope and versioned transition. Build work only: no activation or production authorization.
Action: Wire reviewed assignment supersession for the already-defined school-administrator capability; retain original versions and intent identity.
- docs/evidence/unbuilt-product-audit-20261221/jobs.json:1372 — "title": "Trace portal reachability for AcademicAssignmentVersionController_supersede",
- backend/src/academic-versions/academic-assignment-version.controller.ts:75 — @Post(':assignmentKey/supersede')
- features/feature-31-record-boundaries.md:95 — - **FR-001** (BP-ACADEMIC-ASSIGNMENT-001): Assigning or removing a staff member for one subject/cohort/period purpose MUST revalidate every dependent write (grade save, attendance commit) against the current assignment; overlap, stale employment, scope change, removal and concurrent assignment MUST NOT rewrite prior work.
- features/feature-31-record-boundaries.md:96 — - **FR-002** (BP-ACADEMIC-ASSIGNMENT-001): A teacher acting after assignment expiry, or a payer requesting pickup or clinical data, MUST be denied; support access needs its own time-bound approval and alert; moving an assignment across leaf schools with only source authority MUST be refused.
- features/feature-31-record-boundaries.md:202 — | **Roles** | Teachers act only within current assignments; school administrators configure; finance preparer and approver are separate principals; exam officer exists only if LB-07 says so; learners and guardians (when enabled) read only their own via relationships. Role labels grant nothing (feature 30). |
- backend/src/academic-versions/academic-assignment-version.controller.ts:54 — @SchoolCapability('BP-ACADEMIC-ASSIGNMENT-001')
- backend/src/academic-versions/academic-assignment-version.controller.ts:75 — @Post(':assignmentKey/supersede')

### J048 — Trace portal reachability for AcademicAssignmentVersionController_end

Group: ready; confidence: source-and-spec-confirmed; rows: BP-ACADEMIC-ASSIGNMENT-001.
The missing UI call is confirmed and existing spec/controller defines the actor, scope and versioned transition. Build work only: no activation or production authorization.
Action: Wire the existing assignment end transition with the reviewed base version and school capability; no new public operation.
- docs/evidence/unbuilt-product-audit-20261221/jobs.json:1402 — "title": "Trace portal reachability for AcademicAssignmentVersionController_end",
- backend/src/academic-versions/academic-assignment-version.controller.ts:93 — @Post(':assignmentKey/end')
- features/feature-31-record-boundaries.md:95 — - **FR-001** (BP-ACADEMIC-ASSIGNMENT-001): Assigning or removing a staff member for one subject/cohort/period purpose MUST revalidate every dependent write (grade save, attendance commit) against the current assignment; overlap, stale employment, scope change, removal and concurrent assignment MUST NOT rewrite prior work.
- features/feature-31-record-boundaries.md:96 — - **FR-002** (BP-ACADEMIC-ASSIGNMENT-001): A teacher acting after assignment expiry, or a payer requesting pickup or clinical data, MUST be denied; support access needs its own time-bound approval and alert; moving an assignment across leaf schools with only source authority MUST be refused.
- features/feature-31-record-boundaries.md:202 — | **Roles** | Teachers act only within current assignments; school administrators configure; finance preparer and approver are separate principals; exam officer exists only if LB-07 says so; learners and guardians (when enabled) read only their own via relationships. Role labels grant nothing (feature 30). |
- backend/src/academic-versions/academic-assignment-version.controller.ts:54 — @SchoolCapability('BP-ACADEMIC-ASSIGNMENT-001')
- backend/src/academic-versions/academic-assignment-version.controller.ts:93 — @Post(':assignmentKey/end')

### J049 — Trace portal reachability for LocalePolicyLevelStructureController_supersede

Group: ready; confidence: source-and-spec-confirmed; rows: BP-ACADEMIC-LEVEL-001.
The missing UI call is confirmed and existing spec/controller defines the actor, scope and versioned transition. Build work only: no activation or production authorization.
Action: Wire the existing effective-dated level-structure supersession for school configuration authority; retain prior references and use the existing DTO and intent header.
- docs/evidence/unbuilt-product-audit-20261221/jobs.json:1432 — "title": "Trace portal reachability for LocalePolicyLevelStructureController_supersede",
- backend/src/locale-policy/locale-policy-level-structure.controller.ts:75 — @Post(':id/supersede')
- features/feature-24-locale-policy.md:84 — - **FR-012** (BP-ACADEMIC-LEVEL-001): the system MUST ensure that create/supersede one approved school grade/level structure. Acceptance obligations: [BP-ACADEMIC-LEVEL-AC-001] institution-type mismatch, cross-school reuse and in-use change cannot corrupt current memberships or historical labels. [BP-BLUEPRINT-0351-R01-AC-001] CBC, KCSE, WAEC and term examples do not configure an unrelated tertiary/TVET institution; each schema/version and accreditor contract is explicitly selected and independently admitted.
- features/feature-24-locale-policy.md:104 — - ACADEMIC-LEVEL and ACADEMIC-SUBJECT are list A rows 16 and 17 of FIRST_SCHOOL_PORTAL_V1 (proposed ENABLED, policy values from LB-07-ACADEMIC: levels and subjects are entered by the school's administrators from the school's own calendar and curriculum; no scale, weight or rounding is invented). BP-RIGHTS-INTAKE-001 and BP-RIGHTS-ERASE-001 are list B and disabled by LB-08-RIGHTS-INCIDENT (manual, through the school as controller, conditional on counsel accepting that). BP-SAFEGUARDING-DOMAIN-BOUNDARY-001 is not listed and the safeguarding domains are not collected in V1.
- features/feature-24-locale-policy.md:169 — | Create / supersede level structure | `POST /academic/level-structures`, `POST /academic/level-structures/:id/supersede` | Effective-dated versions within the school's institution type | `academic.level.write` for the leaf; in-use check inside the transaction | `ZERO_OR_ONE` |
- backend/src/locale-policy/locale-policy-level-structure.controller.ts:75 — @Post(':id/supersede')
- backend/src/locale-policy/locale-policy-level-structure.controller.ts:77 — 'LOCALE_LEVEL_STRUCTURE_SUPERSEDE',

### J050 — Trace portal reachability for LocalePolicySubjectController_supersede

Group: ready; confidence: source-and-spec-confirmed; rows: BP-ACADEMIC-SUBJECT-001.
The missing UI call is confirmed and existing spec/controller defines the actor, scope and versioned transition. Build work only: no activation or production authorization.
Action: Wire subject-version supersession for school configuration authority using the existing subject-versions endpoint, not legacy tenant-only subjects; retain prior references.
- docs/evidence/unbuilt-product-audit-20261221/jobs.json:1462 — "title": "Trace portal reachability for LocalePolicySubjectController_supersede",
- backend/src/locale-policy/locale-policy-subject.controller.ts:72 — @Post(':id/supersede')
- features/feature-24-locale-policy.md:85 — - **FR-013** (BP-ACADEMIC-SUBJECT-001): the system MUST ensure that create/supersede one school subject definition. Acceptance obligations: [BP-ACADEMIC-SUBJECT-AC-001] duplicate code/name, curriculum-version change and in-use archive preserve referenced history and school scope. [BP-BLUEPRINT-0351-R02-AC-001] CBC, KCSE, WAEC and term examples do not configure an unrelated tertiary/TVET institution; each schema/version and accreditor contract is explicitly selected and independently admitted.
- features/feature-24-locale-policy.md:104 — - ACADEMIC-LEVEL and ACADEMIC-SUBJECT are list A rows 16 and 17 of FIRST_SCHOOL_PORTAL_V1 (proposed ENABLED, policy values from LB-07-ACADEMIC: levels and subjects are entered by the school's administrators from the school's own calendar and curriculum; no scale, weight or rounding is invented). BP-RIGHTS-INTAKE-001 and BP-RIGHTS-ERASE-001 are list B and disabled by LB-08-RIGHTS-INCIDENT (manual, through the school as controller, conditional on counsel accepting that). BP-SAFEGUARDING-DOMAIN-BOUNDARY-001 is not listed and the safeguarding domains are not collected in V1.
- features/feature-24-locale-policy.md:171 — | Create / supersede / archive subject | `POST /academic/subjects`, `POST /academic/subjects/:id/supersede`, `POST /academic/subjects/:id/archive` | Subject definitions scoped to the leaf | `academic.subject.write`; code normalised and unique per leaf | `ZERO_OR_ONE` |
- backend/src/locale-policy/locale-policy-subject.controller.ts:72 — @Post(':id/supersede')
- backend/src/locale-policy/locale-policy-subject.controller.ts:74 — 'LOCALE_SUBJECT_SUPERSEDE',

### J007 — Repair stale route/call census evidence before dispatching speculative builds

Group: ready; confidence: authorized evidence-only work; rows: unassigned.
Evidence repair, not a product build or an authority decision; this task is executing that scope.
Action: Use this follow-up for the full route/screen recheck; finish the explicitly unchecked writer semantics before builder dispatch.
- docs/evidence/unbuilt-product-audit-20261221/jobs.json:192 — "title": "Repair stale route/call census evidence before dispatching speculative builds",
- docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md:13561 — ### INV-VERIFY-013 — A fix MUST address the class, not the instance
- AGENTS.md:1 — # BrightPath — AI & Contributor Operating Rules

## disproved

### J044 — Trace portal reachability for AttendanceCorrectionController_correct

Group: disproved; confidence: source-confirmed; rows: BP-ATTENDANCE-CORRECT-001.
The name-only alleged screen gap is refuted by the existing component/wrapper transport chain; no duplicate UI is required.
- docs/evidence/unbuilt-product-audit-20261221/jobs.json:1282 — "title": "Trace portal reachability for AttendanceCorrectionController_correct",
- apps/portal/src/pages/attendance/correction/AttendanceMarkCorrection.tsx:58 — <CorrectWithReason
- apps/portal/src/pages/attendance/correction/AttendanceMarkCorrection.tsx:12 — import { CorrectWithReason, type CorrectionHttp, type CorrectionSubmitResult } from '@/components/corrections';
- apps/portal/src/pages/attendance/correction/attendanceCorrectionPayload.ts:20 — export const ATTENDANCE_CORRECTION_AGGREGATE = 'attendance/commits';
- apps/portal/src/components/corrections/correctionClient.ts:38 — return `/${aggregate}/${encodeURIComponent(recordId)}/corrections`;
- apps/portal/src/components/corrections/correctionClient.ts:75 — const res = await http.post(path, correctionBody(request), {

### J051 — Trace portal reachability for AcademicPublicationReviewsController_decide

Group: disproved; confidence: source-confirmed; rows: BP-GRADE-APPROVE-001.
The name-only alleged screen gap is refuted by the existing component/wrapper transport chain; no duplicate UI is required.
- docs/evidence/unbuilt-product-audit-20261221/jobs.json:1492 — "title": "Trace portal reachability for AcademicPublicationReviewsController_decide",
- apps/portal/src/components/grades/lifecycle-review/ApprovalDecisionForm.tsx:45 — await decideGradeVersion(versionId, {
- apps/portal/src/lib/api/academic-publication/grade-reviews.ts:242 — return postReview(versionId, 'decision', {
- apps/portal/src/lib/api/academic-publication/grade-reviews.ts:204 — backendApi.post<GradeVersionView>(
- apps/portal/src/lib/api/academic-publication/grade-reviews.ts:205 — `${BASE}/${encodeURIComponent(versionId)}/${action}`,

### J052 — Trace portal reachability for AcademicPublicationPublicationController_publish

Group: disproved; confidence: source-confirmed; rows: BP-GRADE-PUBLISH-001.
The name-only alleged screen gap is refuted by the existing component/wrapper transport chain; no duplicate UI is required.
- docs/evidence/unbuilt-product-audit-20261221/jobs.json:1522 — "title": "Trace portal reachability for AcademicPublicationPublicationController_publish",
- apps/portal/src/lib/api/academic-publication/grade-publication.ts:141 — const { data } = await backendApi.post<GradeVersionView>(

### J053 — Trace portal reachability for AcademicPublicationPublicationController_correct

Group: disproved; confidence: source-confirmed; rows: BP-GRADE-CORRECT-001.
The name-only alleged screen gap is refuted by the existing component/wrapper transport chain; no duplicate UI is required.
- docs/evidence/unbuilt-product-audit-20261221/jobs.json:1552 — "title": "Trace portal reachability for AcademicPublicationPublicationController_correct",
- apps/portal/src/lib/api/academic-publication/grade-publication.ts:154 — const { data } = await backendApi.post<GradeVersionView>(

### J054 — Trace portal reachability for AcademicPublicationPublicationController_withdraw

Group: disproved; confidence: source-confirmed; rows: BP-GRADE-WITHDRAW-001.
The name-only alleged screen gap is refuted by the existing component/wrapper transport chain; no duplicate UI is required.
- docs/evidence/unbuilt-product-audit-20261221/jobs.json:1582 — "title": "Trace portal reachability for AcademicPublicationPublicationController_withdraw",
- apps/portal/src/lib/api/academic-publication/grade-publication.ts:167 — const { data } = await backendApi.post<GradeVersionView>(

### J171 — Supply the governed ux_evidence_records lifecycle

Group: disproved; confidence: source-confirmed; rows: unassigned.
An existing non-test release-evidence tooling producer refutes the alleged absent lifecycle writer; this does not prove a populated database or valid release evidence.
- docs/evidence/unbuilt-product-audit-20261221/jobs.json:5018 — "title": "Supply the governed ux_evidence_records lifecycle",
- backend/src/common/guards/release-evidence-reader.provider.ts:118 — const journeys = await this.prisma.ux_evidence_records.findMany({
- scripts/release-evidence/record-ux-evidence.mjs:109 — `INSERT INTO public.ux_evidence_records

## needs_owner

### J005 — Authorize commercial offer drafting and independent approval

Group: needs_owner; confidence: provisional; rows: BP-SAAS-CATALOG-001, BP-SAAS-ACTIVATE-001.
An authority, legal/data policy or product activation choice cannot be supplied by an engineering default.
One question: Is an operator-only commercial-offer prerequisite ceremony admitted, and which separate principals may draft and independently approve it?
- docs/evidence/unbuilt-product-audit-20261221/jobs.json:131 — "title": "Authorize commercial offer drafting and independent approval",

### J008 — Resolve deferred mean-score and transcript-request product scope

Group: needs_owner; confidence: provisional; rows: BP-REPORT-VIEW-001, BP-REPORT-CARD-ISSUE-001.
An authority, legal/data policy or product activation choice cannot be supplied by an engineering default.
One question: Should the deferred mean-score and transcript-request product be enabled, reused through existing registrar journeys, or retired?
- docs/evidence/unbuilt-product-audit-20261221/jobs.json:218 — "title": "Resolve deferred mean-score and transcript-request product scope",

### J009 — Create purpose-bound communication audiences and members

Group: needs_owner; confidence: provisional; rows: BP-COMMS-PROVIDER-CHANNEL-001.
An authority, legal/data policy or product activation choice cannot be supplied by an engineering default.
One question: Which later communication profile and audience-authoring authority are approved for the purpose-bound dispatch audience?
- docs/evidence/unbuilt-product-audit-20261221/jobs.json:250 — "title": "Create purpose-bound communication audiences and members",

### J010 — Add signed school quiet-hours policy authoring

Group: needs_owner; confidence: provisional; rows: BP-COMMS-PROVIDER-CHANNEL-001.
An authority, legal/data policy or product activation choice cannot be supplied by an engineering default.
One question: Which competent school authority may sign the communication quiet-hours policy in the proposed later profile?
- docs/evidence/unbuilt-product-audit-20261221/jobs.json:280 — "title": "Add signed school quiet-hours policy authoring",

### J011 — Provide approved authority for research.ethics.approve

Group: needs_owner; confidence: provisional; rows: unassigned.
An authority, legal/data policy or product activation choice cannot be supplied by an engineering default.
One question: Which exact principals, scope and delegation/revocation ceremony are approved for research.ethics.approve outside the current closed first-school grants?
- docs/evidence/unbuilt-product-audit-20261221/jobs.json:310 — "title": "Provide approved authority for research.ethics.approve",
- backend/src/university/university-research-capability.service.ts:32 — const grants = await this.prisma.research_capability_grants.findMany({

### J012 — Provide approved authority for research.supervisor.assign

Group: needs_owner; confidence: provisional; rows: unassigned.
An authority, legal/data policy or product activation choice cannot be supplied by an engineering default.
One question: Which exact principals, scope and delegation/revocation ceremony are approved for research.supervisor.assign outside the current closed first-school grants?
- docs/evidence/unbuilt-product-audit-20261221/jobs.json:338 — "title": "Provide approved authority for research.supervisor.assign",
- backend/src/university/university-research-capability.service.ts:32 — const grants = await this.prisma.research_capability_grants.findMany({

### J013 — Provide approved authority for research.result.issue

Group: needs_owner; confidence: provisional; rows: unassigned.
An authority, legal/data policy or product activation choice cannot be supplied by an engineering default.
One question: Which exact principals, scope and delegation/revocation ceremony are approved for research.result.issue outside the current closed first-school grants?
- docs/evidence/unbuilt-product-audit-20261221/jobs.json:366 — "title": "Provide approved authority for research.result.issue",
- backend/src/university/university-research-capability.service.ts:32 — const grants = await this.prisma.research_capability_grants.findMany({

### J014 — Provide approved authority for research.examiner.appoint

Group: needs_owner; confidence: provisional; rows: unassigned.
An authority, legal/data policy or product activation choice cannot be supplied by an engineering default.
One question: Which exact principals, scope and delegation/revocation ceremony are approved for research.examiner.appoint outside the current closed first-school grants?
- docs/evidence/unbuilt-product-audit-20261221/jobs.json:394 — "title": "Provide approved authority for research.examiner.appoint",
- backend/src/university/university-research-capability.service.ts:32 — const grants = await this.prisma.research_capability_grants.findMany({

### J015 — Provide approved authority for research.grant.issue

Group: needs_owner; confidence: provisional; rows: unassigned.
An authority, legal/data policy or product activation choice cannot be supplied by an engineering default.
One question: Which exact principals, scope and delegation/revocation ceremony are approved for research.grant.issue outside the current closed first-school grants?
- docs/evidence/unbuilt-product-audit-20261221/jobs.json:422 — "title": "Provide approved authority for research.grant.issue",
- backend/src/university/university-research-capability.service.ts:32 — const grants = await this.prisma.research_capability_grants.findMany({

### J023 — Provide approved authority for profile.claims.read

Group: needs_owner; confidence: provisional; rows: unassigned.
An authority, legal/data policy or product activation choice cannot be supplied by an engineering default.
One question: Which exact principals, scope and delegation/revocation ceremony are approved for profile.claims.read outside the current closed first-school grants?
- docs/evidence/unbuilt-product-audit-20261221/jobs.json:650 — "title": "Provide approved authority for profile.claims.read",
- backend/src/auth/role-grants/role-grant-module-adapters.ts:195 — if (!operation) return Promise.resolve(false);

### J024 — Provide approved authority for profile.claims.check

Group: needs_owner; confidence: provisional; rows: unassigned.
An authority, legal/data policy or product activation choice cannot be supplied by an engineering default.
One question: Which exact principals, scope and delegation/revocation ceremony are approved for profile.claims.check outside the current closed first-school grants?
- docs/evidence/unbuilt-product-audit-20261221/jobs.json:679 — "title": "Provide approved authority for profile.claims.check",
- backend/src/auth/role-grants/role-grant-module-adapters.ts:195 — if (!operation) return Promise.resolve(false);

### J025 — Provide approved authority for profile.budget.record

Group: needs_owner; confidence: provisional; rows: unassigned.
An authority, legal/data policy or product activation choice cannot be supplied by an engineering default.
One question: Which exact principals, scope and delegation/revocation ceremony are approved for profile.budget.record outside the current closed first-school grants?
- docs/evidence/unbuilt-product-audit-20261221/jobs.json:708 — "title": "Provide approved authority for profile.budget.record",
- backend/src/auth/role-grants/role-grant-module-adapters.ts:195 — if (!operation) return Promise.resolve(false);

### J026 — Provide approved authority for profile.locale.admit

Group: needs_owner; confidence: provisional; rows: unassigned.
An authority, legal/data policy or product activation choice cannot be supplied by an engineering default.
One question: Which exact principals, scope and delegation/revocation ceremony are approved for profile.locale.admit outside the current closed first-school grants?
- docs/evidence/unbuilt-product-audit-20261221/jobs.json:737 — "title": "Provide approved authority for profile.locale.admit",
- backend/src/auth/role-grants/role-grant-module-adapters.ts:195 — if (!operation) return Promise.resolve(false);

### J027 — Provide approved authority for ops.signal_inventory.approve

Group: needs_owner; confidence: provisional; rows: unassigned.
An authority, legal/data policy or product activation choice cannot be supplied by an engineering default.
One question: Which exact principals, scope and delegation/revocation ceremony are approved for ops.signal_inventory.approve outside the current closed first-school grants?
- docs/evidence/unbuilt-product-audit-20261221/jobs.json:766 — "title": "Provide approved authority for ops.signal_inventory.approve",
- backend/src/auth/role-grants/role-grant-module-adapters.ts:195 — if (!operation) return Promise.resolve(false);

### J028 — Provide approved authority for release.manifest.admit

Group: needs_owner; confidence: provisional; rows: unassigned.
An authority, legal/data policy or product activation choice cannot be supplied by an engineering default.
One question: Which exact principals, scope and delegation/revocation ceremony are approved for release.manifest.admit outside the current closed first-school grants?
- docs/evidence/unbuilt-product-audit-20261221/jobs.json:795 — "title": "Provide approved authority for release.manifest.admit",
- backend/src/auth/role-grants/role-grant-module-adapters.ts:195 — if (!operation) return Promise.resolve(false);

### J029 — Provide approved authority for release.manifest.transition

Group: needs_owner; confidence: provisional; rows: unassigned.
An authority, legal/data policy or product activation choice cannot be supplied by an engineering default.
One question: Which exact principals, scope and delegation/revocation ceremony are approved for release.manifest.transition outside the current closed first-school grants?
- docs/evidence/unbuilt-product-audit-20261221/jobs.json:824 — "title": "Provide approved authority for release.manifest.transition",
- backend/src/auth/role-grants/role-grant-module-adapters.ts:195 — if (!operation) return Promise.resolve(false);

### J030 — Provide approved authority for release.manifest.read

Group: needs_owner; confidence: provisional; rows: unassigned.
An authority, legal/data policy or product activation choice cannot be supplied by an engineering default.
One question: Which exact principals, scope and delegation/revocation ceremony are approved for release.manifest.read outside the current closed first-school grants?
- docs/evidence/unbuilt-product-audit-20261221/jobs.json:853 — "title": "Provide approved authority for release.manifest.read",
- backend/src/auth/role-grants/role-grant-module-adapters.ts:195 — if (!operation) return Promise.resolve(false);

### J031 — Provide approved authority for release.cohort.read

Group: needs_owner; confidence: provisional; rows: unassigned.
An authority, legal/data policy or product activation choice cannot be supplied by an engineering default.
One question: Which exact principals, scope and delegation/revocation ceremony are approved for release.cohort.read outside the current closed first-school grants?
- docs/evidence/unbuilt-product-audit-20261221/jobs.json:882 — "title": "Provide approved authority for release.cohort.read",
- backend/src/auth/role-grants/role-grant-module-adapters.ts:195 — if (!operation) return Promise.resolve(false);

### J032 — Provide approved authority for saas.trial.start

Group: needs_owner; confidence: provisional; rows: BP-SAAS-TRIAL-001.
An authority, legal/data policy or product activation choice cannot be supplied by an engineering default.
One question: Which exact principals, scope and delegation/revocation ceremony are approved for saas.trial.start outside the current closed first-school grants?
- docs/evidence/unbuilt-product-audit-20261221/jobs.json:911 — "title": "Provide approved authority for saas.trial.start",
- backend/src/auth/role-grants/role-grant-module-adapters.ts:180 — if (!operation) return Promise.resolve(false);

### J033 — Provide approved authority for school.rename

Group: needs_owner; confidence: provisional; rows: BP-SCHOOL-RENAME-001.
An authority, legal/data policy or product activation choice cannot be supplied by an engineering default.
One question: Which exact principals, scope and delegation/revocation ceremony are approved for school.rename outside the current closed first-school grants?
- docs/evidence/unbuilt-product-audit-20261221/jobs.json:942 — "title": "Provide approved authority for school.rename",
- backend/src/auth/role-grants/role-grant-module-adapters.ts:180 — if (!operation) return Promise.resolve(false);

### J034 — Provide approved authority for saas.suspend

Group: needs_owner; confidence: provisional; rows: BP-SAAS-SUSPEND-001.
An authority, legal/data policy or product activation choice cannot be supplied by an engineering default.
One question: Which exact principals, scope and delegation/revocation ceremony are approved for saas.suspend outside the current closed first-school grants?
- docs/evidence/unbuilt-product-audit-20261221/jobs.json:973 — "title": "Provide approved authority for saas.suspend",
- backend/src/auth/role-grants/role-grant-module-adapters.ts:180 — if (!operation) return Promise.resolve(false);

### J035 — Provide approved authority for tenant.cancel

Group: needs_owner; confidence: provisional; rows: BP-TENANT-CANCEL-001.
An authority, legal/data policy or product activation choice cannot be supplied by an engineering default.
One question: Which exact principals, scope and delegation/revocation ceremony are approved for tenant.cancel outside the current closed first-school grants?
- docs/evidence/unbuilt-product-audit-20261221/jobs.json:1004 — "title": "Provide approved authority for tenant.cancel",
- backend/src/auth/role-grants/role-grant-module-adapters.ts:180 — if (!operation) return Promise.resolve(false);

### J036 — Provide approved authority for tenant.lifecycle.read

Group: needs_owner; confidence: provisional; rows: unassigned.
An authority, legal/data policy or product activation choice cannot be supplied by an engineering default.
One question: Which exact principals, scope and delegation/revocation ceremony are approved for tenant.lifecycle.read outside the current closed first-school grants?
- docs/evidence/unbuilt-product-audit-20261221/jobs.json:1035 — "title": "Provide approved authority for tenant.lifecycle.read",
- backend/src/auth/role-grants/role-grant-module-adapters.ts:180 — if (!operation) return Promise.resolve(false);

### J037 — Provide approved authority for school.move

Group: needs_owner; confidence: provisional; rows: BP-SCHOOL-MOVE-001.
An authority, legal/data policy or product activation choice cannot be supplied by an engineering default.
One question: Which exact principals, scope and delegation/revocation ceremony are approved for school.move outside the current closed first-school grants?
- docs/evidence/unbuilt-product-audit-20261221/jobs.json:1064 — "title": "Provide approved authority for school.move",
- backend/src/auth/role-grants/role-grant-module-adapters.ts:180 — if (!operation) return Promise.resolve(false);

### J038 — Provide approved authority for staff.school.transfer

Group: needs_owner; confidence: provisional; rows: BP-STAFF-SCHOOL-TRANSFER-001.
An authority, legal/data policy or product activation choice cannot be supplied by an engineering default.
One question: Which exact principals, scope and delegation/revocation ceremony are approved for staff.school.transfer outside the current closed first-school grants?
- docs/evidence/unbuilt-product-audit-20261221/jobs.json:1095 — "title": "Provide approved authority for staff.school.transfer",
- backend/src/auth/role-grants/role-grant-module-adapters.ts:180 — if (!operation) return Promise.resolve(false);

### J039 — Provide approved authority for school.create

Group: needs_owner; confidence: provisional; rows: BP-SCHOOL-CREATE-001.
An authority, legal/data policy or product activation choice cannot be supplied by an engineering default.
One question: Which exact principals, scope and delegation/revocation ceremony are approved for school.create outside the current closed first-school grants?
- docs/evidence/unbuilt-product-audit-20261221/jobs.json:1127 — "title": "Provide approved authority for school.create",
- backend/src/auth/role-grants/role-grant-module-adapters.ts:180 — if (!operation) return Promise.resolve(false);

### J040 — Provide approved authority for school.archive

Group: needs_owner; confidence: provisional; rows: BP-SCHOOL-ARCHIVE-001.
An authority, legal/data policy or product activation choice cannot be supplied by an engineering default.
One question: Which exact principals, scope and delegation/revocation ceremony are approved for school.archive outside the current closed first-school grants?
- docs/evidence/unbuilt-product-audit-20261221/jobs.json:1158 — "title": "Provide approved authority for school.archive",
- backend/src/auth/role-grants/role-grant-module-adapters.ts:180 — if (!operation) return Promise.resolve(false);

### J041 — Provide approved authority for tenant.slug.claim

Group: needs_owner; confidence: provisional; rows: BP-TENANT-SLUG-CLAIM-001.
An authority, legal/data policy or product activation choice cannot be supplied by an engineering default.
One question: Which exact principals, scope and delegation/revocation ceremony are approved for tenant.slug.claim outside the current closed first-school grants?
- docs/evidence/unbuilt-product-audit-20261221/jobs.json:1189 — "title": "Provide approved authority for tenant.slug.claim",
- backend/src/auth/role-grants/role-grant-module-adapters.ts:180 — if (!operation) return Promise.resolve(false);

### J042 — Provide approved authority for tenant.domain.claim

Group: needs_owner; confidence: provisional; rows: BP-TENANT-DOMAIN-VERIFY-001.
An authority, legal/data policy or product activation choice cannot be supplied by an engineering default.
One question: Which exact principals, scope and delegation/revocation ceremony are approved for tenant.domain.claim outside the current closed first-school grants?
- docs/evidence/unbuilt-product-audit-20261221/jobs.json:1220 — "title": "Provide approved authority for tenant.domain.claim",
- backend/src/auth/role-grants/role-grant-module-adapters.ts:180 — if (!operation) return Promise.resolve(false);

### J043 — Provide approved authority for tenant.delete

Group: needs_owner; confidence: provisional; rows: BP-TENANT-DELETE-001.
An authority, legal/data policy or product activation choice cannot be supplied by an engineering default.
One question: Which exact principals, scope and delegation/revocation ceremony are approved for tenant.delete outside the current closed first-school grants?
- docs/evidence/unbuilt-product-audit-20261221/jobs.json:1251 — "title": "Provide approved authority for tenant.delete",
- backend/src/auth/role-grants/role-grant-module-adapters.ts:180 — if (!operation) return Promise.resolve(false);

### J127 — Supply the governed jurisdiction_profiles lifecycle

Group: needs_owner; confidence: provisional; rows: unassigned.
An authority, legal/data policy or product activation choice cannot be supplied by an engineering default.
One question: Which competent authority and approved legal/product policy may supply jurisdiction_profiles, without a compiled default or inferred grant?
- docs/evidence/unbuilt-product-audit-20261221/jobs.json:3726 — "title": "Supply the governed jurisdiction_profiles lifecycle",
- backend/src/settings/locale-policy.helper.ts:30 — const row = await db.jurisdiction_profiles.findFirst({

### J128 — Supply the governed privacy_legal_holds lifecycle

Group: needs_owner; confidence: provisional; rows: unassigned.
An authority, legal/data policy or product activation choice cannot be supplied by an engineering default.
One question: Which competent authority and approved legal/product policy may supply privacy_legal_holds, without a compiled default or inferred grant?
- docs/evidence/unbuilt-product-audit-20261221/jobs.json:3755 — "title": "Supply the governed privacy_legal_holds lifecycle",
- backend/src/locale-policy/locale-policy-erasure.helper.ts:117 — const hold = await tx.privacy_legal_holds.findFirst({

### J131 — Supply the governed security_retention_policies lifecycle

Group: needs_owner; confidence: provisional; rows: unassigned.
An authority, legal/data policy or product activation choice cannot be supplied by an engineering default.
One question: Which competent authority and approved legal/product policy may supply security_retention_policies, without a compiled default or inferred grant?
- docs/evidence/unbuilt-product-audit-20261221/jobs.json:3843 — "title": "Supply the governed security_retention_policies lifecycle",
- backend/src/security-ops/security-incident-evidence.helper.ts:80 — return prisma.security_retention_policies.findFirst({
- backend/src/common/graph-security-operations-acceptance.spec.ts:55 — db.seed('security_retention_policies', {

### J136 — Supply the governed tenant_cancellation_policies lifecycle

Group: needs_owner; confidence: provisional; rows: unassigned.
An authority, legal/data policy or product activation choice cannot be supplied by an engineering default.
One question: Which competent authority and approved legal/product policy may supply tenant_cancellation_policies, without a compiled default or inferred grant?
- docs/evidence/unbuilt-product-audit-20261221/jobs.json:3988 — "title": "Supply the governed tenant_cancellation_policies lifecycle",
- backend/src/tenancy-lifecycle/tenant-cancellation.helper.ts:68 — const policy = await tx.tenant_cancellation_policies.findFirst({

### J137 — Supply the governed alumni_directory_disclosure_policies lifecycle

Group: needs_owner; confidence: provisional; rows: unassigned.
An authority, legal/data policy or product activation choice cannot be supplied by an engineering default.
One question: Which competent authority and approved legal/product policy may supply alumni_directory_disclosure_policies, without a compiled default or inferred grant?
- docs/evidence/unbuilt-product-audit-20261221/jobs.json:4017 — "title": "Supply the governed alumni_directory_disclosure_policies lifecycle",
- backend/src/alumni/alumni-directory-mentorship.helper.ts:183 — const row = await prisma.alumni_directory_disclosure_policies.findFirst({

### J139 — Supply the governed provider_callback_accounts lifecycle

Group: needs_owner; confidence: provisional; rows: unassigned.
An authority, legal/data policy or product activation choice cannot be supplied by an engineering default.
One question: Which competent authority and approved legal/product policy may supply provider_callback_accounts, without a compiled default or inferred grant?
- docs/evidence/unbuilt-product-audit-20261221/jobs.json:4077 — "title": "Supply the governed provider_callback_accounts lifecycle",
- backend/src/integrations/provider-callback-routing.helper.ts:24 — const rows = await prisma.provider_callback_accounts.findMany({

### J161 — Supply the governed competency_assessor_qualifications lifecycle

Group: needs_owner; confidence: provisional; rows: unassigned.
An authority, legal/data policy or product activation choice cannot be supplied by an engineering default.
One question: Which competent authority and approved legal/product policy may supply competency_assessor_qualifications, without a compiled default or inferred grant?
- docs/evidence/unbuilt-product-audit-20261221/jobs.json:4725 — "title": "Supply the governed competency_assessor_qualifications lifecycle",
- backend/src/tvet/competency/tvet-competency-attempts.helper.ts:67 — prisma.competency_assessor_qualifications.findMany({

### J167 — Supply the governed payroll_payee_accounts lifecycle

Group: needs_owner; confidence: provisional; rows: unassigned.
An authority, legal/data policy or product activation choice cannot be supplied by an engineering default.
One question: Which competent authority and approved legal/product policy may supply payroll_payee_accounts, without a compiled default or inferred grant?
- docs/evidence/unbuilt-product-audit-20261221/jobs.json:4900 — "title": "Supply the governed payroll_payee_accounts lifecycle",
- backend/src/staff/payroll/payroll-payee-scope.helper.ts:22 — const payee = await db.payroll_payee_accounts.findFirst({

### J174 — Supply the governed alumni_cost_owner_approvals lifecycle

Group: needs_owner; confidence: provisional; rows: unassigned.
An authority, legal/data policy or product activation choice cannot be supplied by an engineering default.
One question: Which competent authority and approved legal/product policy may supply alumni_cost_owner_approvals, without a compiled default or inferred grant?
- docs/evidence/unbuilt-product-audit-20261221/jobs.json:5105 — "title": "Supply the governed alumni_cost_owner_approvals lifecycle",
- backend/src/alumni/alumni-consent-dispatch.helper.ts:44 — const approval = await deps.prisma.alumni_cost_owner_approvals.findFirst({

### J196 — Supply the governed provider_operation_decisions lifecycle

Group: needs_owner; confidence: provisional; rows: unassigned.
An authority, legal/data policy or product activation choice cannot be supplied by an engineering default.
One question: Which competent authority and approved legal/product policy may supply provider_operation_decisions, without a compiled default or inferred grant?
- docs/evidence/unbuilt-product-audit-20261221/jobs.json:5746 — "title": "Supply the governed provider_operation_decisions lifecycle",
- backend/src/finance/gateway-operation-admission-status.helper.ts:81 — const rows = await prisma.provider_operation_decisions.findMany({

### J198 — Supply the governed webhook_retention_policies lifecycle

Group: needs_owner; confidence: provisional; rows: unassigned.
An authority, legal/data policy or product activation choice cannot be supplied by an engineering default.
One question: Which competent authority and approved legal/product policy may supply webhook_retention_policies, without a compiled default or inferred grant?
- docs/evidence/unbuilt-product-audit-20261221/jobs.json:5806 — "title": "Supply the governed webhook_retention_policies lifecycle",
- backend/src/queues/webhook-retention.helper.ts:15 — return tx.webhook_retention_policies.findFirst({
- backend/src/queues/webhook-outbox-history-guard.postgres.integration.spec.ts:252 — `INSERT INTO public.webhook_retention_policies

### J202 — Supply the governed job_retention_policies lifecycle

Group: needs_owner; confidence: provisional; rows: unassigned.
An authority, legal/data policy or product activation choice cannot be supplied by an engineering default.
One question: Which competent authority and approved legal/product policy may supply job_retention_policies, without a compiled default or inferred grant?
- docs/evidence/unbuilt-product-audit-20261221/jobs.json:5923 — "title": "Supply the governed job_retention_policies lifecycle",
- backend/src/queues/job-retention-purge.service.ts:48 — const rule = await this.prisma.job_retention_policies.findFirst({

## needs_architecture

### J004 — Connect school academic policy draft and sign to the grade journey

Group: needs_architecture; confidence: provisional; rows: BP-ASSESSMENT-POLICY-001.
Producer/store/contract reconciliation is engineering work, not automatic owner escalation. Where writer_result is unchecked this is a PROVISIONAL triage bucket, not proof that a new architecture decision is actually necessary.
One question: Which canonical assessment/publication policy store and signer contract must the grade journey consume?
- docs/evidence/unbuilt-product-audit-20261221/jobs.json:98 — "title": "Connect school academic policy draft and sign to the grade journey",

### J006 — Replace the portal grade-list route mismatch

Group: needs_architecture; confidence: provisional; rows: BP-REPORT-VIEW-001.
Producer/store/contract reconciliation is engineering work, not automatic owner escalation. Where writer_result is unchecked this is a PROVISIONAL triage bucket, not proof that a new architecture decision is actually necessary.
One question: Does the staff grade table consume the legacy GET grades reader or the academic-publication projection, and what paging/response contract replaces grades/list?
- docs/evidence/unbuilt-product-audit-20261221/jobs.json:163 — "title": "Replace the portal grade-list route mismatch",

### J016 — Supply the governed research_panel_members lifecycle

Group: needs_architecture; confidence: provisional; rows: unassigned.
Producer/store/contract reconciliation is engineering work, not automatic owner escalation. Where writer_result is unchecked this is a PROVISIONAL triage bucket, not proof that a new architecture decision is actually necessary.
One question: Which canonical producer and lifecycle contract owns research_panel_members, after the unchecked alias, seed, trigger and upstream-provisioning trace is completed?
- docs/evidence/unbuilt-product-audit-20261221/jobs.json:450 — "title": "Supply the governed research_panel_members lifecycle",
- backend/src/university/university-research-review.helper.ts:102 — return prisma.research_panel_members.findFirst({

### J017 — Supply the governed research_capability_grants lifecycle

Group: needs_architecture; confidence: provisional; rows: unassigned.
Producer/store/contract reconciliation is engineering work, not automatic owner escalation. Where writer_result is unchecked this is a PROVISIONAL triage bucket, not proof that a new architecture decision is actually necessary.
One question: Which canonical producer and lifecycle contract owns research_capability_grants, after the unchecked alias, seed, trigger and upstream-provisioning trace is completed?
- docs/evidence/unbuilt-product-audit-20261221/jobs.json:478 — "title": "Supply the governed research_capability_grants lifecycle",
- backend/src/university/university-research-capability.service.ts:32 — const grants = await this.prisma.research_capability_grants.findMany({
- supabase/migrations/tests/research_grant_issue_capability.test.mjs:58 — `INSERT INTO public.research_capability_grants

### J018 — Supply the governed staff_research_qualifications lifecycle

Group: needs_architecture; confidence: provisional; rows: unassigned.
Producer/store/contract reconciliation is engineering work, not automatic owner escalation. Where writer_result is unchecked this is a PROVISIONAL triage bucket, not proof that a new architecture decision is actually necessary.
One question: Which canonical producer and lifecycle contract owns staff_research_qualifications, after the unchecked alias, seed, trigger and upstream-provisioning trace is completed?
- docs/evidence/unbuilt-product-audit-20261221/jobs.json:506 — "title": "Supply the governed staff_research_qualifications lifecycle",
- backend/src/university/research-supervisor-facts.helper.ts:44 — const qualifications = await tx.staff_research_qualifications.findMany({

### J019 — Supply the governed supervisor_conflict_declarations lifecycle

Group: needs_architecture; confidence: provisional; rows: unassigned.
Producer/store/contract reconciliation is engineering work, not automatic owner escalation. Where writer_result is unchecked this is a PROVISIONAL triage bucket, not proof that a new architecture decision is actually necessary.
One question: Which canonical producer and lifecycle contract owns supervisor_conflict_declarations, after the unchecked alias, seed, trigger and upstream-provisioning trace is completed?
- docs/evidence/unbuilt-product-audit-20261221/jobs.json:534 — "title": "Supply the governed supervisor_conflict_declarations lifecycle",
- backend/src/university/research-supervisor-facts.helper.ts:48 — const conflicts = await tx.supervisor_conflict_declarations.findMany({

### J020 — Supply the governed decision_vocabularies lifecycle

Group: needs_architecture; confidence: provisional; rows: unassigned.
Producer/store/contract reconciliation is engineering work, not automatic owner escalation. Where writer_result is unchecked this is a PROVISIONAL triage bucket, not proof that a new architecture decision is actually necessary.
One question: Which canonical producer and lifecycle contract owns decision_vocabularies, after the unchecked alias, seed, trigger and upstream-provisioning trace is completed?
- docs/evidence/unbuilt-product-audit-20261221/jobs.json:564 — "title": "Supply the governed decision_vocabularies lifecycle",
- backend/src/university/university-research-decision.service.ts:109 — const vocabulary = await tx.decision_vocabularies.findFirst({

### J021 — Supply the governed examiner_rules lifecycle

Group: needs_architecture; confidence: provisional; rows: unassigned.
Producer/store/contract reconciliation is engineering work, not automatic owner escalation. Where writer_result is unchecked this is a PROVISIONAL triage bucket, not proof that a new architecture decision is actually necessary.
One question: Which canonical producer and lifecycle contract owns examiner_rules, after the unchecked alias, seed, trigger and upstream-provisioning trace is completed?
- docs/evidence/unbuilt-product-audit-20261221/jobs.json:593 — "title": "Supply the governed examiner_rules lifecycle",
- backend/src/university/university-research-examiner.service.ts:98 — const ruleRow: ExaminerRuleRow | null = await tx.examiner_rules.findFirst({

### J022 — Supply the governed research_family_activations lifecycle

Group: needs_architecture; confidence: provisional; rows: unassigned.
Producer/store/contract reconciliation is engineering work, not automatic owner escalation. Where writer_result is unchecked this is a PROVISIONAL triage bucket, not proof that a new architecture decision is actually necessary.
One question: Which canonical producer and lifecycle contract owns research_family_activations, after the unchecked alias, seed, trigger and upstream-provisioning trace is completed?
- docs/evidence/unbuilt-product-audit-20261221/jobs.json:622 — "title": "Supply the governed research_family_activations lifecycle",
- backend/src/university/university-research-authority.helper.ts:137 — const rows = await db.research_family_activations.findMany({

### J055 — Trace portal reachability for PlatformAdministratorInvitationsController_issue

Group: needs_architecture; confidence: provisional; rows: BP-INVITATION-ISSUE-001.
Producer/store/contract reconciliation is engineering work, not automatic owner escalation. Where writer_result is unchecked this is a PROVISIONAL triage bucket, not proof that a new architecture decision is actually necessary.
One question: Should the platform administrator invitation UI reuse the existing identity invitation ceremony or bind this separate tenant-specific operation?
- docs/evidence/unbuilt-product-audit-20261221/jobs.json:1612 — "title": "Trace portal reachability for PlatformAdministratorInvitationsController_issue",
- backend/src/identity/platform-administrator-invitations.controller.ts:70 — @Post()

### J056 — Resolve portal binding GET /api/v1/platform/performance

Group: needs_architecture; confidence: provisional; rows: unassigned.
Producer/store/contract reconciliation is engineering work, not automatic owner escalation. Where writer_result is unchecked this is a PROVISIONAL triage bucket, not proof that a new architecture decision is actually necessary.
One question: Which existing operation should replace or receive the call in Resolve portal binding GET /api/v1/platform/performance, preserving the currently approved response and authority contract?
- docs/evidence/unbuilt-product-audit-20261221/jobs.json:1642 — "title": "Resolve portal binding GET /api/v1/platform/performance",
- apps/portal/src/hooks/usePlatformPerformance.ts:62 — const { data } = await backendApi.get<Partial<PlatformPerformance>>(

### J057 — Resolve portal binding GET /api/v1/tvet/competency-rule-versions/:param

Group: needs_architecture; confidence: provisional; rows: unassigned.
Producer/store/contract reconciliation is engineering work, not automatic owner escalation. Where writer_result is unchecked this is a PROVISIONAL triage bucket, not proof that a new architecture decision is actually necessary.
One question: Which existing operation should replace or receive the call in Resolve portal binding GET /api/v1/tvet/competency-rule-versions/:param, preserving the currently approved response and authority contract?
- docs/evidence/unbuilt-product-audit-20261221/jobs.json:1670 — "title": "Resolve portal binding GET /api/v1/tvet/competency-rule-versions/:param",
- apps/portal/src/hooks/useTvet/competencyAttempts.ts:59 — const res = await backendApi.get(`/tvet/competency-rule-versions/${ruleVersionId}`, {

### J058 — Resolve portal binding GET /api/v1/tvet/students/:param/units/:param/attempts

Group: needs_architecture; confidence: provisional; rows: unassigned.
Producer/store/contract reconciliation is engineering work, not automatic owner escalation. Where writer_result is unchecked this is a PROVISIONAL triage bucket, not proof that a new architecture decision is actually necessary.
One question: Which existing operation should replace or receive the call in Resolve portal binding GET /api/v1/tvet/students/:param/units/:param/attempts, preserving the currently approved response and authority contract?
- docs/evidence/unbuilt-product-audit-20261221/jobs.json:1698 — "title": "Resolve portal binding GET /api/v1/tvet/students/:param/units/:param/attempts",
- apps/portal/src/hooks/useTvet/competencyAttempts.ts:79 — const res = await backendApi.get(

### J059 — Resolve portal binding GET /api/v1/tvet/accommodations

Group: needs_architecture; confidence: provisional; rows: unassigned.
Producer/store/contract reconciliation is engineering work, not automatic owner escalation. Where writer_result is unchecked this is a PROVISIONAL triage bucket, not proof that a new architecture decision is actually necessary.
One question: Which existing operation should replace or receive the call in Resolve portal binding GET /api/v1/tvet/accommodations, preserving the currently approved response and authority contract?
- docs/evidence/unbuilt-product-audit-20261221/jobs.json:1726 — "title": "Resolve portal binding GET /api/v1/tvet/accommodations",
- apps/portal/src/hooks/useTvet/competencyAttempts.ts:99 — const res = await backendApi.get('/tvet/accommodations', {

### J060 — Resolve portal binding GET /api/v1/tvet/students/:param/awards/decisions

Group: needs_architecture; confidence: provisional; rows: unassigned.
Producer/store/contract reconciliation is engineering work, not automatic owner escalation. Where writer_result is unchecked this is a PROVISIONAL triage bucket, not proof that a new architecture decision is actually necessary.
One question: Which existing operation should replace or receive the call in Resolve portal binding GET /api/v1/tvet/students/:param/awards/decisions, preserving the currently approved response and authority contract?
- docs/evidence/unbuilt-product-audit-20261221/jobs.json:1754 — "title": "Resolve portal binding GET /api/v1/tvet/students/:param/awards/decisions",
- apps/portal/src/hooks/useTvet/competencyAwards.ts:60 — const res = await backendApi.get(`/tvet/students/${scope.studentId}/awards/decisions`, {

### J061 — Resolve portal binding GET /api/v1/analytics/risk/scores

Group: needs_architecture; confidence: provisional; rows: unassigned.
Producer/store/contract reconciliation is engineering work, not automatic owner escalation. Where writer_result is unchecked this is a PROVISIONAL triage bucket, not proof that a new architecture decision is actually necessary.
One question: Which existing operation should replace or receive the call in Resolve portal binding GET /api/v1/analytics/risk/scores, preserving the currently approved response and authority contract?
- docs/evidence/unbuilt-product-audit-20261221/jobs.json:1782 — "title": "Resolve portal binding GET /api/v1/analytics/risk/scores",
- apps/portal/src/lib/api/analytics/risk-and-advanced.ts:74 — const { data } = await backendApi.get<StudentRiskScore[]>('/analytics/risk/scores', {

### J062 — Resolve portal binding GET /api/v1/analytics/risk/scores/:param

Group: needs_architecture; confidence: provisional; rows: unassigned.
Producer/store/contract reconciliation is engineering work, not automatic owner escalation. Where writer_result is unchecked this is a PROVISIONAL triage bucket, not proof that a new architecture decision is actually necessary.
One question: Which existing operation should replace or receive the call in Resolve portal binding GET /api/v1/analytics/risk/scores/:param, preserving the currently approved response and authority contract?
- docs/evidence/unbuilt-product-audit-20261221/jobs.json:1810 — "title": "Resolve portal binding GET /api/v1/analytics/risk/scores/:param",
- apps/portal/src/lib/api/analytics/risk-and-advanced.ts:85 — const { data } = await backendApi.get<StudentRiskScore>(`/analytics/risk/scores/${studentId}`);

### J063 — Resolve portal binding GET /api/v1/communication/capabilities

Group: needs_architecture; confidence: provisional; rows: unassigned.
Producer/store/contract reconciliation is engineering work, not automatic owner escalation. Where writer_result is unchecked this is a PROVISIONAL triage bucket, not proof that a new architecture decision is actually necessary.
One question: Which existing operation should replace or receive the call in Resolve portal binding GET /api/v1/communication/capabilities, preserving the currently approved response and authority contract?
- docs/evidence/unbuilt-product-audit-20261221/jobs.json:1838 — "title": "Resolve portal binding GET /api/v1/communication/capabilities",
- apps/portal/src/lib/api/comm-safety.ts:127 — const { data } = await backendApi.get<{ capabilities?: unknown }>(

### J064 — Resolve portal binding POST /api/v1/communication/notifications/bulk

Group: needs_architecture; confidence: provisional; rows: unassigned.
Producer/store/contract reconciliation is engineering work, not automatic owner escalation. Where writer_result is unchecked this is a PROVISIONAL triage bucket, not proof that a new architecture decision is actually necessary.
One question: Which existing operation should replace or receive the call in Resolve portal binding POST /api/v1/communication/notifications/bulk, preserving the currently approved response and authority contract?
- docs/evidence/unbuilt-product-audit-20261221/jobs.json:1866 — "title": "Resolve portal binding POST /api/v1/communication/notifications/bulk",
- apps/portal/src/lib/api/communication/integrations-and-workflows.ts:180 — const { data } = await backendApi.post<Array<{ id: string }>>(

### J065 — Resolve portal binding PATCH /api/v1/grades/transcripts/requests/:param

Group: needs_architecture; confidence: provisional; rows: unassigned.
Producer/store/contract reconciliation is engineering work, not automatic owner escalation. Where writer_result is unchecked this is a PROVISIONAL triage bucket, not proof that a new architecture decision is actually necessary.
One question: Which existing operation should replace or receive the call in Resolve portal binding PATCH /api/v1/grades/transcripts/requests/:param, preserving the currently approved response and authority contract?
- docs/evidence/unbuilt-product-audit-20261221/jobs.json:1894 — "title": "Resolve portal binding PATCH /api/v1/grades/transcripts/requests/:param",
- apps/portal/src/lib/api/grades/reports.ts:68 — const { data } = await backendApi.patch<TranscriptRequest>(

### J066 — Resolve portal binding GET /api/v1/hod/department/:param/analytics/mean-scores

Group: needs_architecture; confidence: provisional; rows: unassigned.
Producer/store/contract reconciliation is engineering work, not automatic owner escalation. Where writer_result is unchecked this is a PROVISIONAL triage bucket, not proof that a new architecture decision is actually necessary.
One question: Which existing operation should replace or receive the call in Resolve portal binding GET /api/v1/hod/department/:param/analytics/mean-scores, preserving the currently approved response and authority contract?
- docs/evidence/unbuilt-product-audit-20261221/jobs.json:1922 — "title": "Resolve portal binding GET /api/v1/hod/department/:param/analytics/mean-scores",
- apps/portal/src/lib/api/hod/analytics.ts:111 — const { data } = await backendApi.get<DepartmentMeanScore[]>(

### J067 — Resolve portal binding POST /api/v1/platform/custom-reports

Group: needs_architecture; confidence: provisional; rows: unassigned.
Producer/store/contract reconciliation is engineering work, not automatic owner escalation. Where writer_result is unchecked this is a PROVISIONAL triage bucket, not proof that a new architecture decision is actually necessary.
One question: Which existing operation should replace or receive the call in Resolve portal binding POST /api/v1/platform/custom-reports, preserving the currently approved response and authority contract?
- docs/evidence/unbuilt-product-audit-20261221/jobs.json:1950 — "title": "Resolve portal binding POST /api/v1/platform/custom-reports",
- apps/portal/src/lib/api/platform/directory-and-reports.ts:181 — const { data } = await backendApi.post<ReportDefinition>('/platform/custom-reports', report);

### J068 — Resolve portal binding POST /api/v1/platform/custom-reports/:param/run

Group: needs_architecture; confidence: provisional; rows: unassigned.
Producer/store/contract reconciliation is engineering work, not automatic owner escalation. Where writer_result is unchecked this is a PROVISIONAL triage bucket, not proof that a new architecture decision is actually necessary.
One question: Which existing operation should replace or receive the call in Resolve portal binding POST /api/v1/platform/custom-reports/:param/run, preserving the currently approved response and authority contract?
- docs/evidence/unbuilt-product-audit-20261221/jobs.json:1978 — "title": "Resolve portal binding POST /api/v1/platform/custom-reports/:param/run",
- apps/portal/src/lib/api/platform/directory-and-reports.ts:207 — const { data } = await backendApi.post<CustomReportResult>(

### J069 — Resolve portal binding POST /api/v1/security/login-attempts

Group: needs_architecture; confidence: provisional; rows: unassigned.
Producer/store/contract reconciliation is engineering work, not automatic owner escalation. Where writer_result is unchecked this is a PROVISIONAL triage bucket, not proof that a new architecture decision is actually necessary.
One question: Which existing operation should replace or receive the call in Resolve portal binding POST /api/v1/security/login-attempts, preserving the currently approved response and authority contract?
- docs/evidence/unbuilt-product-audit-20261221/jobs.json:2006 — "title": "Resolve portal binding POST /api/v1/security/login-attempts",
- apps/portal/src/lib/api/sessions/mfa-and-devices.ts:166 — await backendApi.post('/security/login-attempts', attempt);

### J070 — Resolve portal binding GET /api/v1/storage/list

Group: needs_architecture; confidence: provisional; rows: unassigned.
Producer/store/contract reconciliation is engineering work, not automatic owner escalation. Where writer_result is unchecked this is a PROVISIONAL triage bucket, not proof that a new architecture decision is actually necessary.
One question: Which existing operation should replace or receive the call in Resolve portal binding GET /api/v1/storage/list, preserving the currently approved response and authority contract?
- docs/evidence/unbuilt-product-audit-20261221/jobs.json:2034 — "title": "Resolve portal binding GET /api/v1/storage/list",
- apps/portal/src/lib/api/storage.ts:53 — const { data } = await backendApi.get<Array<{ name: string; id: string }>>(

### J071 — Resolve portal binding POST /api/v1/university/course-registrations

Group: needs_architecture; confidence: provisional; rows: unassigned.
Producer/store/contract reconciliation is engineering work, not automatic owner escalation. Where writer_result is unchecked this is a PROVISIONAL triage bucket, not proof that a new architecture decision is actually necessary.
One question: Which existing operation should replace or receive the call in Resolve portal binding POST /api/v1/university/course-registrations, preserving the currently approved response and authority contract?
- docs/evidence/unbuilt-product-audit-20261221/jobs.json:2062 — "title": "Resolve portal binding POST /api/v1/university/course-registrations",
- apps/portal/src/lib/api/tertiary.ts:200 — const { data } = await backendApi.post<StudentCourseRegistration>(

### J072 — Resolve portal binding PATCH /api/v1/university/course-registrations/:param/grade

Group: needs_architecture; confidence: provisional; rows: unassigned.
Producer/store/contract reconciliation is engineering work, not automatic owner escalation. Where writer_result is unchecked this is a PROVISIONAL triage bucket, not proof that a new architecture decision is actually necessary.
One question: Which existing operation should replace or receive the call in Resolve portal binding PATCH /api/v1/university/course-registrations/:param/grade, preserving the currently approved response and authority contract?
- docs/evidence/unbuilt-product-audit-20261221/jobs.json:2090 — "title": "Resolve portal binding PATCH /api/v1/university/course-registrations/:param/grade",
- apps/portal/src/lib/api/tertiary.ts:227 — const { data } = await backendApi.patch<StudentCourseRegistration>(

### J073 — Resolve portal binding GET /api/v1/university/transcripts/:param

Group: needs_architecture; confidence: provisional; rows: unassigned.
Producer/store/contract reconciliation is engineering work, not automatic owner escalation. Where writer_result is unchecked this is a PROVISIONAL triage bucket, not proof that a new architecture decision is actually necessary.
One question: Which existing operation should replace or receive the call in Resolve portal binding GET /api/v1/university/transcripts/:param, preserving the currently approved response and authority contract?
- docs/evidence/unbuilt-product-audit-20261221/jobs.json:2118 — "title": "Resolve portal binding GET /api/v1/university/transcripts/:param",
- apps/portal/src/lib/api/tertiary.ts:241 — const { data } = await backendApi.get<{

### J074 — Resolve portal binding POST /api/v1/consents/bulk-check

Group: needs_architecture; confidence: provisional; rows: unassigned.
Producer/store/contract reconciliation is engineering work, not automatic owner escalation. Where writer_result is unchecked this is a PROVISIONAL triage bucket, not proof that a new architecture decision is actually necessary.
One question: Which existing operation should replace or receive the call in Resolve portal binding POST /api/v1/consents/bulk-check, preserving the currently approved response and authority contract?
- docs/evidence/unbuilt-product-audit-20261221/jobs.json:2146 — "title": "Resolve portal binding POST /api/v1/consents/bulk-check",
- apps/portal/src/lib/consents/consentService.ts:127 — const { data } = await backendApi.post<Array<{ user_id: string; opted_in: boolean }>>(

### J075 — Resolve portal binding GET /api/v1/platform/feature-flags

Group: needs_architecture; confidence: provisional; rows: unassigned.
Producer/store/contract reconciliation is engineering work, not automatic owner escalation. Where writer_result is unchecked this is a PROVISIONAL triage bucket, not proof that a new architecture decision is actually necessary.
One question: Which existing operation should replace or receive the call in Resolve portal binding GET /api/v1/platform/feature-flags, preserving the currently approved response and authority contract?
- docs/evidence/unbuilt-product-audit-20261221/jobs.json:2174 — "title": "Resolve portal binding GET /api/v1/platform/feature-flags",
- apps/portal/src/lib/featureFlags.ts:136 — const { data } = await backendApi.get<Array<{

### J076 — Resolve portal binding GET /api/v1/payments/status/:param

Group: needs_architecture; confidence: provisional; rows: unassigned.
Producer/store/contract reconciliation is engineering work, not automatic owner escalation. Where writer_result is unchecked this is a PROVISIONAL triage bucket, not proof that a new architecture decision is actually necessary.
One question: Which existing operation should replace or receive the call in Resolve portal binding GET /api/v1/payments/status/:param, preserving the currently approved response and authority contract?
- docs/evidence/unbuilt-product-audit-20261221/jobs.json:2202 — "title": "Resolve portal binding GET /api/v1/payments/status/:param",
- apps/portal/src/lib/payments/PaymentProvider/airtel-money-provider.ts:49 — const { data: payment } = await backendApi.get<{

### J077 — Resolve portal binding GET /api/v1/reports/report-card-data/:param/:param

Group: needs_architecture; confidence: provisional; rows: unassigned.
Producer/store/contract reconciliation is engineering work, not automatic owner escalation. Where writer_result is unchecked this is a PROVISIONAL triage bucket, not proof that a new architecture decision is actually necessary.
One question: Which existing operation should replace or receive the call in Resolve portal binding GET /api/v1/reports/report-card-data/:param/:param, preserving the currently approved response and authority contract?
- docs/evidence/unbuilt-product-audit-20261221/jobs.json:2232 — "title": "Resolve portal binding GET /api/v1/reports/report-card-data/:param/:param",
- apps/portal/src/lib/pdf/pdf-generator/academic.ts:25 — const { data: reportData } = await backendApi.get<{

### J078 — Resolve portal binding GET /api/v1/reports/transcript-data/:param

Group: needs_architecture; confidence: provisional; rows: unassigned.
Producer/store/contract reconciliation is engineering work, not automatic owner escalation. Where writer_result is unchecked this is a PROVISIONAL triage bucket, not proof that a new architecture decision is actually necessary.
One question: Which existing operation should replace or receive the call in Resolve portal binding GET /api/v1/reports/transcript-data/:param, preserving the currently approved response and authority contract?
- docs/evidence/unbuilt-product-audit-20261221/jobs.json:2260 — "title": "Resolve portal binding GET /api/v1/reports/transcript-data/:param",
- apps/portal/src/lib/pdf/pdf-generator/academic.ts:134 — const { data: transcriptData } = await backendApi.get<{

### J079 — Resolve portal binding GET /api/v1/reports/timetable-data/:param

Group: needs_architecture; confidence: provisional; rows: unassigned.
Producer/store/contract reconciliation is engineering work, not automatic owner escalation. Where writer_result is unchecked this is a PROVISIONAL triage bucket, not proof that a new architecture decision is actually necessary.
One question: Which existing operation should replace or receive the call in Resolve portal binding GET /api/v1/reports/timetable-data/:param, preserving the currently approved response and authority contract?
- docs/evidence/unbuilt-product-audit-20261221/jobs.json:2288 — "title": "Resolve portal binding GET /api/v1/reports/timetable-data/:param",
- apps/portal/src/lib/pdf/pdf-generator/academic.ts:196 — const { data: timetableData } = await backendApi.get<{

### J080 — Resolve portal binding GET /api/v1/reports/invoice-data/:param

Group: needs_architecture; confidence: provisional; rows: unassigned.
Producer/store/contract reconciliation is engineering work, not automatic owner escalation. Where writer_result is unchecked this is a PROVISIONAL triage bucket, not proof that a new architecture decision is actually necessary.
One question: Which existing operation should replace or receive the call in Resolve portal binding GET /api/v1/reports/invoice-data/:param, preserving the currently approved response and authority contract?
- docs/evidence/unbuilt-product-audit-20261221/jobs.json:2316 — "title": "Resolve portal binding GET /api/v1/reports/invoice-data/:param",
- apps/portal/src/lib/pdf/pdf-generator/invoice.ts:13 — const { data: invoiceData } = await backendApi.get<{

### J081 — Resolve portal binding POST /api/v1/students/:param/validate-option-group

Group: needs_architecture; confidence: provisional; rows: unassigned.
Producer/store/contract reconciliation is engineering work, not automatic owner escalation. Where writer_result is unchecked this is a PROVISIONAL triage bucket, not proof that a new architecture decision is actually necessary.
One question: Which existing operation should replace or receive the call in Resolve portal binding POST /api/v1/students/:param/validate-option-group, preserving the currently approved response and authority contract?
- docs/evidence/unbuilt-product-audit-20261221/jobs.json:2344 — "title": "Resolve portal binding POST /api/v1/students/:param/validate-option-group",
- apps/portal/src/lib/subjects.ts:178 — const { data } = await backendApi.post<{ valid: boolean; errors?: Array<{ field: string; message: string }> }>(

### J082 — Resolve portal binding GET /api/v1/staff/:param/employment-transitions/current

Group: needs_architecture; confidence: provisional; rows: unassigned.
Producer/store/contract reconciliation is engineering work, not automatic owner escalation. Where writer_result is unchecked this is a PROVISIONAL triage bucket, not proof that a new architecture decision is actually necessary.
One question: Which existing operation should replace or receive the call in Resolve portal binding GET /api/v1/staff/:param/employment-transitions/current, preserving the currently approved response and authority contract?
- docs/evidence/unbuilt-product-audit-20261221/jobs.json:2372 — "title": "Resolve portal binding GET /api/v1/staff/:param/employment-transitions/current",
- apps/portal/src/pages/employment/employmentApi.ts:223 — const { data } = await backendApi.get<CurrentTransition | null>(

### J083 — Resolve external ownership of audit_log_entries

Group: needs_architecture; confidence: provisional; rows: unassigned.
Producer/store/contract reconciliation is engineering work, not automatic owner escalation. Where writer_result is unchecked this is a PROVISIONAL triage bucket, not proof that a new architecture decision is actually necessary.
One question: Which canonical producer and lifecycle contract owns audit_log_entries, after the unchecked alias, seed, trigger and upstream-provisioning trace is completed?
- docs/evidence/unbuilt-product-audit-20261221/jobs.json:2400 — "title": "Resolve external ownership of audit_log_entries",
- backend/src/platform/platform-audit-jobs.service.ts:27 — return this.prisma.audit_log_entries.findMany({

### J084 — Supply the governed academic_programs lifecycle

Group: needs_architecture; confidence: provisional; rows: unassigned.
Producer/store/contract reconciliation is engineering work, not automatic owner escalation. Where writer_result is unchecked this is a PROVISIONAL triage bucket, not proof that a new architecture decision is actually necessary.
One question: Which canonical producer and lifecycle contract owns academic_programs, after the unchecked alias, seed, trigger and upstream-provisioning trace is completed?
- docs/evidence/unbuilt-product-audit-20261221/jobs.json:2429 — "title": "Supply the governed academic_programs lifecycle",
- backend/src/institution-rules/institution-rules-programme.helper.ts:39 — const programme = await db.academic_programs.findFirst({

### J085 — Supply the governed attachment_placements lifecycle

Group: needs_architecture; confidence: provisional; rows: unassigned.
Producer/store/contract reconciliation is engineering work, not automatic owner escalation. Where writer_result is unchecked this is a PROVISIONAL triage bucket, not proof that a new architecture decision is actually necessary.
One question: Which canonical producer and lifecycle contract owns attachment_placements, after the unchecked alias, seed, trigger and upstream-provisioning trace is completed?
- docs/evidence/unbuilt-product-audit-20261221/jobs.json:2461 — "title": "Supply the governed attachment_placements lifecycle",
- backend/src/tvet/tvet-industry.service.ts:74 — const rows = await this.prisma.attachment_placements.findMany({

### J086 — Supply the governed course_enrollments lifecycle

Group: needs_architecture; confidence: provisional; rows: unassigned.
Producer/store/contract reconciliation is engineering work, not automatic owner escalation. Where writer_result is unchecked this is a PROVISIONAL triage bucket, not proof that a new architecture decision is actually necessary.
One question: Which canonical producer and lifecycle contract owns course_enrollments, after the unchecked alias, seed, trigger and upstream-provisioning trace is completed?
- docs/evidence/unbuilt-product-audit-20261221/jobs.json:2491 — "title": "Supply the governed course_enrollments lifecycle",
- backend/src/timetable/timetable-version-projection.helper.ts:11 — const rows = await prisma.course_enrollments.findMany({

### J087 — Supply the governed developmental_milestones lifecycle

Group: needs_architecture; confidence: provisional; rows: unassigned.
Producer/store/contract reconciliation is engineering work, not automatic owner escalation. Where writer_result is unchecked this is a PROVISIONAL triage bucket, not proof that a new architecture decision is actually necessary.
One question: Which canonical producer and lifecycle contract owns developmental_milestones, after the unchecked alias, seed, trigger and upstream-provisioning trace is completed?
- docs/evidence/unbuilt-product-audit-20261221/jobs.json:2522 — "title": "Supply the governed developmental_milestones lifecycle",
- backend/src/institution/services/portal-compat.service.ts:128 — const milestone = await this.prisma.developmental_milestones.findFirst({

### J088 — Supply the governed hostel_allocations lifecycle

Group: needs_architecture; confidence: provisional; rows: unassigned.
Producer/store/contract reconciliation is engineering work, not automatic owner escalation. Where writer_result is unchecked this is a PROVISIONAL triage bucket, not proof that a new architecture decision is actually necessary.
One question: Which canonical producer and lifecycle contract owns hostel_allocations, after the unchecked alias, seed, trigger and upstream-provisioning trace is completed?
- docs/evidence/unbuilt-product-audit-20261221/jobs.json:2552 — "title": "Supply the governed hostel_allocations lifecycle",
- backend/src/boarding/mess-bill-payment-state.ts:69 — const allocation = await prisma.hostel_allocations.findFirst({

### J089 — Supply the governed kcpe_prep_modules lifecycle

Group: needs_architecture; confidence: provisional; rows: unassigned.
Producer/store/contract reconciliation is engineering work, not automatic owner escalation. Where writer_result is unchecked this is a PROVISIONAL triage bucket, not proof that a new architecture decision is actually necessary.
One question: Which canonical producer and lifecycle contract owns kcpe_prep_modules, after the unchecked alias, seed, trigger and upstream-provisioning trace is completed?
- docs/evidence/unbuilt-product-audit-20261221/jobs.json:2581 — "title": "Supply the governed kcpe_prep_modules lifecycle",
- backend/src/exams/practice-tests.service.ts:40 — const modules = await this.prisma.kcpe_prep_modules.findMany({

### J090 — Supply the governed medical_records lifecycle

Group: needs_architecture; confidence: provisional; rows: unassigned.
Producer/store/contract reconciliation is engineering work, not automatic owner escalation. Where writer_result is unchecked this is a PROVISIONAL triage bucket, not proof that a new architecture decision is actually necessary.
One question: Which canonical producer and lifecycle contract owns medical_records, after the unchecked alias, seed, trigger and upstream-provisioning trace is completed?
- docs/evidence/unbuilt-product-audit-20261221/jobs.json:2614 — "title": "Supply the governed medical_records lifecycle",
- backend/src/boarding/boarding-catering.service.ts:180 — FROM public.medical_records mr

### J091 — Supply the governed plan_entitlements lifecycle

Group: needs_architecture; confidence: provisional; rows: unassigned.
Producer/store/contract reconciliation is engineering work, not automatic owner escalation. Where writer_result is unchecked this is a PROVISIONAL triage bucket, not proof that a new architecture decision is actually necessary.
One question: Which canonical producer and lifecycle contract owns plan_entitlements, after the unchecked alias, seed, trigger and upstream-provisioning trace is completed?
- docs/evidence/unbuilt-product-audit-20261221/jobs.json:2643 — "title": "Supply the governed plan_entitlements lifecycle",
- backend/src/platform/platform-quota-breaches.helper.ts:64 — JOIN plan_entitlements pe ON pe.plan_tier = pd.tier AND pe.feature_key = qc.counter_key

### J092 — Supply the governed supervision_rules lifecycle

Group: needs_architecture; confidence: provisional; rows: unassigned.
Producer/store/contract reconciliation is engineering work, not automatic owner escalation. Where writer_result is unchecked this is a PROVISIONAL triage bucket, not proof that a new architecture decision is actually necessary.
One question: Which canonical producer and lifecycle contract owns supervision_rules, after the unchecked alias, seed, trigger and upstream-provisioning trace is completed?
- docs/evidence/unbuilt-product-audit-20261221/jobs.json:2672 — "title": "Supply the governed supervision_rules lifecycle",
- backend/src/university/research-supervisor-facts.helper.ts:33 — const ruleRow = await tx.supervision_rules.findFirst({

### J093 — Supply the governed capstone_rules lifecycle

Group: needs_architecture; confidence: provisional; rows: unassigned.
Producer/store/contract reconciliation is engineering work, not automatic owner escalation. Where writer_result is unchecked this is a PROVISIONAL triage bucket, not proof that a new architecture decision is actually necessary.
One question: Which canonical producer and lifecycle contract owns capstone_rules, after the unchecked alias, seed, trigger and upstream-provisioning trace is completed?
- docs/evidence/unbuilt-product-audit-20261221/jobs.json:2702 — "title": "Supply the governed capstone_rules lifecycle",
- backend/src/university/university-research-capstone.helper.ts:61 — const row = await db.capstone_rules.findFirst({

### J094 — Supply the governed semesters lifecycle

Group: needs_architecture; confidence: provisional; rows: unassigned.
Producer/store/contract reconciliation is engineering work, not automatic owner escalation. Where writer_result is unchecked this is a PROVISIONAL triage bucket, not proof that a new architecture decision is actually necessary.
One question: Which canonical producer and lifecycle contract owns semesters, after the unchecked alias, seed, trigger and upstream-provisioning trace is completed?
- docs/evidence/unbuilt-product-audit-20261221/jobs.json:2731 — "title": "Supply the governed semesters lifecycle",
- backend/src/grades/grades-enrollments.service.ts:119 — (await this.prisma.semesters.findFirst({

### J095 — Supply the governed sports_team_members lifecycle

Group: needs_architecture; confidence: provisional; rows: unassigned.
Producer/store/contract reconciliation is engineering work, not automatic owner escalation. Where writer_result is unchecked this is a PROVISIONAL triage bucket, not proof that a new architecture decision is actually necessary.
One question: Which canonical producer and lifecycle contract owns sports_team_members, after the unchecked alias, seed, trigger and upstream-provisioning trace is completed?
- docs/evidence/unbuilt-product-audit-20261221/jobs.json:2765 — "title": "Supply the governed sports_team_members lifecycle",
- backend/src/activities/activities-sports.service.ts:15 — this.prisma.sports_team_members.count({

### J096 — Supply the governed staff_departments lifecycle

Group: needs_architecture; confidence: provisional; rows: unassigned.
Producer/store/contract reconciliation is engineering work, not automatic owner escalation. Where writer_result is unchecked this is a PROVISIONAL triage bucket, not proof that a new architecture decision is actually necessary.
One question: Which canonical producer and lifecycle contract owns staff_departments, after the unchecked alias, seed, trigger and upstream-provisioning trace is completed?
- docs/evidence/unbuilt-product-audit-20261221/jobs.json:2794 — "title": "Supply the governed staff_departments lifecycle",
- backend/src/departments/department-delete-guard.ts:46 — prisma.staff_departments.count({ where: { ...where, left_at: null } }),

### J097 — Supply the governed staff_leave_requests lifecycle

Group: needs_architecture; confidence: provisional; rows: unassigned.
Producer/store/contract reconciliation is engineering work, not automatic owner escalation. Where writer_result is unchecked this is a PROVISIONAL triage bucket, not proof that a new architecture decision is actually necessary.
One question: Which canonical producer and lifecycle contract owns staff_leave_requests, after the unchecked alias, seed, trigger and upstream-provisioning trace is completed?
- docs/evidence/unbuilt-product-audit-20261221/jobs.json:2825 — "title": "Supply the governed staff_leave_requests lifecycle",
- backend/src/principal/principal-approvals-list.service.ts:91 — const rows = await this.prisma.staff_leave_requests.findMany({

### J098 — Supply the governed student_achievements lifecycle

Group: needs_architecture; confidence: provisional; rows: unassigned.
Producer/store/contract reconciliation is engineering work, not automatic owner escalation. Where writer_result is unchecked this is a PROVISIONAL triage bucket, not proof that a new architecture decision is actually necessary.
One question: Which canonical producer and lifecycle contract owns student_achievements, after the unchecked alias, seed, trigger and upstream-provisioning trace is completed?
- docs/evidence/unbuilt-product-audit-20261221/jobs.json:2855 — "title": "Supply the governed student_achievements lifecycle",
- backend/src/students/students-profile-records.helper.ts:54 — prisma.student_achievements.findMany({

### J099 — Supply the governed student_certificates lifecycle

Group: needs_architecture; confidence: provisional; rows: unassigned.
Producer/store/contract reconciliation is engineering work, not automatic owner escalation. Where writer_result is unchecked this is a PROVISIONAL triage bucket, not proof that a new architecture decision is actually necessary.
One question: Which canonical producer and lifecycle contract owns student_certificates, after the unchecked alias, seed, trigger and upstream-provisioning trace is completed?
- docs/evidence/unbuilt-product-audit-20261221/jobs.json:2884 — "title": "Supply the governed student_certificates lifecycle",
- backend/src/students/students-profile-records.helper.ts:25 — prisma.student_certificates.findMany({

### J100 — Supply the governed subscription_plans lifecycle

Group: needs_architecture; confidence: provisional; rows: unassigned.
Producer/store/contract reconciliation is engineering work, not automatic owner escalation. Where writer_result is unchecked this is a PROVISIONAL triage bucket, not proof that a new architecture decision is actually necessary.
One question: Which canonical producer and lifecycle contract owns subscription_plans, after the unchecked alias, seed, trigger and upstream-provisioning trace is completed?
- docs/evidence/unbuilt-product-audit-20261221/jobs.json:2913 — "title": "Supply the governed subscription_plans lifecycle",
- backend/src/finance/finance-platform-writes.service.ts:65 — const plan = await this.prisma.subscription_plans.findUnique({

### J101 — Supply the governed thesis_submissions lifecycle

Group: needs_architecture; confidence: provisional; rows: unassigned.
Producer/store/contract reconciliation is engineering work, not automatic owner escalation. Where writer_result is unchecked this is a PROVISIONAL triage bucket, not proof that a new architecture decision is actually necessary.
One question: Which canonical producer and lifecycle contract owns thesis_submissions, after the unchecked alias, seed, trigger and upstream-provisioning trace is completed?
- docs/evidence/unbuilt-product-audit-20261221/jobs.json:2943 — "title": "Supply the governed thesis_submissions lifecycle",
- backend/src/university/university-dvc-dashboard.helper.ts:47 — prisma.thesis_submissions.count({ where: thesisWhere }),

### J102 — Supply the governed transport_handover_authorities lifecycle

Group: needs_architecture; confidence: provisional; rows: unassigned.
Producer/store/contract reconciliation is engineering work, not automatic owner escalation. Where writer_result is unchecked this is a PROVISIONAL triage bucket, not proof that a new architecture decision is actually necessary.
One question: Which canonical producer and lifecycle contract owns transport_handover_authorities, after the unchecked alias, seed, trigger and upstream-provisioning trace is completed?
- docs/evidence/unbuilt-product-audit-20261221/jobs.json:2973 — "title": "Supply the governed transport_handover_authorities lifecycle",
- backend/src/transport/transport-authorities.helper.ts:32 — const live = await db.transport_handover_authorities.findMany({
- deploy/selfhost/seed/e2e-principals-p7.sql:171 — INSERT INTO public.transport_handover_authorities (id, tenant_id, organization_id, student_id, recipient_ref,

### J103 — Supply the governed university_courses lifecycle

Group: needs_architecture; confidence: provisional; rows: unassigned.
Producer/store/contract reconciliation is engineering work, not automatic owner escalation. Where writer_result is unchecked this is a PROVISIONAL triage bucket, not proof that a new architecture decision is actually necessary.
One question: Which canonical producer and lifecycle contract owns university_courses, after the unchecked alias, seed, trigger and upstream-provisioning trace is completed?
- docs/evidence/unbuilt-product-audit-20261221/jobs.json:3002 — "title": "Supply the governed university_courses lifecycle",
- backend/src/university/university-chair-dashboard.helper.ts:27 — prisma.university_courses.count({

### J104 — Supply the governed university_hostels lifecycle

Group: needs_architecture; confidence: provisional; rows: unassigned.
Producer/store/contract reconciliation is engineering work, not automatic owner escalation. Where writer_result is unchecked this is a PROVISIONAL triage bucket, not proof that a new architecture decision is actually necessary.
One question: Which canonical producer and lifecycle contract owns university_hostels, after the unchecked alias, seed, trigger and upstream-provisioning trace is completed?
- docs/evidence/unbuilt-product-audit-20261221/jobs.json:3036 — "title": "Supply the governed university_hostels lifecycle",
- backend/src/boarding/boarding-hostels.service.ts:31 — return this.prisma.university_hostels.findMany({

### J105 — Supply the governed user_2fa lifecycle

Group: needs_architecture; confidence: provisional; rows: unassigned.
Producer/store/contract reconciliation is engineering work, not automatic owner escalation. Where writer_result is unchecked this is a PROVISIONAL triage bucket, not proof that a new architecture decision is actually necessary.
One question: Which canonical producer and lifecycle contract owns user_2fa, after the unchecked alias, seed, trigger and upstream-provisioning trace is completed?
- docs/evidence/unbuilt-product-audit-20261221/jobs.json:3065 — "title": "Supply the governed user_2fa lifecycle",
- backend/src/auth-ceremonies/credential-material-inventory.helper.ts:52 — 'user_2fa.secret': Prisma.sql`SELECT count(*)::int AS n FROM public.user_2fa WHERE secret IS NOT NULL`,

### J106 — Supply the governed invoice_items lifecycle

Group: needs_architecture; confidence: provisional; rows: unassigned.
Producer/store/contract reconciliation is engineering work, not automatic owner escalation. Where writer_result is unchecked this is a PROVISIONAL triage bucket, not proof that a new architecture decision is actually necessary.
One question: Which canonical producer and lifecycle contract owns invoice_items, after the unchecked alias, seed, trigger and upstream-provisioning trace is completed?
- docs/evidence/unbuilt-product-audit-20261221/jobs.json:3094 — "title": "Supply the governed invoice_items lifecycle",
- backend/src/finance/fee-structure-update.helper.ts:89 — tx.invoice_items.findFirst({
- backend/src/finance/captured-cash-quarantine.postgres.integration.spec.ts:122 — `INSERT INTO invoice_items (

### J107 — Supply the governed staff_subject_assignments lifecycle

Group: needs_architecture; confidence: provisional; rows: unassigned.
Producer/store/contract reconciliation is engineering work, not automatic owner escalation. Where writer_result is unchecked this is a PROVISIONAL triage bucket, not proof that a new architecture decision is actually necessary.
One question: Which canonical producer and lifecycle contract owns staff_subject_assignments, after the unchecked alias, seed, trigger and upstream-provisioning trace is completed?
- docs/evidence/unbuilt-product-audit-20261221/jobs.json:3127 — "title": "Supply the governed staff_subject_assignments lifecycle",
- backend/src/hod/hod-department-staff.service.ts:88 — await this.prisma.staff_subject_assignments.findMany({

### J108 — Supply the governed plan_instances lifecycle

Group: needs_architecture; confidence: provisional; rows: unassigned.
Producer/store/contract reconciliation is engineering work, not automatic owner escalation. Where writer_result is unchecked this is a PROVISIONAL triage bucket, not proof that a new architecture decision is actually necessary.
One question: Which canonical producer and lifecycle contract owns plan_instances, after the unchecked alias, seed, trigger and upstream-provisioning trace is completed?
- docs/evidence/unbuilt-product-audit-20261221/jobs.json:3159 — "title": "Supply the governed plan_instances lifecycle",
- backend/src/auth-calendar-billing/auth-calendar-billing.service.ts:156 — const instance = await this.prisma.plan_instances.findFirst({

### J109 — Supply the governed purchase_orders lifecycle

Group: needs_architecture; confidence: provisional; rows: unassigned.
Producer/store/contract reconciliation is engineering work, not automatic owner escalation. Where writer_result is unchecked this is a PROVISIONAL triage bucket, not proof that a new architecture decision is actually necessary.
One question: Which canonical producer and lifecycle contract owns purchase_orders, after the unchecked alias, seed, trigger and upstream-provisioning trace is completed?
- docs/evidence/unbuilt-product-audit-20261221/jobs.json:3192 — "title": "Supply the governed purchase_orders lifecycle",
- backend/src/finance/finance-procurement-analytics.helper.ts:62 — prisma.purchase_orders.count({

### J110 — Supply the governed suppliers lifecycle

Group: needs_architecture; confidence: provisional; rows: unassigned.
Producer/store/contract reconciliation is engineering work, not automatic owner escalation. Where writer_result is unchecked this is a PROVISIONAL triage bucket, not proof that a new architecture decision is actually necessary.
One question: Which canonical producer and lifecycle contract owns suppliers, after the unchecked alias, seed, trigger and upstream-provisioning trace is completed?
- docs/evidence/unbuilt-product-audit-20261221/jobs.json:3223 — "title": "Supply the governed suppliers lifecycle",
- backend/src/finance/finance-procurement-analytics.helper.ts:69 — prisma.suppliers.count({

### J111 — Supply the governed plan_feature_catalog lifecycle

Group: needs_architecture; confidence: provisional; rows: unassigned.
Producer/store/contract reconciliation is engineering work, not automatic owner escalation. Where writer_result is unchecked this is a PROVISIONAL triage bucket, not proof that a new architecture decision is actually necessary.
One question: Which canonical producer and lifecycle contract owns plan_feature_catalog, after the unchecked alias, seed, trigger and upstream-provisioning trace is completed?
- docs/evidence/unbuilt-product-audit-20261221/jobs.json:3254 — "title": "Supply the governed plan_feature_catalog lifecycle",
- backend/src/billing/billing-catalog.service.ts:16 — return this.prisma.plan_feature_catalog.findMany({

### J112 — Supply the governed plan_parameter_catalog lifecycle

Group: needs_architecture; confidence: provisional; rows: unassigned.
Producer/store/contract reconciliation is engineering work, not automatic owner escalation. Where writer_result is unchecked this is a PROVISIONAL triage bucket, not proof that a new architecture decision is actually necessary.
One question: Which canonical producer and lifecycle contract owns plan_parameter_catalog, after the unchecked alias, seed, trigger and upstream-provisioning trace is completed?
- docs/evidence/unbuilt-product-audit-20261221/jobs.json:3283 — "title": "Supply the governed plan_parameter_catalog lifecycle",
- backend/src/billing/billing-catalog.service.ts:25 — return this.prisma.plan_parameter_catalog.findMany({

### J113 — Supply the governed plan_addon_catalog lifecycle

Group: needs_architecture; confidence: provisional; rows: unassigned.
Producer/store/contract reconciliation is engineering work, not automatic owner escalation. Where writer_result is unchecked this is a PROVISIONAL triage bucket, not proof that a new architecture decision is actually necessary.
One question: Which canonical producer and lifecycle contract owns plan_addon_catalog, after the unchecked alias, seed, trigger and upstream-provisioning trace is completed?
- docs/evidence/unbuilt-product-audit-20261221/jobs.json:3312 — "title": "Supply the governed plan_addon_catalog lifecycle",
- backend/src/billing/billing-catalog.service.ts:34 — return this.prisma.plan_addon_catalog.findMany({

### J114 — Supply the governed plan_pricing_rules lifecycle

Group: needs_architecture; confidence: provisional; rows: unassigned.
Producer/store/contract reconciliation is engineering work, not automatic owner escalation. Where writer_result is unchecked this is a PROVISIONAL triage bucket, not proof that a new architecture decision is actually necessary.
One question: Which canonical producer and lifecycle contract owns plan_pricing_rules, after the unchecked alias, seed, trigger and upstream-provisioning trace is completed?
- docs/evidence/unbuilt-product-audit-20261221/jobs.json:3341 — "title": "Supply the governed plan_pricing_rules lifecycle",
- backend/src/billing/billing-catalog.service.ts:43 — return this.prisma.plan_pricing_rules.findMany({

### J115 — Supply the governed subject_catalog lifecycle

Group: needs_architecture; confidence: provisional; rows: unassigned.
Producer/store/contract reconciliation is engineering work, not automatic owner escalation. Where writer_result is unchecked this is a PROVISIONAL triage bucket, not proof that a new architecture decision is actually necessary.
One question: Which canonical producer and lifecycle contract owns subject_catalog, after the unchecked alias, seed, trigger and upstream-provisioning trace is completed?
- docs/evidence/unbuilt-product-audit-20261221/jobs.json:3370 — "title": "Supply the governed subject_catalog lifecycle",
- backend/src/billing/billing-subject-catalog.helper.ts:19 — await prisma.subject_catalog.findMany({

### J116 — Supply the governed kcse_results lifecycle

Group: needs_architecture; confidence: provisional; rows: unassigned.
Producer/store/contract reconciliation is engineering work, not automatic owner escalation. Where writer_result is unchecked this is a PROVISIONAL triage bucket, not proof that a new architecture decision is actually necessary.
One question: Which canonical producer and lifecycle contract owns kcse_results, after the unchecked alias, seed, trigger and upstream-provisioning trace is completed?
- docs/evidence/unbuilt-product-audit-20261221/jobs.json:3399 — "title": "Supply the governed kcse_results lifecycle",
- backend/src/analytics/kcse-analytics-scope.helper.ts:23 — const rows = await prisma.kcse_results.findMany({

### J117 — Supply the governed participation_indicator_definitions lifecycle

Group: needs_architecture; confidence: provisional; rows: unassigned.
Producer/store/contract reconciliation is engineering work, not automatic owner escalation. Where writer_result is unchecked this is a PROVISIONAL triage bucket, not proof that a new architecture decision is actually necessary.
One question: Which canonical producer and lifecycle contract owns participation_indicator_definitions, after the unchecked alias, seed, trigger and upstream-provisioning trace is completed?
- docs/evidence/unbuilt-product-audit-20261221/jobs.json:3428 — "title": "Supply the governed participation_indicator_definitions lifecycle",
- backend/src/analytics/participation-indicator-prisma.store.ts:66 — const row = await this.prisma.participation_indicator_definitions.findFirst(
- supabase/migrations/tests/lms_analytics_recognition_projections.test.mjs:125 — `INSERT INTO public.participation_indicator_definitions

### J118 — Supply the governed admission_policy_versions lifecycle

Group: needs_architecture; confidence: provisional; rows: unassigned.
Producer/store/contract reconciliation is engineering work, not automatic owner escalation. Where writer_result is unchecked this is a PROVISIONAL triage bucket, not proof that a new architecture decision is actually necessary.
One question: Which governed configuration operation materializes the school-supplied admission policy versions consumed by decisions and offers?
- docs/evidence/unbuilt-product-audit-20261221/jobs.json:3457 — "title": "Supply the governed admission_policy_versions lifecycle",
- backend/src/admissions/admissions-decision-helper.ts:232 — const policy = await tx.admission_policy_versions.findFirst({
- supabase/migrations/tests/admission_capacity_reservations.test.mjs:59 — INSERT INTO public.admission_policy_versions (id, tenant_id, organization_id, policy_kind, version, deadline_policy_ref, terms_version)
- features/feature-04-admissions.md:183 — - All state names (draft, submitted, additional-evidence-requested, under review, decided, offered, accepted, declined, withdrawn, expired, appealed) are examples of an owner-profile policy (Blueprint 7.2), not independently approved transitions; the school's admission policy, reasons, fairness rules, deadlines and appeal procedure are inputs (LB-07, LB-08), never platform defaults.

### J119 — Supply the governed admission_expiry_policy_versions lifecycle

Group: needs_architecture; confidence: provisional; rows: unassigned.
Producer/store/contract reconciliation is engineering work, not automatic owner escalation. Where writer_result is unchecked this is a PROVISIONAL triage bucket, not proof that a new architecture decision is actually necessary.
One question: Which existing configuration authority and operation publishes the expiry-policy version consumed by the expiry worker?
- docs/evidence/unbuilt-product-audit-20261221/jobs.json:3489 — "title": "Supply the governed admission_expiry_policy_versions lifecycle",
- backend/src/admissions/admissions-expiry.service.ts:58 — const policy = await this.prisma.admission_expiry_policy_versions.findFirst(
- supabase/migrations/tests/admission_offer_expiry.test.mjs:108 — INSERT INTO public.admission_expiry_policy_versions (id, tenant_id, organization_id, version, deadline_policy_ref)
- features/feature-04-admissions.md:136 — - **FR-010** (BP-APPLICATION-EXPIRE-001): The platform MUST apply an explicit application or offer expiry only under the approved versioned deadline and recovery policy. A device clock or message delivery failure MUST NOT expire an application; the exact school-local policy, accommodation and pending appeal state MUST be evaluated and retained for correction.

### J120 — Supply the governed admission_capacity_versions lifecycle

Group: needs_architecture; confidence: provisional; rows: unassigned.
Producer/store/contract reconciliation is engineering work, not automatic owner escalation. Where writer_result is unchecked this is a PROVISIONAL triage bucket, not proof that a new architecture decision is actually necessary.
One question: Which versioned programme-capacity configuration contract feeds admission_capacity_versions without duplicating authoritative reservations?
- docs/evidence/unbuilt-product-audit-20261221/jobs.json:3518 — "title": "Supply the governed admission_capacity_versions lifecycle",
- backend/src/admissions/admissions-capacity.service.ts:89 — const version = await this.prisma.admission_capacity_versions.findFirst({
- supabase/migrations/tests/admission_capacity_reservations.test.mjs:61 — INSERT INTO public.admission_capacity_versions (id, tenant_id, organization_id, programme_id, period_id, version, capacity)
- features/feature-04-admissions.md:121 — - **FR-005** (BP-ADMISSION-CAPACITY-RESERVE-001): The platform MUST reserve and release exact admission capacity atomically with the associated state, idempotency and audit result from authoritative reservations, not a mutable counter. Concurrent candidates MUST NOT reserve the last place twice, a lost response and expiry MUST release capacity once, and an ambiguous multi-step state MUST NOT appear as an accepted admission.

### J121 — Supply the governed admission_lead_policies lifecycle

Group: needs_architecture; confidence: provisional; rows: unassigned.
Producer/store/contract reconciliation is engineering work, not automatic owner escalation. Where writer_result is unchecked this is a PROVISIONAL triage bucket, not proof that a new architecture decision is actually necessary.
One question: Which approved lead-policy provisioning contract supplies this store while the paused public lead path stays denied?
- docs/evidence/unbuilt-product-audit-20261221/jobs.json:3548 — "title": "Supply the governed admission_lead_policies lifecycle",
- backend/src/admissions/admissions-lead-intake.service.ts:62 — const policy = await this.prisma.admission_lead_policies.findFirst({
- supabase/migrations/tests/admission_leads.test.mjs:61 — INSERT INTO public.admission_lead_policies
- features/feature-04-admissions.md:181 — - No leads are written today: the public contact form is paused under OWNER-LEGAL-001 Option A (LB-08-INTERIM), `POST /contact` answers 410 and persists nothing, and `contact-submission.service.ts` (the former raw-SQL `support_tickets` writer) has been removed; there is no lead entity, conversion or follow-up. The form stays paused before the release guard deploys; lead operations stay denied until the owner approves actor, outcome, data, claims, lawful basis, child boundary, abuse controls, channel, retention and owner (Blueprint 7.1).

### J122 — Supply the governed boarding_welfare_assignments lifecycle

Group: needs_architecture; confidence: provisional; rows: unassigned.
Producer/store/contract reconciliation is engineering work, not automatic owner escalation. Where writer_result is unchecked this is a PROVISIONAL triage bucket, not proof that a new architecture decision is actually necessary.
One question: Which purpose-scoped assignment issuer materializes the welfare audiences already required by the boarding spec?
- docs/evidence/unbuilt-product-audit-20261221/jobs.json:3577 — "title": "Supply the governed boarding_welfare_assignments lifecycle",
- backend/src/boarding/boarding-placement-list.helper.ts:91 — db.boarding_welfare_assignments.findMany({
- backend/src/common/graph-boarding-acceptance.spec.ts:511 — db.seed(
- features/feature-06-boarding.md:220 — | Read scope | House staff see roster, placement, occupancy and transitions only for their assigned dormitories; welfare content only with the welfare capability for that learner; guardians and learners see only their own projection once a later profile enables them. |

### J123 — Supply the governed boarding_placement_assignments lifecycle

Group: needs_architecture; confidence: provisional; rows: unassigned.
Producer/store/contract reconciliation is engineering work, not automatic owner escalation. Where writer_result is unchecked this is a PROVISIONAL triage bucket, not proof that a new architecture decision is actually necessary.
One question: Which governed house/placement assignment contract supplies the current resource relationship without granting authority from a role label?
- docs/evidence/unbuilt-product-audit-20261221/jobs.json:3607 — "title": "Supply the governed boarding_placement_assignments lifecycle",
- backend/src/boarding/boarding-placement-capability.helper.ts:28 — const grant = await db.boarding_placement_assignments.findFirst({
- backend/src/common/graph-boarding-acceptance.spec.ts:489 — db.seed('boarding_placement_assignments', [
- features/feature-06-boarding.md:106 — - **FR-002** (BP-BOARDING-PLACE-001): The platform MUST make a reviewed inclusive accommodation placement under capacity, eligibility and safeguarding policy. A generic school role or an availability count MUST NOT assign a bed; conflicting placements MUST be refused; private welfare data MUST be minimized in the placement; prior placement history MUST persist.

### J124 — Supply the governed profile_cells lifecycle

Group: needs_architecture; confidence: provisional; rows: unassigned.
Producer/store/contract reconciliation is engineering work, not automatic owner escalation. Where writer_result is unchecked this is a PROVISIONAL triage bucket, not proof that a new architecture decision is actually necessary.
One question: Which canonical producer and lifecycle contract owns profile_cells, after the unchecked alias, seed, trigger and upstream-provisioning trace is completed?
- docs/evidence/unbuilt-product-audit-20261221/jobs.json:3637 — "title": "Supply the governed profile_cells lifecycle",
- backend/src/cohort-profiles/profile-claims.service.ts:87 — const latest = await this.prisma.profile_cells.findFirst({

### J125 — Supply the governed cohort_members lifecycle

Group: needs_architecture; confidence: provisional; rows: unassigned.
Producer/store/contract reconciliation is engineering work, not automatic owner escalation. Where writer_result is unchecked this is a PROVISIONAL triage bucket, not proof that a new architecture decision is actually necessary.
One question: Which canonical producer and lifecycle contract owns cohort_members, after the unchecked alias, seed, trigger and upstream-provisioning trace is completed?
- docs/evidence/unbuilt-product-audit-20261221/jobs.json:3666 — "title": "Supply the governed cohort_members lifecycle",
- backend/src/cohort-profiles/profile-claims.service.ts:51 — const member = await this.prisma.cohort_members.findFirst({

### J126 — Supply the governed institution_schema_variants lifecycle

Group: needs_architecture; confidence: provisional; rows: unassigned.
Producer/store/contract reconciliation is engineering work, not automatic owner escalation. Where writer_result is unchecked this is a PROVISIONAL triage bucket, not proof that a new architecture decision is actually necessary.
One question: Which canonical producer and lifecycle contract owns institution_schema_variants, after the unchecked alias, seed, trigger and upstream-provisioning trace is completed?
- docs/evidence/unbuilt-product-audit-20261221/jobs.json:3696 — "title": "Supply the governed institution_schema_variants lifecycle",
- backend/src/locale-policy/locale-policy-level-structure.helper.ts:77 — const row = await tx.institution_schema_variants.findUnique({
- supabase/migrations/tests/BP-ACADEMIC-SUBJECT-001.effective-dates.test.mjs:70 — INSERT INTO institution_schema_variants (id, kind, code, name, version, institution_types, status, admitted_by_decision)

### J129 — Supply the governed security_entry_procedures lifecycle

Group: needs_architecture; confidence: provisional; rows: unassigned.
Producer/store/contract reconciliation is engineering work, not automatic owner escalation. Where writer_result is unchecked this is a PROVISIONAL triage bucket, not proof that a new architecture decision is actually necessary.
One question: Which canonical producer and lifecycle contract owns security_entry_procedures, after the unchecked alias, seed, trigger and upstream-provisioning trace is completed?
- docs/evidence/unbuilt-product-audit-20261221/jobs.json:3784 — "title": "Supply the governed security_entry_procedures lifecycle",
- backend/src/security-ops/security-visitor-entries.helper.ts:46 — const row = await prisma.security_entry_procedures.findFirst({
- backend/src/common/graph-security-operations-acceptance.spec.ts:48 — db.seed('security_entry_procedures', {

### J130 — Supply the governed security_round_assignments lifecycle

Group: needs_architecture; confidence: provisional; rows: unassigned.
Producer/store/contract reconciliation is engineering work, not automatic owner escalation. Where writer_result is unchecked this is a PROVISIONAL triage bucket, not proof that a new architecture decision is actually necessary.
One question: Which canonical producer and lifecycle contract owns security_round_assignments, after the unchecked alias, seed, trigger and upstream-provisioning trace is completed?
- docs/evidence/unbuilt-product-audit-20261221/jobs.json:3813 — "title": "Supply the governed security_round_assignments lifecycle",
- backend/src/security-ops/security-round-observations.helper.ts:59 — const own = await prisma.security_round_assignments.findFirst({
- backend/src/common/graph-security-operations-acceptance.spec.ts:68 — db.seed('security_round_assignments', {

### J132 — Supply the governed facility_work_order_types lifecycle

Group: needs_architecture; confidence: provisional; rows: unassigned.
Producer/store/contract reconciliation is engineering work, not automatic owner escalation. Where writer_result is unchecked this is a PROVISIONAL triage bucket, not proof that a new architecture decision is actually necessary.
One question: Which canonical producer and lifecycle contract owns facility_work_order_types, after the unchecked alias, seed, trigger and upstream-provisioning trace is completed?
- docs/evidence/unbuilt-product-audit-20261221/jobs.json:3872 — "title": "Supply the governed facility_work_order_types lifecycle",
- backend/src/security-ops/facility-work-orders.helper.ts:79 — const row = await prisma.facility_work_order_types.findFirst({
- backend/src/common/graph-security-operations-acceptance.spec.ts:62 — db.seed('facility_work_order_types', {

### J133 — Supply the governed facility_work_order_safety_decisions lifecycle

Group: needs_architecture; confidence: provisional; rows: unassigned.
Producer/store/contract reconciliation is engineering work, not automatic owner escalation. Where writer_result is unchecked this is a PROVISIONAL triage bucket, not proof that a new architecture decision is actually necessary.
One question: Which canonical producer and lifecycle contract owns facility_work_order_safety_decisions, after the unchecked alias, seed, trigger and upstream-provisioning trace is completed?
- docs/evidence/unbuilt-product-audit-20261221/jobs.json:3901 — "title": "Supply the governed facility_work_order_safety_decisions lifecycle",
- backend/src/security-ops/facility-work-orders.helper.ts:161 — const decision = await prisma.facility_work_order_safety_decisions.findFirst({
- backend/src/security-ops/facility-work-orders.controller.response-shape.spec.ts:73 — db.seed('facility_work_order_safety_decisions', {

### J134 — Supply the governed security_profile_versions lifecycle

Group: needs_architecture; confidence: provisional; rows: unassigned.
Producer/store/contract reconciliation is engineering work, not automatic owner escalation. Where writer_result is unchecked this is a PROVISIONAL triage bucket, not proof that a new architecture decision is actually necessary.
One question: Which canonical producer and lifecycle contract owns security_profile_versions, after the unchecked alias, seed, trigger and upstream-provisioning trace is completed?
- docs/evidence/unbuilt-product-audit-20261221/jobs.json:3930 — "title": "Supply the governed security_profile_versions lifecycle",
- backend/src/common/session-custody/security-profile-version.service.ts:38 — const row = await this.prisma.security_profile_versions.findUnique({

### J135 — Supply the governed entitlement_operation_maps lifecycle

Group: needs_architecture; confidence: provisional; rows: unassigned.
Producer/store/contract reconciliation is engineering work, not automatic owner escalation. Where writer_result is unchecked this is a PROVISIONAL triage bucket, not proof that a new architecture decision is actually necessary.
One question: Which canonical producer and lifecycle contract owns entitlement_operation_maps, after the unchecked alias, seed, trigger and upstream-provisioning trace is completed?
- docs/evidence/unbuilt-product-audit-20261221/jobs.json:3959 — "title": "Supply the governed entitlement_operation_maps lifecycle",
- backend/src/tenancy-lifecycle/entitlement-suspension.helper.ts:51 — const coverage = await tx.entitlement_operation_maps.groupBy({

### J138 — Supply the governed provider_operation_contracts lifecycle

Group: needs_architecture; confidence: provisional; rows: BP-BLUEPRINT-0472-001.
Producer/store/contract reconciliation is engineering work, not automatic owner escalation. Where writer_result is unchecked this is a PROVISIONAL triage bucket, not proof that a new architecture decision is actually necessary.
One question: Which canonical producer and lifecycle contract owns provider_operation_contracts, after the unchecked alias, seed, trigger and upstream-provisioning trace is completed?
- docs/evidence/unbuilt-product-audit-20261221/jobs.json:4046 — "title": "Supply the governed provider_operation_contracts lifecycle",
- backend/src/integrations/provider-callback.service.ts:140 — const row = await this.prisma.provider_operation_contracts.findUnique({
- backend/src/integrations/provider-callback-history-guard.postgres.integration.spec.ts:433 — INSERT INTO public.provider_operation_contracts

### J140 — Supply the governed operation_evidence_links lifecycle

Group: needs_architecture; confidence: provisional; rows: unassigned.
Producer/store/contract reconciliation is engineering work, not automatic owner escalation. Where writer_result is unchecked this is a PROVISIONAL triage bucket, not proof that a new architecture decision is actually necessary.
One question: Which canonical producer and lifecycle contract owns operation_evidence_links, after the unchecked alias, seed, trigger and upstream-provisioning trace is completed?
- docs/evidence/unbuilt-product-audit-20261221/jobs.json:4106 — "title": "Supply the governed operation_evidence_links lifecycle",
- backend/src/audit/api-provider-observability.service.ts:44 — const operations = await this.prisma.operation_evidence_links.findMany({

### J141 — Supply the governed conduct_purpose_grants lifecycle

Group: needs_architecture; confidence: provisional; rows: unassigned.
Producer/store/contract reconciliation is engineering work, not automatic owner escalation. Where writer_result is unchecked this is a PROVISIONAL triage bucket, not proof that a new architecture decision is actually necessary.
One question: Which grant issuer creates/revokes the exact conduct purpose partitions without treating general case access as authority?
- docs/evidence/unbuilt-product-audit-20261221/jobs.json:4135 — "title": "Supply the governed conduct_purpose_grants lifecycle",
- backend/src/disciplinary/conduct/conduct-allegation-read.service.ts:73 — const grants = await this.prisma.conduct_purpose_grants.findMany({
- backend/src/common/graph-conduct-due-process-acceptance.spec.ts:589 — return db.seed('conduct_purpose_grants', {
- features/feature-60-conduct-due-process.md:110 — - **FR-008** (BP-BLUEPRINT-0741-001): Conduct access MUST be partitioned by purpose (allegation, witness, protected evidence, safeguarding, appeal, outcome). School-admin, group-root and guardian roles MUST NOT gain universal access; each protected partition requires its exact current purpose grant.

### J142 — Supply the governed conduct_safety_assignments lifecycle

Group: needs_architecture; confidence: provisional; rows: unassigned.
Producer/store/contract reconciliation is engineering work, not automatic owner escalation. Where writer_result is unchecked this is a PROVISIONAL triage bucket, not proof that a new architecture decision is actually necessary.
One question: Which assignment issuer persists current independent safety authority for protective measures under school policy?
- docs/evidence/unbuilt-product-audit-20261221/jobs.json:4166 — "title": "Supply the governed conduct_safety_assignments lifecycle",
- backend/src/disciplinary/conduct/conduct-measure-review.helper.ts:51 — const rows = await prisma.conduct_safety_assignments.findMany({
- backend/src/common/graph-conduct-due-process-acceptance.spec.ts:550 — return db.seed('conduct_safety_assignments', {
- features/feature-60-conduct-due-process.md:104 — - **FR-002** (BP-BLUEPRINT-0735-001): An emergency protective measure MUST be a distinct record with the least restrictive approved action, an expiry or independent review-by time and a named safety authority; on expiry or missed review it MUST escalate for independent review and it MUST NOT appear in finding or sanction lists.

### J143 — Supply the governed lms_capability_profile lifecycle

Group: needs_architecture; confidence: provisional; rows: unassigned.
Producer/store/contract reconciliation is engineering work, not automatic owner escalation. Where writer_result is unchecked this is a PROVISIONAL triage bucket, not proof that a new architecture decision is actually necessary.
One question: Which canonical producer and lifecycle contract owns lms_capability_profile, after the unchecked alias, seed, trigger and upstream-provisioning trace is completed?
- docs/evidence/unbuilt-product-audit-20261221/jobs.json:4196 — "title": "Supply the governed lms_capability_profile lifecycle",
- backend/src/lms/lms-content-config.helper.ts:68 — const rows = await prisma.lms_capability_profile.findMany({
- supabase/migrations/tests/lms_content_publication_capability.test.mjs:327 — `INSERT INTO public.lms_capability_profile

### J144 — Supply the governed lms_external_resource_registry lifecycle

Group: needs_architecture; confidence: provisional; rows: unassigned.
Producer/store/contract reconciliation is engineering work, not automatic owner escalation. Where writer_result is unchecked this is a PROVISIONAL triage bucket, not proof that a new architecture decision is actually necessary.
One question: Which canonical producer and lifecycle contract owns lms_external_resource_registry, after the unchecked alias, seed, trigger and upstream-provisioning trace is completed?
- docs/evidence/unbuilt-product-audit-20261221/jobs.json:4226 — "title": "Supply the governed lms_external_resource_registry lifecycle",
- backend/src/lms/lms-content-config.helper.ts:44 — const rows = await prisma.lms_external_resource_registry.findMany({
- supabase/migrations/tests/lms_content_publication_capability.test.mjs:334 — `INSERT INTO public.lms_external_resource_registry

### J145 — Supply the governed lms_material_guardian_grants lifecycle

Group: needs_architecture; confidence: provisional; rows: unassigned.
Producer/store/contract reconciliation is engineering work, not automatic owner escalation. Where writer_result is unchecked this is a PROVISIONAL triage bucket, not proof that a new architecture decision is actually necessary.
One question: Which canonical producer and lifecycle contract owns lms_material_guardian_grants, after the unchecked alias, seed, trigger and upstream-provisioning trace is completed?
- docs/evidence/unbuilt-product-audit-20261221/jobs.json:4255 — "title": "Supply the governed lms_material_guardian_grants lifecycle",
- backend/src/lms/lms-guardian-grant.helper.ts:48 — const grants = await prisma.lms_material_guardian_grants.findMany({
- supabase/migrations/tests/lms_content_publication_capability.test.mjs:362 — `INSERT INTO public.lms_material_guardian_grants

### J146 — Supply the governed lms_accommodation_partitions lifecycle

Group: needs_architecture; confidence: provisional; rows: unassigned.
Producer/store/contract reconciliation is engineering work, not automatic owner escalation. Where writer_result is unchecked this is a PROVISIONAL triage bucket, not proof that a new architecture decision is actually necessary.
One question: Which canonical producer and lifecycle contract owns lms_accommodation_partitions, after the unchecked alias, seed, trigger and upstream-provisioning trace is completed?
- docs/evidence/unbuilt-product-audit-20261221/jobs.json:4284 — "title": "Supply the governed lms_accommodation_partitions lifecycle",
- backend/src/lms/lms-accommodation-partition.helper.ts:31 — const found = await tx.lms_accommodation_partitions.findFirst({
- supabase/migrations/tests/lms_version_provenance.test.mjs:152 — INSERT INTO public.lms_accommodation_partitions VALUES ('${P}', '${T}');`;

### J147 — Supply the governed tertiary_attendance_capability_grants lifecycle

Group: needs_architecture; confidence: provisional; rows: unassigned.
Producer/store/contract reconciliation is engineering work, not automatic owner escalation. Where writer_result is unchecked this is a PROVISIONAL triage bucket, not proof that a new architecture decision is actually necessary.
One question: Which principal-capability issuer materializes the exact offering/session attendance grant after aggregate reconciliation?
- docs/evidence/unbuilt-product-audit-20261221/jobs.json:4313 — "title": "Supply the governed tertiary_attendance_capability_grants lifecycle",
- backend/src/attendance/tertiary-attendance-decisions.helper.ts:86 — const grant = await prisma.tertiary_attendance_capability_grants.findFirst({
- features/feature-85-tertiary-attendance-capture.md:171 — | Attendance writers | Only the assigned lecturer or a delegate with the exact attendance capability for that offering and session version may capture or commit; the role (lecturer, registrar, dean) is not enough on its own. |

### J148 — Supply the governed tertiary_attendance_policy_rules lifecycle

Group: needs_architecture; confidence: provisional; rows: unassigned.
Producer/store/contract reconciliation is engineering work, not automatic owner escalation. Where writer_result is unchecked this is a PROVISIONAL triage bucket, not proof that a new architecture decision is actually necessary.
One question: Which canonical versioned attendance-policy aggregate supplies course rules without creating an unreviewed duplicate school-attendance aggregate?
- docs/evidence/unbuilt-product-audit-20261221/jobs.json:4342 — "title": "Supply the governed tertiary_attendance_policy_rules lifecycle",
- backend/src/attendance/tertiary-policy-rules.helper.ts:45 — return prisma.tertiary_attendance_policy_rules.findFirst({
- features/feature-85-tertiary-attendance-capture.md:97 — - **FR-003** (`BP-BLUEPRINT-0520-001`; control prerequisite; full-scope proposal, outside the pilot subset): Existing school-attendance, tertiary-registration and academic-period aggregates MUST be reconciled through an accepted domain and migration decision before course-attendance tables are added; every physical foreign key MUST preserve tenant AND leaf-school scope; a migration proposal with a cross-tenant key or an unreviewed duplicate aggregate MUST be rejected before schema execution.

### J149 — Supply the governed engagement_indicators lifecycle

Group: needs_architecture; confidence: provisional; rows: unassigned.
Producer/store/contract reconciliation is engineering work, not automatic owner escalation. Where writer_result is unchecked this is a PROVISIONAL triage bucket, not proof that a new architecture decision is actually necessary.
One question: Which canonical producer and lifecycle contract owns engagement_indicators, after the unchecked alias, seed, trigger and upstream-provisioning trace is completed?
- docs/evidence/unbuilt-product-audit-20261221/jobs.json:4371 — "title": "Supply the governed engagement_indicators lifecycle",
- backend/src/attendance/tertiary-engagement.service.ts:60 — const rows = await this.prisma.engagement_indicators.findMany({

### J150 — Supply the governed tertiary_lecturer_qualifications lifecycle

Group: needs_architecture; confidence: provisional; rows: unassigned.
Producer/store/contract reconciliation is engineering work, not automatic owner escalation. Where writer_result is unchecked this is a PROVISIONAL triage bucket, not proof that a new architecture decision is actually necessary.
One question: Which canonical producer and lifecycle contract owns tertiary_lecturer_qualifications, after the unchecked alias, seed, trigger and upstream-provisioning trace is completed?
- docs/evidence/unbuilt-product-audit-20261221/jobs.json:4400 — "title": "Supply the governed tertiary_lecturer_qualifications lifecycle",
- backend/src/university/university-catalogue-reads.helper.ts:176 — tx.tertiary_lecturer_qualifications.findMany({

### J151 — Supply the governed tertiary_delivery_providers lifecycle

Group: needs_architecture; confidence: provisional; rows: unassigned.
Producer/store/contract reconciliation is engineering work, not automatic owner escalation. Where writer_result is unchecked this is a PROVISIONAL triage bucket, not proof that a new architecture decision is actually necessary.
One question: Which canonical producer and lifecycle contract owns tertiary_delivery_providers, after the unchecked alias, seed, trigger and upstream-provisioning trace is completed?
- docs/evidence/unbuilt-product-audit-20261221/jobs.json:4429 — "title": "Supply the governed tertiary_delivery_providers lifecycle",
- backend/src/university/university-offering-publication.helper.ts:120 — const row = await tx.tertiary_delivery_providers.findFirst({

### J152 — Supply the governed tertiary_workload_rule_versions lifecycle

Group: needs_architecture; confidence: provisional; rows: unassigned.
Producer/store/contract reconciliation is engineering work, not automatic owner escalation. Where writer_result is unchecked this is a PROVISIONAL triage bucket, not proof that a new architecture decision is actually necessary.
One question: Which canonical producer and lifecycle contract owns tertiary_workload_rule_versions, after the unchecked alias, seed, trigger and upstream-provisioning trace is completed?
- docs/evidence/unbuilt-product-audit-20261221/jobs.json:4458 — "title": "Supply the governed tertiary_workload_rule_versions lifecycle",
- backend/src/university/university-lecturer-assignment.helper.ts:19 — const row = await tx.tertiary_workload_rule_versions.findFirst({

### J153 — Supply the governed tertiary_section_policies lifecycle

Group: needs_architecture; confidence: provisional; rows: unassigned.
Producer/store/contract reconciliation is engineering work, not automatic owner escalation. Where writer_result is unchecked this is a PROVISIONAL triage bucket, not proof that a new architecture decision is actually necessary.
One question: Which canonical producer and lifecycle contract owns tertiary_section_policies, after the unchecked alias, seed, trigger and upstream-provisioning trace is completed?
- docs/evidence/unbuilt-product-audit-20261221/jobs.json:4488 — "title": "Supply the governed tertiary_section_policies lifecycle",
- backend/src/university/university-registration-draft.service.ts:100 — tx.tertiary_section_policies.findFirst({

### J154 — Supply the governed tertiary_browse_policies lifecycle

Group: needs_architecture; confidence: provisional; rows: unassigned.
Producer/store/contract reconciliation is engineering work, not automatic owner escalation. Where writer_result is unchecked this is a PROVISIONAL triage bucket, not proof that a new architecture decision is actually necessary.
One question: Which canonical producer and lifecycle contract owns tertiary_browse_policies, after the unchecked alias, seed, trigger and upstream-provisioning trace is completed?
- docs/evidence/unbuilt-product-audit-20261221/jobs.json:4518 — "title": "Supply the governed tertiary_browse_policies lifecycle",
- backend/src/university/university-offering-browse.service.ts:93 — tx.tertiary_browse_policies.findFirst({

### J155 — Supply the governed tertiary_achievement_evidence lifecycle

Group: needs_architecture; confidence: provisional; rows: unassigned.
Producer/store/contract reconciliation is engineering work, not automatic owner escalation. Where writer_result is unchecked this is a PROVISIONAL triage bucket, not proof that a new architecture decision is actually necessary.
One question: Which canonical producer and lifecycle contract owns tertiary_achievement_evidence, after the unchecked alias, seed, trigger and upstream-provisioning trace is completed?
- docs/evidence/unbuilt-product-audit-20261221/jobs.json:4547 — "title": "Supply the governed tertiary_achievement_evidence lifecycle",
- backend/src/university/university-catalogue-reads.helper.ts:200 — tx.tertiary_achievement_evidence.findMany({

### J156 — Supply the governed tertiary_prerequisite_waivers lifecycle

Group: needs_architecture; confidence: provisional; rows: unassigned.
Producer/store/contract reconciliation is engineering work, not automatic owner escalation. Where writer_result is unchecked this is a PROVISIONAL triage bucket, not proof that a new architecture decision is actually necessary.
One question: Which canonical producer and lifecycle contract owns tertiary_prerequisite_waivers, after the unchecked alias, seed, trigger and upstream-provisioning trace is completed?
- docs/evidence/unbuilt-product-audit-20261221/jobs.json:4577 — "title": "Supply the governed tertiary_prerequisite_waivers lifecycle",
- backend/src/university/university-prerequisite-evaluation.helper.ts:113 — tx.tertiary_prerequisite_waivers.findMany({

### J157 — Supply the governed tertiary_waitlist_policies lifecycle

Group: needs_architecture; confidence: provisional; rows: unassigned.
Producer/store/contract reconciliation is engineering work, not automatic owner escalation. Where writer_result is unchecked this is a PROVISIONAL triage bucket, not proof that a new architecture decision is actually necessary.
One question: Which canonical producer and lifecycle contract owns tertiary_waitlist_policies, after the unchecked alias, seed, trigger and upstream-provisioning trace is completed?
- docs/evidence/unbuilt-product-audit-20261221/jobs.json:4606 — "title": "Supply the governed tertiary_waitlist_policies lifecycle",
- backend/src/university/university-waitlist.helper.ts:45 — const policy = await tx.tertiary_waitlist_policies.findFirst({

### J158 — Supply the governed tertiary_registration_policies lifecycle

Group: needs_architecture; confidence: provisional; rows: unassigned.
Producer/store/contract reconciliation is engineering work, not automatic owner escalation. Where writer_result is unchecked this is a PROVISIONAL triage bucket, not proof that a new architecture decision is actually necessary.
One question: Which canonical producer and lifecycle contract owns tertiary_registration_policies, after the unchecked alias, seed, trigger and upstream-provisioning trace is completed?
- docs/evidence/unbuilt-product-audit-20261221/jobs.json:4635 — "title": "Supply the governed tertiary_registration_policies lifecycle",
- backend/src/university/university-course-draft.helper.ts:134 — const policy = await tx.tertiary_registration_policies.findFirst({

### J159 — Supply the governed tertiary_late_transition_policies lifecycle

Group: needs_architecture; confidence: provisional; rows: unassigned.
Producer/store/contract reconciliation is engineering work, not automatic owner escalation. Where writer_result is unchecked this is a PROVISIONAL triage bucket, not proof that a new architecture decision is actually necessary.
One question: Which canonical producer and lifecycle contract owns tertiary_late_transition_policies, after the unchecked alias, seed, trigger and upstream-provisioning trace is completed?
- docs/evidence/unbuilt-product-audit-20261221/jobs.json:4665 — "title": "Supply the governed tertiary_late_transition_policies lifecycle",
- backend/src/university/university-registration-late-override.helper.ts:137 — const policy = await tx.tertiary_late_transition_policies.findFirst({

### J160 — Supply the governed competency_rule_versions lifecycle

Group: needs_architecture; confidence: provisional; rows: unassigned.
Producer/store/contract reconciliation is engineering work, not automatic owner escalation. Where writer_result is unchecked this is a PROVISIONAL triage bucket, not proof that a new architecture decision is actually necessary.
One question: Which programme/accreditor-rule upstream operation materializes competency_rule_versions rather than having the unit editor invent rules?
- docs/evidence/unbuilt-product-audit-20261221/jobs.json:4694 — "title": "Supply the governed competency_rule_versions lifecycle",
- backend/src/tvet/competency/tvet-competency-awards.helper.ts:23 — const row = await prisma.competency_rule_versions.findFirst({
- features/feature-91-tvet-competency.md:293 — - **Upstream:** programme/accreditor rule data (BPA-ACADEMIC-STRUCTURE), assessor qualification grants (BPA-PRINCIPAL-CAPABILITIES), evidence file lifecycle (BPB-API-FILE-ISSUANCE). **Downstream:** placement outcome (feature 92), transcript/standing (feature 90), award/certificate issuance features.

### J162 — Supply the governed competency_outcome_invalidations lifecycle

Group: needs_architecture; confidence: provisional; rows: unassigned.
Producer/store/contract reconciliation is engineering work, not automatic owner escalation. Where writer_result is unchecked this is a PROVISIONAL triage bucket, not proof that a new architecture decision is actually necessary.
One question: Which canonical producer and lifecycle contract owns competency_outcome_invalidations, after the unchecked alias, seed, trigger and upstream-provisioning trace is completed?
- docs/evidence/unbuilt-product-audit-20261221/jobs.json:4754 — "title": "Supply the governed competency_outcome_invalidations lifecycle",
- backend/src/tvet/competency/tvet-competency-projection.helper.ts:98 — await prisma.competency_outcome_invalidations.findMany({

### J163 — Supply the governed evidence_holds lifecycle

Group: needs_architecture; confidence: provisional; rows: unassigned.
Producer/store/contract reconciliation is engineering work, not automatic owner escalation. Where writer_result is unchecked this is a PROVISIONAL triage bucket, not proof that a new architecture decision is actually necessary.
One question: Which canonical producer and lifecycle contract owns evidence_holds, after the unchecked alias, seed, trigger and upstream-provisioning trace is completed?
- docs/evidence/unbuilt-product-audit-20261221/jobs.json:4783 — "title": "Supply the governed evidence_holds lifecycle",
- backend/src/files/usage/files-cleanup.helper.ts:191 — const hold = await tx.evidence_holds.findFirst({

### J164 — Supply the governed hr_staff_assignments lifecycle

Group: needs_architecture; confidence: provisional; rows: unassigned.
Producer/store/contract reconciliation is engineering work, not automatic owner escalation. Where writer_result is unchecked this is a PROVISIONAL triage bucket, not proof that a new architecture decision is actually necessary.
One question: Which canonical producer and lifecycle contract owns hr_staff_assignments, after the unchecked alias, seed, trigger and upstream-provisioning trace is completed?
- docs/evidence/unbuilt-product-audit-20261221/jobs.json:4813 — "title": "Supply the governed hr_staff_assignments lifecycle",
- backend/src/staff/employment-relationships-read.service.ts:52 — const assignments = await this.prisma.hr_staff_assignments.findMany({
- backend/src/staff/employment-relationships.controller.response-shape.spec.ts:69 — db.seed('hr_staff_assignments', {

### J165 — Supply the governed progression_policy_versions lifecycle

Group: needs_architecture; confidence: provisional; rows: unassigned.
Producer/store/contract reconciliation is engineering work, not automatic owner escalation. Where writer_result is unchecked this is a PROVISIONAL triage bucket, not proof that a new architecture decision is actually necessary.
One question: Which canonical producer and lifecycle contract owns progression_policy_versions, after the unchecked alias, seed, trigger and upstream-provisioning trace is completed?
- docs/evidence/unbuilt-product-audit-20261221/jobs.json:4842 — "title": "Supply the governed progression_policy_versions lifecycle",
- backend/src/learner-membership/learner-membership-transition.helper.ts:65 — const policy = await tx.progression_policy_versions.findFirst({
- backend/src/learner-membership/FR-012.progression-policy-versions.spec.ts:20 — world.prisma.seed('progression_policy_versions', {

### J166 — Supply the governed surface_offline_boundary lifecycle

Group: needs_architecture; confidence: provisional; rows: unassigned.
Producer/store/contract reconciliation is engineering work, not automatic owner escalation. Where writer_result is unchecked this is a PROVISIONAL triage bucket, not proof that a new architecture decision is actually necessary.
One question: Which canonical producer and lifecycle contract owns surface_offline_boundary, after the unchecked alias, seed, trigger and upstream-provisioning trace is completed?
- docs/evidence/unbuilt-product-audit-20261221/jobs.json:4871 — "title": "Supply the governed surface_offline_boundary lifecycle",
- backend/src/offline/offline-boundaries.helper.ts:146 — const rows = await this.prisma.surface_offline_boundary.findMany({

### J168 — Supply the governed access_duty_conflicts lifecycle

Group: needs_architecture; confidence: provisional; rows: unassigned.
Producer/store/contract reconciliation is engineering work, not automatic owner escalation. Where writer_result is unchecked this is a PROVISIONAL triage bucket, not proof that a new architecture decision is actually necessary.
One question: Which canonical producer and lifecycle contract owns access_duty_conflicts, after the unchecked alias, seed, trigger and upstream-provisioning trace is completed?
- docs/evidence/unbuilt-product-audit-20261221/jobs.json:4931 — "title": "Supply the governed access_duty_conflicts lifecycle",
- backend/src/auth/principal-grant.store.ts:204 — return client.access_duty_conflicts.findMany({

### J169 — Supply the governed report_card_issue_deliveries lifecycle

Group: needs_architecture; confidence: provisional; rows: unassigned.
Producer/store/contract reconciliation is engineering work, not automatic owner escalation. Where writer_result is unchecked this is a PROVISIONAL triage bucket, not proof that a new architecture decision is actually necessary.
One question: Which canonical producer and lifecycle contract owns report_card_issue_deliveries, after the unchecked alias, seed, trigger and upstream-provisioning trace is completed?
- docs/evidence/unbuilt-product-audit-20261221/jobs.json:4960 — "title": "Supply the governed report_card_issue_deliveries lifecycle",
- backend/src/record-boundaries/report-cards/report-card-issue-read.service.ts:135 — const rows = await this.prisma.report_card_issue_deliveries.findMany({

### J172 — Supply the governed capture_capabilities lifecycle

Group: needs_architecture; confidence: provisional; rows: unassigned.
Producer/store/contract reconciliation is engineering work, not automatic owner escalation. Where writer_result is unchecked this is a PROVISIONAL triage bucket, not proof that a new architecture decision is actually necessary.
One question: Which canonical producer and lifecycle contract owns capture_capabilities, after the unchecked alias, seed, trigger and upstream-provisioning trace is completed?
- docs/evidence/unbuilt-product-audit-20261221/jobs.json:5047 — "title": "Supply the governed capture_capabilities lifecycle",
- backend/src/staff/work-leave/work-leave-capture.helper.ts:72 — const setting = await deps.prisma.capture_capabilities.findFirst({
- backend/src/staff/work-leave/work-leave-time.controller.response-shape.spec.ts:29 — w.db.seed('capture_capabilities', {

### J173 — Supply the governed alumni_quiet_hours_policies lifecycle

Group: needs_architecture; confidence: provisional; rows: unassigned.
Producer/store/contract reconciliation is engineering work, not automatic owner escalation. Where writer_result is unchecked this is a PROVISIONAL triage bucket, not proof that a new architecture decision is actually necessary.
One question: Which canonical producer and lifecycle contract owns alumni_quiet_hours_policies, after the unchecked alias, seed, trigger and upstream-provisioning trace is completed?
- docs/evidence/unbuilt-product-audit-20261221/jobs.json:5076 — "title": "Supply the governed alumni_quiet_hours_policies lifecycle",
- backend/src/alumni/alumni-consent-dispatch.helper.ts:107 — const quiet = await deps.prisma.alumni_quiet_hours_policies.findFirst({

### J175 — Supply the governed restricted_funds lifecycle

Group: needs_architecture; confidence: provisional; rows: unassigned.
Producer/store/contract reconciliation is engineering work, not automatic owner escalation. Where writer_result is unchecked this is a PROVISIONAL triage bucket, not proof that a new architecture decision is actually necessary.
One question: Which canonical producer and lifecycle contract owns restricted_funds, after the unchecked alias, seed, trigger and upstream-provisioning trace is completed?
- docs/evidence/unbuilt-product-audit-20261221/jobs.json:5134 — "title": "Supply the governed restricted_funds lifecycle",
- backend/src/finance/restricted-fund-allocation.helper.ts:185 — const fund = await tx.restricted_funds.findFirst({

### J176 — Supply the governed alumni_event_feedback_grants lifecycle

Group: needs_architecture; confidence: provisional; rows: unassigned.
Producer/store/contract reconciliation is engineering work, not automatic owner escalation. Where writer_result is unchecked this is a PROVISIONAL triage bucket, not proof that a new architecture decision is actually necessary.
One question: Which canonical producer and lifecycle contract owns alumni_event_feedback_grants, after the unchecked alias, seed, trigger and upstream-provisioning trace is completed?
- docs/evidence/unbuilt-product-audit-20261221/jobs.json:5163 — "title": "Supply the governed alumni_event_feedback_grants lifecycle",
- backend/src/alumni/alumni-event-feedback.helper.ts:151 — const grant = await deps.prisma.alumni_event_feedback_grants.findFirst({

### J177 — Supply the governed alumni_metric_values lifecycle

Group: needs_architecture; confidence: provisional; rows: unassigned.
Producer/store/contract reconciliation is engineering work, not automatic owner escalation. Where writer_result is unchecked this is a PROVISIONAL triage bucket, not proof that a new architecture decision is actually necessary.
One question: Which canonical producer and lifecycle contract owns alumni_metric_values, after the unchecked alias, seed, trigger and upstream-provisioning trace is completed?
- docs/evidence/unbuilt-product-audit-20261221/jobs.json:5192 — "title": "Supply the governed alumni_metric_values lifecycle",
- backend/src/alumni-outcomes/alumni-metrics-state.helper.ts:31 — const value = await prisma.alumni_metric_values.findFirst({

### J178 — Supply the governed alumni_geography_projection lifecycle

Group: needs_architecture; confidence: provisional; rows: unassigned.
Producer/store/contract reconciliation is engineering work, not automatic owner escalation. Where writer_result is unchecked this is a PROVISIONAL triage bucket, not proof that a new architecture decision is actually necessary.
One question: Which canonical producer and lifecycle contract owns alumni_geography_projection, after the unchecked alias, seed, trigger and upstream-provisioning trace is completed?
- docs/evidence/unbuilt-product-audit-20261221/jobs.json:5221 — "title": "Supply the governed alumni_geography_projection lifecycle",
- backend/src/alumni-outcomes/alumni-geography.service.ts:50 — const latest = await this.prisma.alumni_geography_projection.findFirst({

### J179 — Supply the governed alumni_journey_evidence lifecycle

Group: needs_architecture; confidence: provisional; rows: unassigned.
Producer/store/contract reconciliation is engineering work, not automatic owner escalation. Where writer_result is unchecked this is a PROVISIONAL triage bucket, not proof that a new architecture decision is actually necessary.
One question: Which canonical producer and lifecycle contract owns alumni_journey_evidence, after the unchecked alias, seed, trigger and upstream-provisioning trace is completed?
- docs/evidence/unbuilt-product-audit-20261221/jobs.json:5250 — "title": "Supply the governed alumni_journey_evidence lifecycle",
- backend/src/alumni-outcomes/alumni-journeys.service.ts:29 — const rows = await this.prisma.alumni_journey_evidence.findMany({

### J180 — Supply the governed alumni_wire_prerequisites lifecycle

Group: needs_architecture; confidence: provisional; rows: unassigned.
Producer/store/contract reconciliation is engineering work, not automatic owner escalation. Where writer_result is unchecked this is a PROVISIONAL triage bucket, not proof that a new architecture decision is actually necessary.
One question: Which canonical producer and lifecycle contract owns alumni_wire_prerequisites, after the unchecked alias, seed, trigger and upstream-provisioning trace is completed?
- docs/evidence/unbuilt-product-audit-20261221/jobs.json:5279 — "title": "Supply the governed alumni_wire_prerequisites lifecycle",
- backend/src/alumni-outcomes/alumni-wires.service.ts:72 — ? await this.prisma.alumni_wire_prerequisites.findFirst({

### J181 — Supply the governed alumni_field_visibility_grants lifecycle

Group: needs_architecture; confidence: provisional; rows: unassigned.
Producer/store/contract reconciliation is engineering work, not automatic owner escalation. Where writer_result is unchecked this is a PROVISIONAL triage bucket, not proof that a new architecture decision is actually necessary.
One question: Which canonical producer and lifecycle contract owns alumni_field_visibility_grants, after the unchecked alias, seed, trigger and upstream-provisioning trace is completed?
- docs/evidence/unbuilt-product-audit-20261221/jobs.json:5308 — "title": "Supply the governed alumni_field_visibility_grants lifecycle",
- backend/src/alumni/alumni-profile-history.helper.ts:50 — deps.prisma.alumni_field_visibility_grants.findMany({

### J182 — Supply the governed alumni_purpose_grants lifecycle

Group: needs_architecture; confidence: provisional; rows: unassigned.
Producer/store/contract reconciliation is engineering work, not automatic owner escalation. Where writer_result is unchecked this is a PROVISIONAL triage bucket, not proof that a new architecture decision is actually necessary.
One question: Which canonical producer and lifecycle contract owns alumni_purpose_grants, after the unchecked alias, seed, trigger and upstream-provisioning trace is completed?
- docs/evidence/unbuilt-product-audit-20261221/jobs.json:5337 — "title": "Supply the governed alumni_purpose_grants lifecycle",
- backend/src/alumni/alumni-profile-history.helper.ts:64 — deps.prisma.alumni_purpose_grants.findMany({

### J183 — Supply the governed lms_discussion_policy_versions lifecycle

Group: needs_architecture; confidence: provisional; rows: unassigned.
Producer/store/contract reconciliation is engineering work, not automatic owner escalation. Where writer_result is unchecked this is a PROVISIONAL triage bucket, not proof that a new architecture decision is actually necessary.
One question: Which canonical producer and lifecycle contract owns lms_discussion_policy_versions, after the unchecked alias, seed, trigger and upstream-provisioning trace is completed?
- docs/evidence/unbuilt-product-audit-20261221/jobs.json:5366 — "title": "Supply the governed lms_discussion_policy_versions lifecycle",
- backend/src/lms/lms-discussion-policy.helper.ts:31 — const row = await tx.lms_discussion_policy_versions.findFirst({

### J184 — Supply the governed lms_discussion_holds lifecycle

Group: needs_architecture; confidence: provisional; rows: unassigned.
Producer/store/contract reconciliation is engineering work, not automatic owner escalation. Where writer_result is unchecked this is a PROVISIONAL triage bucket, not proof that a new architecture decision is actually necessary.
One question: Which canonical producer and lifecycle contract owns lms_discussion_holds, after the unchecked alias, seed, trigger and upstream-provisioning trace is completed?
- docs/evidence/unbuilt-product-audit-20261221/jobs.json:5395 — "title": "Supply the governed lms_discussion_holds lifecycle",
- backend/src/lms/lms-discussion-retention.service.ts:139 — const hold = await tx.lms_discussion_holds.findFirst({

### J185 — Supply the governed lms_discussion_retention_plan_items lifecycle

Group: needs_architecture; confidence: provisional; rows: unassigned.
Producer/store/contract reconciliation is engineering work, not automatic owner escalation. Where writer_result is unchecked this is a PROVISIONAL triage bucket, not proof that a new architecture decision is actually necessary.
One question: Which canonical producer and lifecycle contract owns lms_discussion_retention_plan_items, after the unchecked alias, seed, trigger and upstream-provisioning trace is completed?
- docs/evidence/unbuilt-product-audit-20261221/jobs.json:5424 — "title": "Supply the governed lms_discussion_retention_plan_items lifecycle",
- backend/src/lms/lms-discussion-retention.service.ts:73 — await tx.lms_discussion_retention_plan_items.findMany({

### J186 — Supply the governed lms_completion_evidence lifecycle

Group: needs_architecture; confidence: provisional; rows: unassigned.
Producer/store/contract reconciliation is engineering work, not automatic owner escalation. Where writer_result is unchecked this is a PROVISIONAL triage bucket, not proof that a new architecture decision is actually necessary.
One question: Which canonical producer and lifecycle contract owns lms_completion_evidence, after the unchecked alias, seed, trigger and upstream-provisioning trace is completed?
- docs/evidence/unbuilt-product-audit-20261221/jobs.json:5453 — "title": "Supply the governed lms_completion_evidence lifecycle",
- backend/src/lms/lms-unlocking-override.service.ts:60 — const evidence = await tx.lms_completion_evidence.findFirst({

### J188 — Supply the governed lms_measurement_evidence lifecycle

Group: needs_architecture; confidence: provisional; rows: unassigned.
Producer/store/contract reconciliation is engineering work, not automatic owner escalation. Where writer_result is unchecked this is a PROVISIONAL triage bucket, not proof that a new architecture decision is actually necessary.
One question: Which canonical producer and lifecycle contract owns lms_measurement_evidence, after the unchecked alias, seed, trigger and upstream-provisioning trace is completed?
- docs/evidence/unbuilt-product-audit-20261221/jobs.json:5512 — "title": "Supply the governed lms_measurement_evidence lifecycle",
- backend/src/lms/lms-offline-claims.service.ts:93 — const rows = await this.prisma.lms_measurement_evidence.findMany({

### J189 — Supply the governed lms_media_representations lifecycle

Group: needs_architecture; confidence: provisional; rows: unassigned.
Producer/store/contract reconciliation is engineering work, not automatic owner escalation. Where writer_result is unchecked this is a PROVISIONAL triage bucket, not proof that a new architecture decision is actually necessary.
One question: Which canonical producer and lifecycle contract owns lms_media_representations, after the unchecked alias, seed, trigger and upstream-provisioning trace is completed?
- docs/evidence/unbuilt-product-audit-20261221/jobs.json:5541 — "title": "Supply the governed lms_media_representations lifecycle",
- backend/src/lms/lms-offline-media.service.ts:49 — const rows = await this.prisma.lms_media_representations.findMany({

### J190 — Supply the governed lms_transfer_limits lifecycle

Group: needs_architecture; confidence: provisional; rows: unassigned.
Producer/store/contract reconciliation is engineering work, not automatic owner escalation. Where writer_result is unchecked this is a PROVISIONAL triage bucket, not proof that a new architecture decision is actually necessary.
One question: Which canonical producer and lifecycle contract owns lms_transfer_limits, after the unchecked alias, seed, trigger and upstream-provisioning trace is completed?
- docs/evidence/unbuilt-product-audit-20261221/jobs.json:5570 — "title": "Supply the governed lms_transfer_limits lifecycle",
- backend/src/lms/lms-offline-transfer.service.ts:68 — const row = await (tx ?? this.prisma).lms_transfer_limits.findFirst({

### J191 — Supply the governed lms_channel_authorizations lifecycle

Group: needs_architecture; confidence: provisional; rows: unassigned.
Producer/store/contract reconciliation is engineering work, not automatic owner escalation. Where writer_result is unchecked this is a PROVISIONAL triage bucket, not proof that a new architecture decision is actually necessary.
One question: Which canonical producer and lifecycle contract owns lms_channel_authorizations, after the unchecked alias, seed, trigger and upstream-provisioning trace is completed?
- docs/evidence/unbuilt-product-audit-20261221/jobs.json:5599 — "title": "Supply the governed lms_channel_authorizations lifecycle",
- backend/src/lms/lms-offline-channel.service.ts:70 — const row = await this.prisma.lms_channel_authorizations.findFirst({

### J192 — Supply the governed lms_video_provider_profiles lifecycle

Group: needs_architecture; confidence: provisional; rows: unassigned.
Producer/store/contract reconciliation is engineering work, not automatic owner escalation. Where writer_result is unchecked this is a PROVISIONAL triage bucket, not proof that a new architecture decision is actually necessary.
One question: Which canonical producer and lifecycle contract owns lms_video_provider_profiles, after the unchecked alias, seed, trigger and upstream-provisioning trace is completed?
- docs/evidence/unbuilt-product-audit-20261221/jobs.json:5628 — "title": "Supply the governed lms_video_provider_profiles lifecycle",
- backend/src/integrations/lms-video-provider-profile.service.ts:36 — const rows = await this.prisma.lms_video_provider_profiles.findMany({

### J193 — Supply the governed exchange_connections lifecycle

Group: needs_architecture; confidence: provisional; rows: unassigned.
Producer/store/contract reconciliation is engineering work, not automatic owner escalation. Where writer_result is unchecked this is a PROVISIONAL triage bucket, not proof that a new architecture decision is actually necessary.
One question: Which canonical producer and lifecycle contract owns exchange_connections, after the unchecked alias, seed, trigger and upstream-provisioning trace is completed?
- docs/evidence/unbuilt-product-audit-20261221/jobs.json:5658 — "title": "Supply the governed exchange_connections lifecycle",
- backend/src/export/provider-data-exchange-submission.helper.ts:66 — const connectionRow = await prisma.exchange_connections.findUnique({

### J194 — Supply the governed exchange_schema_versions lifecycle

Group: needs_architecture; confidence: provisional; rows: unassigned.
Producer/store/contract reconciliation is engineering work, not automatic owner escalation. Where writer_result is unchecked this is a PROVISIONAL triage bucket, not proof that a new architecture decision is actually necessary.
One question: Which canonical producer and lifecycle contract owns exchange_schema_versions, after the unchecked alias, seed, trigger and upstream-provisioning trace is completed?
- docs/evidence/unbuilt-product-audit-20261221/jobs.json:5687 — "title": "Supply the governed exchange_schema_versions lifecycle",
- backend/src/export/provider-data-exchange-submission.helper.ts:79 — const schemaRow = await prisma.exchange_schema_versions.findUnique({

### J195 — Supply the governed identifier_mappings lifecycle

Group: needs_architecture; confidence: provisional; rows: unassigned.
Producer/store/contract reconciliation is engineering work, not automatic owner escalation. Where writer_result is unchecked this is a PROVISIONAL triage bucket, not proof that a new architecture decision is actually necessary.
One question: Which canonical producer and lifecycle contract owns identifier_mappings, after the unchecked alias, seed, trigger and upstream-provisioning trace is completed?
- docs/evidence/unbuilt-product-audit-20261221/jobs.json:5716 — "title": "Supply the governed identifier_mappings lifecycle",
- backend/src/export/provider-data-exchange-import.helper.ts:82 — const rows = await prisma.identifier_mappings.findMany({

### J197 — Supply the governed webhook_event_types lifecycle

Group: needs_architecture; confidence: provisional; rows: unassigned.
Producer/store/contract reconciliation is engineering work, not automatic owner escalation. Where writer_result is unchecked this is a PROVISIONAL triage bucket, not proof that a new architecture decision is actually necessary.
One question: Which canonical producer and lifecycle contract owns webhook_event_types, after the unchecked alias, seed, trigger and upstream-provisioning trace is completed?
- docs/evidence/unbuilt-product-audit-20261221/jobs.json:5776 — "title": "Supply the governed webhook_event_types lifecycle",
- backend/src/integrations/integrations-webhooks-ceremony.helper.ts:29 — const approved = await prisma.webhook_event_types.findMany({

### J199 — Supply the governed redirect_allowlist lifecycle

Group: needs_architecture; confidence: provisional; rows: unassigned.
Producer/store/contract reconciliation is engineering work, not automatic owner escalation. Where writer_result is unchecked this is a PROVISIONAL triage bucket, not proof that a new architecture decision is actually necessary.
One question: Which canonical producer and lifecycle contract owns redirect_allowlist, after the unchecked alias, seed, trigger and upstream-provisioning trace is completed?
- docs/evidence/unbuilt-product-audit-20261221/jobs.json:5835 — "title": "Supply the governed redirect_allowlist lifecycle",
- backend/src/common/security-content/redirect-allowlist.service.ts:34 — const rows = await this.prisma.redirect_allowlist.findMany({

### J200 — Supply the governed release_evidence lifecycle

Group: needs_architecture; confidence: provisional; rows: unassigned.
Producer/store/contract reconciliation is engineering work, not automatic owner escalation. Where writer_result is unchecked this is a PROVISIONAL triage bucket, not proof that a new architecture decision is actually necessary.
One question: Which canonical producer and lifecycle contract owns release_evidence, after the unchecked alias, seed, trigger and upstream-provisioning trace is completed?
- docs/evidence/unbuilt-product-audit-20261221/jobs.json:5864 — "title": "Supply the governed release_evidence lifecycle",
- backend/src/auth/security-release-evidence.service.ts:43 — const rows = await this.prisma.release_evidence.findMany({

### J201 — Supply the governed subscription_policies lifecycle

Group: needs_architecture; confidence: provisional; rows: unassigned.
Producer/store/contract reconciliation is engineering work, not automatic owner escalation. Where writer_result is unchecked this is a PROVISIONAL triage bucket, not proof that a new architecture decision is actually necessary.
One question: Which canonical producer and lifecycle contract owns subscription_policies, after the unchecked alias, seed, trigger and upstream-provisioning trace is completed?
- docs/evidence/unbuilt-product-audit-20261221/jobs.json:5894 — "title": "Supply the governed subscription_policies lifecycle",
- backend/src/subscriptions/lifecycle/saas-lifecycle-store.helper.ts:190 — const rows = await tx.subscription_policies.findMany({

### J203 — Supply the governed sync_retained_reports lifecycle

Group: needs_architecture; confidence: provisional; rows: unassigned.
Producer/store/contract reconciliation is engineering work, not automatic owner escalation. Where writer_result is unchecked this is a PROVISIONAL triage bucket, not proof that a new architecture decision is actually necessary.
One question: Which canonical producer and lifecycle contract owns sync_retained_reports, after the unchecked alias, seed, trigger and upstream-provisioning trace is completed?
- docs/evidence/unbuilt-product-audit-20261221/jobs.json:5952 — "title": "Supply the governed sync_retained_reports lifecycle",
- backend/src/sync/sync-retained-report.service.ts:49 — const report = await this.prisma.sync_retained_reports.findFirst({

## waits

### J001 — Decide and reconcile the enabled enrolment store

Group: waits; confidence: task-supplied running dependency; rows: BP-ENROLMENT-CREATE-001.
The assigned task names this job as already running tonight. No independent scheduler state was queried; wait for its receipt rather than duplicate it.
Waits for: enrolment store move
- docs/evidence/unbuilt-product-audit-20261221/jobs.json:6 — "title": "Decide and reconcile the enabled enrolment store",

### J002 — Wire the single-learner enrolment membership action

Group: waits; confidence: task-supplied running dependency; rows: BP-ENROLMENT-CREATE-001.
The assigned task names this job as already running tonight. No independent scheduler state was queried; wait for its receipt rather than duplicate it.
Waits for: enrolment store move
- docs/evidence/unbuilt-product-audit-20261221/jobs.json:38 — "title": "Wire the single-learner enrolment membership action",

### J003 — Wire governed enrolment prerequisite authorization

Group: waits; confidence: task-supplied running dependency; rows: BP-ENROLMENT-CREATE-001.
The assigned task names this job as already running tonight. No independent scheduler state was queried; wait for its receipt rather than duplicate it.
Waits for: enrolment store move
- docs/evidence/unbuilt-product-audit-20261221/jobs.json:68 — "title": "Wire governed enrolment prerequisite authorization",

### J170 — Supply the governed release_operation_catalogue lifecycle

Group: waits; confidence: task-supplied running dependency; rows: unassigned.
The assigned task names this job as already running tonight. No independent scheduler state was queried; wait for its receipt rather than duplicate it.
Waits for: release catalogue pass
- docs/evidence/unbuilt-product-audit-20261221/jobs.json:4989 — "title": "Supply the governed release_operation_catalogue lifecycle",
- backend/src/release-control/release-control.helper.ts:136 — db.release_operation_catalogue.findMany({

### J187 — Supply the governed lms_offline_quiz_proofs lifecycle

Group: waits; confidence: task-supplied running dependency; rows: unassigned.
The assigned task names this job as already running tonight. No independent scheduler state was queried; wait for its receipt rather than duplicate it.
Waits for: quiz stack decision
- docs/evidence/unbuilt-product-audit-20261221/jobs.json:5483 — "title": "Supply the governed lms_offline_quiz_proofs lifecycle",
- backend/src/lms/lms-offline-quiz.service.ts:79 — const proofs = await this.prisma.lms_offline_quiz_proofs.findMany({
