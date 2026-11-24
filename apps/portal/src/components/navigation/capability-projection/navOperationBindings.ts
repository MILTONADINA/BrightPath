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
});
