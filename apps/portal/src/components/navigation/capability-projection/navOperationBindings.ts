/**
 * Explicit bindings from FIRST_SCHOOL_PORTAL_V1 list A. Other navigation
 * entries remain absent until an accepted operation is bound. Role labels
 * cannot admit an entry; filterNavigation also requires the live projection.
 * School access opens on revoke admission so containment remains reachable
 * when issue is unavailable. The page gates both mutations independently.
 */
export const NAV_OPERATION_BINDINGS: Readonly<Record<string, string>> = Object.freeze({
  '/admin/role-grants': 'BP-GRANT-REVOKE-001',
  // BP-UX-WORKFLOW-SURFACE-001: bound because the page header and the backend
  // handler (@SchoolCapability('BP-ATTENDANCE-POLICY-001'),
  // attendance-policy controller) name the same school-catalogue operation.
  // Insertion order is landing order: school access stays the grant home.
  '/attendance/policy': 'BP-ATTENDANCE-POLICY-001',
  // BP-UX-WORKFLOW-SURFACE-001 (#678): the roster page calls only the
  // learner-batch routes (@SchoolCapability('BP-LEARNER-ONBOARD-BATCH-001')).
  '/students/roster-batch': 'BP-LEARNER-ONBOARD-BATCH-001',
  // BP-UX-WORKFLOW-SURFACE-001: the school audit search page (AuditSearchPanel
  // scope="school") calls only GET /audit/search and POST /audit/search/snapshots,
  // both @SchoolCapability('BP-AUDIT-SEARCH-001') (audit-search-snapshot controller).
  '/admin/audit-search': 'BP-AUDIT-SEARCH-001',
  // BP-UX-WORKFLOW-SURFACE-001 (feature 01 read-back, INV-AUTHZ-046): the grades
  // manager (GradesManager -> GradeLifecycleWorkspace) reads back the published
  // projection through GET /academic-publication/grades/published, which a live
  // grant of BP-GRADE-PUBLISH-001 admits, so the publisher is not redirected away.
  '/grades/manager': 'BP-GRADE-PUBLISH-001',
  // The assessment detail page (AssessmentDetail -> GradeLifecycleReviewPanel)
  // reads GET /academic-publication/grades/review-queue,
  // @SchoolCapability('BP-GRADE-APPROVE-001'), and the history read-back.
  '/grades/assessment/:id': 'BP-GRADE-APPROVE-001',
  // INV-AUTHZ-046 roster read-back (feature 96, list A row 51): the committed
  // learner reads back on the student list, which is the effect of
  // BP-LEARNER-ONBOARD-BATCH-001 (composite with row 21 BP-ENROLMENT-CREATE-001,
  // FIRST_SCHOOL_PORTAL_V1_LIST_A_JOURNEY_MATRIX.md rows 51/21 and
  // features/feature-96-workflow-identity-enrolment.md). Without the binding
  // the administrator who just committed is redirected away from the record.
  '/students': 'BP-LEARNER-ONBOARD-BATCH-001',
  // INV-AUTHZ-046 withdrawal page (list A row 22): WithdrawLearnerPanel reads
  // GET /enrollments/:id/exit, @SchoolCapability('BP-PROGRESSION-WITHDRAW-001')
  // behind EnrolmentExitReadGuard (enrolment-exit.controller.ts), and the POST
  // it confirms is that same operation.
  '/academic/enrollments/:enrolmentId/withdraw': 'BP-PROGRESSION-WITHDRAW-001',
  // List A finance (finance_preparer in first-school-role.catalogue.ts). Each
  // screen calls only its operation's routes: FeeDraftsPage the fee-policy
  // draft routes (FeePolicyDraftAuthority, BP-FEE-POLICY-DRAFT-001);
  // ObligationIssuePage POST /finance/obligation-batches
  // (@FinanceCollectionRequirement('BP-INVOICE-ISSUE-001')); RecordSettlementPage
  // POST /finance/settlements/manual (finance.settlement.record_manual);
  // SettlementAllocationPage POST /finance/settlements/:id/allocations
  // (@FinanceCollectionRequirement('BP-PAYMENT-ALLOCATE-001')); CorrectionsPage
  // POST /finance/corrections (finance.correction.prepare) and its approvals
  // child; ReversalsPage POST /finance/reversals and its decision
  // (@FinanceCollectionRequirement('BP-PAYMENT-REVERSAL-001')).
  '/finance/collection/fee-drafts': 'BP-FEE-POLICY-DRAFT-001',
  '/finance/collection/issue': 'BP-INVOICE-ISSUE-001',
  '/finance/adjustments/settlements/new': 'BP-FIN-MANUAL-SETTLEMENT-001',
  '/finance/collection/settlements/:settlementId': 'BP-PAYMENT-ALLOCATE-001',
  '/finance/adjustments/corrections': 'BP-FIN-CORRECTION-001',
  '/finance/collection/reversals': 'BP-PAYMENT-REVERSAL-001',
  // List A academic setup (school_administrator in first-school-role.catalogue.ts).
  // Each screen calls only its operation's routes: CalendarVersionsPage the
  // /academic/calendars routes (academic-calendar-version.controller.ts,
  // BP-ACADEMIC-CALENDAR-001); LevelStructuresPage /academic/level-structures
  // (LOCALE_LEVEL_STRUCTURE_*, requirement BP-ACADEMIC-LEVEL-001) and
  // /settings/locale-policy (LOCALE_POLICY_READ, the same requirement);
  // SubjectVersionsPage /academic/subject-versions (LOCALE_SUBJECT_*,
  // BP-ACADEMIC-SUBJECT-001); CohortVersionsPage /academic/cohorts
  // (academic-cohort-version.controller.ts, BP-ACADEMIC-COHORT-001);
  // StaffAssignmentsPage /academic/assignments
  // (@SchoolCapability('BP-ACADEMIC-ASSIGNMENT-001')).
  '/academic/calendar-versions': 'BP-ACADEMIC-CALENDAR-001',
  '/settings/locale-policy/level-structures': 'BP-ACADEMIC-LEVEL-001',
  '/settings/locale-policy/subjects': 'BP-ACADEMIC-SUBJECT-001',
  '/academic/cohort-versions': 'BP-ACADEMIC-COHORT-001',
  '/academic/staff-assignments': 'BP-ACADEMIC-ASSIGNMENT-001',
});
