import { TENANT_OWNER_OPERATIONS } from '@brightpath/shared/capabilities';

/**
 * Explicit bindings from FIRST_SCHOOL_PORTAL_V1 list A. Other navigation
 * entries remain absent until an accepted operation is bound. Role labels
 * cannot admit an entry; filterNavigation also requires the live projection.
 * School access opens on revoke admission so containment remains reachable
 * when issue is unavailable. The page gates both mutations independently.
 */
export { TEACHER_NAV_DECLARATIONS } from './teacherEntries';

export const NAV_OPERATION_BINDINGS: Readonly<Record<string, string>> = Object.freeze({
  '/admin/role-grants': 'BP-GRANT-REVOKE-001',
  '/admin/core-subjects': 'academic.subject.write',
  // Feature 55: ProviderCallbackReceipts reads GET
  // /integrations/callbacks/receipts/:id, @StoredSchoolCapability(
  // 'provider.callback.receipt.read'). Kept after the school access grant home.
  '/admin/integrations/callbacks': 'provider.callback.receipt.read',
  // Feature 17 CAP-READ: the page lists GET /hr/employment-choices first.
  '/hr/employment-records': 'hr.employment.read',
  '/admin/progression-policy': 'progression.policy.versions.list',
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
  // List A assessment (school_administrator in first-school-role.catalogue.ts).
  // AssessmentPolicyManager publishes POST /academic/assessment-policies and
  // supersedes POST /academic/assessment-policies/:id/supersede, both
  // @SchoolCapability('BP-ASSESSMENT-POLICY-001') (academic-assessment-policy
  // controller). AssessmentDefinitionsPage defines POST /academic/assessments
  // and changes PUT /academic/assessments/:id, both
  // @SchoolCapability('BP-ASSESSMENT-DEFINE-001') (academic-structure
  // controller), and reads its pickers from GET
  // /academic/assessment-assignments/school under the same capability.
  '/academic/assessment-policies': 'BP-ASSESSMENT-POLICY-001',
  '/academic/assessment-definitions': 'BP-ASSESSMENT-DEFINE-001',
  // FeeItemsPage calls only GET/POST /finance/fee-items and POST
  // /finance/fee-items/:id/supersede (@FinanceCollectionRequirement('BP-FEE-ITEM-001'),
  // finance.fee.draft -> BP-FEE-ITEM-001 in role-grant-module-adapters.ts).
  '/finance/collection/fee-items': 'BP-FEE-ITEM-001',
  // LedgerReportsPage calls only GET /finance/ledger-reports/settlements
  // (@FinanceAdjustmentsOperation('finance.report.view') -> BP-FIN-VIEW-001),
  // held by finance_preparer and finance_approver.
  '/finance/adjustments/reports': 'BP-FIN-VIEW-001',
  // J109/J110: board entry only; the server checks each distinct write duty.
  '/finance/suppliers': 'BP-FIN-VIEW-001',
  '/finance/purchases': 'BP-FIN-VIEW-001',
  // ReportProjectionView calls only GET /reports/:projection (feature 37,
  // BP-REPORT-VIEW-001, school_administrator), @SchoolCapability on
  // report-projection.controller.ts. The named page comes first so a
  // report-only principal lands on a page that exists (feature 01 FR-020).
  '/principal/reports/projections/assessment-mean-scores': 'BP-REPORT-VIEW-001',
  '/principal/reports/projections': 'BP-REPORT-VIEW-001',
  // List A staff invitations (school_administrator in first-school-role.catalogue.ts):
  // IdentityInvitationsPage calls POST /identity/invitations
  // (@SchoolCapability('BP-INVITATION-ISSUE-001')) and revokes only the invitation
  // it just issued through POST /identity/invitations/:id/revoke
  // (@SchoolCapability('BP-INVITATION-REVOKE-001')); issue is the page's entry.
  '/identity/invitations': 'BP-INVITATION-ISSUE-001',
  // List A row 50: LearnerOnboardPage calls POST
  // /schools/:organizationId/learner-onboarding (@SchoolCapability('BP-LEARNER-ONBOARD-001')).
  '/students/onboard': 'BP-LEARNER-ONBOARD-001',
  // List A platform operator (platform_operator in first-school-role.catalogue.ts;
  // PLATFORM-scope grants). ProvisioningStatusPage calls POST
  // /platform/tenants/provision and its status read (tenant.provision);
  // PlatformTenantRestrictionPage POST /platform/tenants/:tenantId/restrictions
  // and .../lift (tenant.restrict, tenant.restrict.lift -> BP-TENANT-RESTRICT-001);
  // PlatformTenantLifecyclePage's activation dialog POST
  // /platform/tenants/:tenantId/subscriptions (saas.activate -> BP-SAAS-ACTIVATE-001);
  // SignalDashboard GET /ops/signals/:journey (ops.signal.read -> BP-OPS-SIGNAL-001).
  '/platform-admin/tenants/provisioning': 'BP-TENANT-PROVISION-001',
  // Platform route operations bind the exact catalogue id, not a requirement or role.
  '/platform-admin/plan-features': 'platform.plan_entitlements.list',
  '/platform-admin/duty-rules': 'access.duty_rules.platform.draft_list',
  '/admin/duty-rules': 'access.duty_rules.school.draft_list',
  '/platform-admin/tenants/:id/restriction': 'BP-TENANT-RESTRICT-001',
  '/platform-admin/tenants/:id/lifecycle': 'BP-SAAS-ACTIVATE-001',
  '/platform-admin/signals': 'BP-OPS-SIGNAL-001',
  // SV-4: the acting school's named grant, not a role label.
  '/settings/locale-policy/schema-variants': 'academic.level.read',
  // FR-018b: shown to the operator who holds tenant activation; the server
  // decides the drafting and publishing duties.
  '/platform-admin/cancellation-terms': 'BP-SAAS-ACTIVATE-001',
  // Feature 55 (J056): PerformanceMetricsDashboard reads GET /platform/performance,
  // admitted by the platform performance duty (roster entry plus live grant).
  '/platform-admin/performance': 'platform.performance.read',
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
  '/academic/options': 'BP-ACADEMIC-SUBJECT-001',
  '/academic/selections': 'BP-ENROLMENT-CREATE-001',
  '/academic/staff-assignments': 'BP-ACADEMIC-ASSIGNMENT-001',
  // List A teacher entry: ConfiguredSessionMark -> useConfiguredMarking ->
  // openConfiguredSession calls POST /attendance/configured-sessions,
  // @SchoolCapability('BP-ATTENDANCE-SESSION-001') in
  // backend/src/attendance/attendance-configured-session.controller.ts:57.
  // Append to preserve existing grant homes. The legacy teacher attendance,
  // assessment and grade-entry screens do not call these first-school handlers.
  '/teacher/attendance/configured': 'BP-ATTENDANCE-SESSION-001',
  // A3 versioned GradeEntry reads GET /academic-publication/grades/drafts/:assessmentId/cohort
  // and saves PUT /academic-publication/grades/drafts/:assessmentId/:learnerId,
  // @SchoolCapability('BP-GRADE-DRAFT-001') in
  // backend/src/academic-publication/academic-publication-grades.controller.ts:60,83.
  // Append after attendance so existing grant landing routes stay unchanged.
  '/grades/class-entry': 'BP-GRADE-DRAFT-001',
  // INV-AUTHZ-343 / -344: the platform operator's own route operation, never the
  // school requirement it shares. AdministratorInvitationPage calls only POST
  // /platform/tenants/:tenantId/administrator-invitations, which the handler
  // authorizes by a live platform grant. Appended last: no grant home moves.
  '/platform-admin/administrator-invitations': 'identity.platform_administrator.invitation_issue',
  // Feature 18 FR-019.a: the approver's own page. GET /finance/corrections and
  // /:id admit the preparer or the approver; the decision needs the APPROVE duty.
  '/finance/adjustments/corrections/approvals': 'BP-FIN-CORRECTION-001:APPROVE',
  // Feature 31 FR-033.a: the statement dialog reads
  // /finance/students/list-for-statements and /finance/students/:id/statement,
  // both @SchoolCapability('BP-STATEMENT-VIEW-001').
  '/finance/reports': 'BP-STATEMENT-VIEW-001',
  // Feature 03 LearnerRecordsPage calls /learner-records; drafting is the
  // activity result, participation or certificate grant (FR-018).
  '/records/learners': 'activity.result.record',
  '/records/learning-access': 'lms.access.list',
  '/tertiary/registration-rules': 'tertiary.registration_policy.draft',
  '/records/lms-governance': 'lms.governance.lms_capability_profile.manage',
  '/records/evidence-holds': 'file.evidence_hold.manage',
  '/platform-admin/webhook-retention': 'ops.webhook_retention.manage',
  '/platform-admin/job-retention': 'ops.job_retention.manage',
  // Feature 62 StaffRecordsPage calls /staffing/schools/:organizationId/... and
  // the milestone definitions; the other families are in NAV_ALSO_ADMITS.
  '/records/staff': 'department.manage',
  '/finance/funds': 'finance.fund.allocate',
  // J175: ContributionLinks calls only /alumni/contributions/finance-links, each
  // @AdmitsSchoolGrant of this named grant.
  '/finance/contribution-links': 'alumni.contribution.link-finance',
  // Feature 63 ParticipationDefinitionsPage calls
  // /analytics/participation/definition-drafts and definition-versions. The
  // catalogue operation; who publishes is the school-named approver.
  '/records/participation-indicators': 'analytics.participation_definition.version_list',
  // Feature 41 FR-009e: the tenant owner's screens, admitted by the operations
  // the projection answers for the recorded owner (FR-009d). Appended last.
  '/owner/schools/topology': TENANT_OWNER_OPERATIONS['school.rename'],
  '/owner/billing': TENANT_OWNER_OPERATIONS['tenant.lifecycle.read'],
  // Feature 36 J108: the owner's way to the cancel control.
  '/settings/billing/standing': TENANT_OWNER_OPERATIONS['tenant.lifecycle.read'],
  '/owner/settings/domain': TENANT_OWNER_OPERATIONS['tenant.slug.claim'],
  // Feature 38 FR-015.b: the page calls only /transport/handover-authorities
  // routes, each @AdmitsSchoolGrant of this named grant. Appended last.
  '/transport/handover-authorities': 'transport.handover_authority.manage',
  // Feature 33 AC-MENU-IR: SecurityIncidentReview lists incidents through
  // GET /security-ops/incidents, @RequireSecurityCapability('security.incident.review').
  '/security/incidents': 'security.incident.review',
  // Feature 77 FR-030: the policies screen reads only under the stored read grant.
  '/university/governance/research': 'university.research_policy.read',
  // Feature 77 FR-035: the decision list is read under the stored read grant.
  '/university/governance/research-decisions': 'university.research_decision.read',
  '/university/governance/research-supervisors': 'university.research_supervisor.record',
  // Feature 32 (PROVISIONAL): the staff recruitment screens, each bound to the
  // stored school capability its act needs. GET /me/capabilities answers these
  // ids only on a non-restricted stack. Appended last: no grant home moves.
  '/portal/staff/recruitment/policies': 'recruitment.policy.manage',
  '/portal/staff/recruitment/requisitions': 'recruitment.requisition.publish',
  '/portal/staff/recruitment/applications': 'recruitment.application.review',
  '/portal/staff/recruitment/interviews': 'recruitment.interview.score',
  '/portal/staff/recruitment/decisions': 'recruitment.decision.record',
  '/portal/staff/recruitment/offers': 'recruitment.offer.issue',
  '/portal/staff/recruitment/conversion': 'recruitment.conversion.complete',
  // Feature 09 J009/J010 (PROVISIONAL): the drafter of audiences and quiet
  // hours holds the stored grant; the named signer's entry is NAV_ALSO_ADMITS.
  '/communication/audiences': 'communication.dispatch',
  '/communication/quiet-hours': 'communication.dispatch',
  '/communication/recipient-links': 'communication.dispatch',
  '/owner/settings/custom-domain': TENANT_OWNER_OPERATIONS['tenant.domain.claim'],
  '/owner/settings/lifecycle': TENANT_OWNER_OPERATIONS['tenant.lifecycle.read'],
  '/owner/settings/cancellation': TENANT_OWNER_OPERATIONS['tenant.cancel'],
  // Feature 88 FR-025: the course catalogue, opened by either named course
  // grant (see NAV_ALSO_ADMITS). Appended last: no grant home moves.
  '/university/course-catalogue': 'university.course.draft',
  '/university/academic-structure': 'academic.structure.manage',
  // Feature 24 SV-8: the routes ask the owner's school-record authority.
  '/owner/schools/institution-type': TENANT_OWNER_OPERATIONS['school.rename'],
  // Feature 77 FR-025-AC-THESIS-SCREEN: the stored school grant.
  '/university/dvc/dashboard': 'university.research.thesis.read',
  // operator claims and signals
  '/platform-admin/tenant-claims': 'profile.claims.tenant_read',
  '/platform-admin/check-claims': 'profile.claims.check',
  '/platform-admin/record-budget': 'profile.budget.record',
  '/platform-admin/submit-locale': 'profile.locale.evidence_submit',
  '/platform-admin/admit-locale': 'profile.locale.admit',
  '/platform-admin/draft-inventory': 'ops.signal_inventory.draft',
  '/platform-admin/approve-inventory': 'ops.signal_inventory.approve',
  '/platform-admin/cohort-members': 'release.cohort_membership.draft_list',
  // Feature 33 (PROVISIONAL): the facilities screens, each bound to the stored
  // school capability its reads need. Appended last: no grant home moves.
  '/security/work-order-types': 'facility.workorder.manage',
  '/security/site-safety': 'facility.workorder.manage',
  '/security/entry-procedures': 'security.visitor.record',
  '/security/round-appointments': 'security.round.record',
  '/security/record-round': 'security.round.record',
  '/security/retention-policies': 'security.visitor.record',
  // P1-3: ClassesManagement reads /classes/form/* and posts /classes, both under
  // the BP-ACADEMIC-COHORT-001 school grant. Appended last: no grant home moves.
  '/admin/classes': 'BP-ACADEMIC-COHORT-001',
  '/university/research-catalogue': 'university.research_catalogue.activation_list',
  '/tertiary/academic-periods': 'tertiary.academic_period.draft',
  '/tertiary/enrolments': 'tertiary.enrolment.create',
  // J160-AUTHORITY-DATA: AuthorityRulesPage, for the people the school gave it.
  '/tvet/authority-rules': 'tvet.regulator_authority.read',
  // Feature 19 (J076): PaymentStatusPage reads GET /payments/initiations and
  // /payments/status/:reference, @AdmitsSchoolGrant('finance.payment_status.read').
  '/finance/payment-status': 'finance.payment_status.read',
  // Feature 16 (J082 way in): CurrentTransitionPage reads GET /employment-exit/staff
  // and the current transition, both @AdmitsSchoolGrant('employment.exit.read').
  '/employment/current-transition': 'employment.exit.read',
  // Feature 67 FR-013 GovernedRecordsPage calls /lms/governed/*; the other
  // drafting grants and the approvers' list are in NAV_ALSO_ADMITS.
  '/lms/governed-records': 'lms.discussion.hold.draft',
  // Feature 09 FR-024.a: named school grants. The moderation case list is opened
  // by triage (a view-only holder is in NAV_OPENS_BY_LINK); EmergencyConsolePage
  // opens for any emergency duty (NAV_ALSO_ADMITS). Appended last.
  '/communication/moderation': 'communication.moderation.triage',
  '/communication/emergency': 'communication.emergency.initiate',
  // b0101 operator actions (J028-J034): the operator pages.
  '/platform-admin/release-control': 'release.manifest.read',
  '/platform-admin/operator-terms': 'saas.trial.start',
});

// J111: keep the staging-only grant out of the release vocabulary. Both the
// menu and the route still check portalRouteInBuild and a fresh projection.
export const SURFACE_BINDINGS: Readonly<Record<string, string>> = Object.freeze({
  ...NAV_OPERATION_BINDINGS,
  '/platform-admin/feature-catalogue': 'platform.feature_catalogue.list',
  // b0101: the payment list (GET /finance/payments) admits the named school
  // grant finance.report.view, which its release requirement publishes.
  '/finance/payments': 'finance.report.view',
  // Feature 30 AS-GL4: the screen reads and creates under the
  // BP-ACADEMIC-LEVEL-001 school grant. Appended last: no grant home moves.
  '/admin/grade-levels': 'BP-ACADEMIC-LEVEL-001',
  // P5-44: the school capability each screen's read or write asks. The owner
  // creates institutions; see NAV_ALSO_ADMITS.
  '/organization/institutions': 'institution_model.policy_version.read',
  '/settings/country': 'settings.country_profile.select',
  '/settings/locale': 'settings.labels.manage',
  '/platform-admin/country-profiles': 'platform.country_profile.publish',
});

/**
 * Pages other duties also open. The binding stays the page's first id; each duty
 * here reads the same page without holding it (FinanceReversals approval,
 * FeePolicyDraftReadAuthority, any emergency duty of feature 09 FR-024.a).
 */
export const NAV_ALSO_ADMITS: Readonly<Record<string, string | readonly string[]>> = Object.freeze({
  '/tertiary/registration-rules': [
    'tertiary.registration_policy.publish',
    'tertiary.late_transition_policy.draft',
    'tertiary.late_transition_policy.publish',
  ],
  '/records/lms-governance': [
    'lms.governance.lms_external_resource_registry.manage',
    'lms.governance.lms_transfer_limits.manage',
  ],
  '/tertiary/academic-periods': 'tertiary.academic_period.publish',
  '/finance/funds': 'finance.fund.correct',
  '/finance/collection/reversals': 'BP-PAYMENT-REVERSAL-001:APPROVE',
  '/admin/core-subjects': ['academic.subject.read', 'academic.subject_catalogue.draft_list'],
  '/organization/institutions': [
    'institution_model.policy_version.publish',
    'institution_model.taxonomy_version.read',
    'institution_model.taxonomy_version.append',
    TENANT_OWNER_OPERATIONS['school.create'],
  ],
  '/finance/collection/fee-drafts': 'BP-FEE-POLICY-PUBLISH-001',
  '/university/course-catalogue': 'university.course.publish',
  '/security/site-safety': 'facility.workorder.complete',
  // Each kind of retained record has its own capability (feature 33 FR-030).
  '/security/retention-policies': ['security.round.record', 'security.incident.review'],
  // The other drafting grants, and the named approvers (FR-019, SR-010).
  '/records/learners': [
    'activity.participation.record',
    'learner.certificate_record.version.draft',
    'learner.record.version.list',
  ],
  '/lms/governed-records': [
    'lms.discussion.retention_plan.draft',
    'lms.offline.quiz.proof.draft',
    // A named approver of any of the three families is answered this list.
    'lms.governed.record.list',
  ],
  '/records/staff': [
    'staffing.subject_assignment.version.draft',
    'institution.milestone_definition.version.draft',
    'staffing.department_membership.version.list',
    'staffing.subject_assignment.version.list',
    'institution.milestone_definition.version.list',
  ],
  // Every other capability whose records the authority rules screen shows.
  '/tvet/authority-rules': [
    'tvet.regulator_authority.version',
    'tvet.accreditor_vocabulary.read',
    'tvet.accreditor_vocabulary.version',
    'tvet.certification_rule.read',
    'university.curriculum_rule.read',
  ],
  '/communication/emergency': [
    'communication.emergency.confirm',
    'communication.emergency.exception',
    'communication.emergency.escalate',
    'communication.emergency.cancel',
    'communication.emergency.close',
  ],
  '/communication/audiences': 'BP-COMMS-AUDIENCE-PUBLISH-001',
  '/communication/quiet-hours': 'BP-COMMS-QUIET-HOURS-SIGN-001',
});

/**
 * Pages a duty may open only from a link it was sent: the route guard admits it,
 * and no menu entry or landing page is offered for it (feature 09 FR-024.a).
 */
export const NAV_OPENS_BY_LINK: Readonly<Record<string, string>> = Object.freeze({
  '/communication/moderation': 'communication.moderation.view',
});

/** Does `admitted` hold the by-link duty of a route that `owns` accepts? */
export function opensByLink(admitted: ReadonlySet<string>, owns: (route: string) => boolean): boolean {
  return Object.entries(NAV_OPENS_BY_LINK).some(([route, id]) => owns(route) && admitted.has(id));
}

/** Does `admitted` open `route`, whose binding is `bound`? */
export function opensRoute(route: string, bound: string, admitted: ReadonlySet<string>): boolean {
  const also = Object.prototype.hasOwnProperty.call(NAV_ALSO_ADMITS, route) ? NAV_ALSO_ADMITS[route] : undefined;
  const alternatives = additionalOperatorDuties(route);
  return [bound, also ?? [], ...alternatives].flat().some((id) => admitted.has(id));
}

// operator release control: only the corresponding panel opens inside a shared page.
export function additionalOperatorDuties(route: string): readonly string[] {
  switch (route) {
    case '/platform-admin/release-control': return ['release.cohort.read', 'release.manifest.draft', 'release.manifest.admit', 'release.manifest.transition'];
    case '/platform-admin/operator-terms': return ['saas.suspend.apply', 'saas.suspend.lift'];
    default: return [];
  }
}
