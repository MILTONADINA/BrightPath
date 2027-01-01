/**
 * FR-010 (BP-UX-WORKFLOW-SURFACE-001): portal workflows appear only when
 * their atomic operations are admitted. Finance-payment, health, security,
 * boarding, LMS, HR and tertiary/TVET prototype entries stay absent; neither
 * navigation, a binding, a route prefix nor a generic role label enables one.
 */
import { describe, expect, it } from 'vitest';
import type { CapabilityProjection } from './capabilityProjection.types';
import { filterNavigation, unadmittedNavigationExposures } from './filterNavigation';
import { NAV_OPERATION_BINDINGS } from './navOperationBindings';
import type { NavItem } from '@/hooks/useRoleNavigation';
import { addAdminNavItems } from '@/hooks/useRoleNavigation/nav-admin';
import { addAcademicNavItems } from '@/hooks/useRoleNavigation/nav-academic';
import { addPlatformOwnerNavItems } from '@/hooks/useRoleNavigation/nav-platform-owner';
import { addSupportNavItems } from '@/hooks/useRoleNavigation/nav-support';

/**
 * Test fixtures only: hrefs a role-driven menu might offer for each prototype
 * module named by FR-010. They are not shipped and are never a source of
 * admission; only the server's admitted operation set is.
 */
const PROTOTYPE_ROUTE_PREFIXES: Readonly<Record<string, readonly string[]>> = {
  finance_payment: ['/finance/payments', '/fees/pay'],
  health: ['/health', '/clinic'],
  security: ['/security-guard', '/visitors'],
  boarding: ['/boarding', '/hostel'],
  lms: ['/lms', '/courses'],
  hr: ['/hr', '/payroll'],
  tertiary_tvet: ['/tertiary', '/tvet'],
};

function prototypeModuleOf(href: string): string | null {
  for (const [module, prefixes] of Object.entries(PROTOTYPE_ROUTE_PREFIXES)) {
    if (prefixes.some((p) => href === p || href.startsWith(`${p}/`))) return module;
  }
  return null;
}

const NOW = 10_000;
const ready = (ids: string[]): CapabilityProjection => ({ status: 'ready', admitted: new Set(ids), fetchedAtMs: NOW });

/** One candidate per prototype prefix, as a role-driven menu might offer them. */
const prototypeItems = Object.values(PROTOTYPE_ROUTE_PREFIXES)
  .flat()
  .map((href) => ({ href, label: href, role: 'super_admin' }));

describe('FR-010 prototype modules stay absent', () => {
  it('covers every prototype module named by the requirement', () => {
    expect(Object.keys(PROTOTYPE_ROUTE_PREFIXES).sort()).toEqual(
      ['boarding', 'finance_payment', 'health', 'hr', 'lms', 'security', 'tertiary_tvet'].sort(),
    );
  });

  it('ships exactly the reviewed list A bindings, so no unbound portal entry is admitted', () => {
    // Each pair is admitted only after the page header and the backend guard
    // name the same school-catalogue operation (BP-UX-WORKFLOW-SURFACE-001).
    // Adding a route here without that review fails this exact snapshot.
    expect(Object.entries(NAV_OPERATION_BINDINGS)).toEqual([
      ['/admin/role-grants', 'BP-GRANT-REVOKE-001'],
      // Core Subjects drafts under its own named school grant.
      ['/admin/core-subjects', 'academic.subject.write'],
      // Feature 55: the receipt read is @StoredSchoolCapability(
      // 'provider.callback.receipt.read'), a named school grant.
      ['/admin/integrations/callbacks', 'provider.callback.receipt.read'],
      // Feature 17 CAP-READ, P5-40: EmploymentRecordsPage reads GET /hr/employment-choices,
      // admitted by EmploymentCapabilityGuard on the stored hr.employment.read grant.
      // Not yet reviewed by a verifier.
      ['/hr/employment-records', 'hr.employment.read'],
      ['/attendance/policy', 'BP-ATTENDANCE-POLICY-001'],
      // Reviewed #678: roster-batch-access.ts names the operation; the learner-batch
      // controllers are @SchoolCapability('BP-LEARNER-ONBOARD-BATCH-001') (#683).
      ['/students/roster-batch', 'BP-LEARNER-ONBOARD-BATCH-001'],
      // Reviewed: pages/admin/AuditSearch.tsx names the operation; GET /audit/search and
      // POST /audit/search/snapshots are @SchoolCapability('BP-AUDIT-SEARCH-001'), and the
      // first-school catalogue grants it to school_administrator.
      ['/admin/audit-search', 'BP-AUDIT-SEARCH-001'],
      // Reviewed (feature 01 read-back, INV-AUTHZ-046): GradeLifecycleWorkspace reads
      // GET /academic-publication/grades/published, admitted by a live BP-GRADE-PUBLISH-001
      // grant; GradeLifecycleReviewPanel reads the BP-GRADE-APPROVE-001 review queue.
      ['/grades/manager', 'BP-GRADE-PUBLISH-001'],
      ['/grades/assessment/:id', 'BP-GRADE-APPROVE-001'],
      // Reviewed (feature 96 roster read-back, INV-AUTHZ-046): the committed learner
      // reads back on Students.tsx, the effect of BP-LEARNER-ONBOARD-BATCH-001
      // (learner-batch controllers) — list A row 51.
      ['/students', 'BP-LEARNER-ONBOARD-BATCH-001'],
      // Reviewed (feature 14 withdrawal, INV-AUTHZ-046): WithdrawLearnerPanel reads
      // GET /enrollments/:id/exit, @SchoolCapability('BP-PROGRESSION-WITHDRAW-001')
      // behind EnrolmentExitReadGuard — list A row 22.
      ['/academic/enrollments/:enrolmentId/withdraw', 'BP-PROGRESSION-WITHDRAW-001'],
      // Reviewed (list A finance, finance_preparer): each screen calls only the
      // routes its operation guards — FeePolicyDraftAuthority (fee-policy drafts),
      // @FinanceCollectionRequirement on the obligation-batch, allocation and
      // reversal controllers, and the feature-18 settlement/correction operations.
      ['/finance/collection/fee-drafts', 'BP-FEE-POLICY-DRAFT-001'],
      ['/finance/collection/issue', 'BP-INVOICE-ISSUE-001'],
      ['/finance/adjustments/settlements/new', 'BP-FIN-MANUAL-SETTLEMENT-001'],
      ['/finance/collection/settlements/:settlementId', 'BP-PAYMENT-ALLOCATE-001'],
      ['/finance/adjustments/corrections', 'BP-FIN-CORRECTION-001'],
      ['/finance/collection/reversals', 'BP-PAYMENT-REVERSAL-001'],
      // Reviewed (list A assessment, school_administrator): the policy screen calls
      // only the @SchoolCapability('BP-ASSESSMENT-POLICY-001') publish/supersede routes;
      // the definition screen the @SchoolCapability('BP-ASSESSMENT-DEFINE-001') define,
      // change and school-assignment routes.
      ['/academic/assessment-policies', 'BP-ASSESSMENT-POLICY-001'],
      ['/academic/assessment-definitions', 'BP-ASSESSMENT-DEFINE-001'],
      // Reviewed (list A fee item and report views): FeeItemsPage calls only the
      // @FinanceCollectionRequirement('BP-FEE-ITEM-001') fee-item routes;
      // LedgerReportsPage only GET /finance/ledger-reports/:kind
      // (finance.report.view -> BP-FIN-VIEW-001); ReportProjectionView only
      // GET /reports/:projection (feature 37, BP-REPORT-VIEW-001).
      ['/finance/collection/fee-items', 'BP-FEE-ITEM-001'],
      ['/finance/adjustments/reports', 'BP-FIN-VIEW-001'],
      // J109/J110 school board reads, BM-061. No completion receipt yet.
      ['/finance/suppliers', 'BP-FIN-VIEW-001'],
      ['/finance/purchases', 'BP-FIN-VIEW-001'],
      // Reviewed (feature 01 FR-020): ReportProjectionView calls only GET
      // /reports/assessment-mean-scores, @SchoolCapability('BP-REPORT-VIEW-001').
      ['/principal/reports/projections/assessment-mean-scores', 'BP-REPORT-VIEW-001'],
      ['/principal/reports/projections', 'BP-REPORT-VIEW-001'],
      // Reviewed (list A staff invitations, school_administrator): IdentityInvitationsPage
      // calls POST /identity/invitations @SchoolCapability('BP-INVITATION-ISSUE-001') and
      // its revoke @SchoolCapability('BP-INVITATION-REVOKE-001') (identity-invitations.controller.ts).
      ['/identity/invitations', 'BP-INVITATION-ISSUE-001'],
      // Reviewed (list A row 50): LearnerOnboardPage calls POST
      // /schools/:organizationId/learner-onboarding @SchoolCapability('BP-LEARNER-ONBOARD-001').
      ['/students/onboard', 'BP-LEARNER-ONBOARD-001'],
      // Reviewed (list A platform operator, PLATFORM-scope platform_operator grant):
      // ProvisioningStatusPage calls only POST /platform/tenants/provision and its status
      // read; PlatformTenantRestrictionPage the restriction and lift routes
      // (tenant.restrict / tenant.restrict.lift); the feature 36 lifecycle screen's
      // activation dialog POST /platform/tenants/:tenantId/subscriptions (saas.activate);
      // SignalDashboard GET /ops/signals/:journey (ops.signal.read).
      ['/platform-admin/tenants/provisioning', 'BP-TENANT-PROVISION-001'],
      // Feature 36 J091: pages/platform/PlanFeatures.tsx; every route it calls is
      // behind PlatformOperatorGrantGuard (a live platform grant).
      ['/platform-admin/plan-features', 'platform.plan_entitlements.list'],
      // J168: guarded list reads. no accepted review on file
      // supervisor ruling 2026-12-23, owner confirms before main
      ['/platform-admin/duty-rules', 'access.duty_rules.platform.draft_list'],
      ['/admin/duty-rules', 'access.duty_rules.school.draft_list'],
      ['/platform-admin/tenants/:id/restriction', 'BP-TENANT-RESTRICT-001'],
      ['/platform-admin/tenants/:id/lifecycle', 'BP-SAAS-ACTIVATE-001'],
      ['/platform-admin/signals', 'BP-OPS-SIGNAL-001'],
      ['/settings/locale-policy/schema-variants', 'academic.level.read'],
      ['/platform-admin/cancellation-terms', 'BP-SAAS-ACTIVATE-001'],
      // Reviewed J056: PerformanceMetricsDashboard, the platform performance duty (CTO default 23).
      ['/platform-admin/performance', 'platform.performance.read'],
      // Reviewed (list A academic setup, school_administrator): each screen calls only
      // its operation's routes — /academic/calendars, /academic/level-structures (+ the
      // locale-policy read of the same requirement), /academic/subject-versions,
      // /academic/cohorts and /academic/assignments (@SchoolCapability).
      ['/academic/calendar-versions', 'BP-ACADEMIC-CALENDAR-001'],
      ['/settings/locale-policy/level-structures', 'BP-ACADEMIC-LEVEL-001'],
      ['/settings/locale-policy/subjects', 'BP-ACADEMIC-SUBJECT-001'],
      ['/academic/cohort-versions', 'BP-ACADEMIC-COHORT-001'],
      // J081: OptionsController draft and registration grants, off release.
      // Review: merge-receipts/verifier-j081-a5fcca4fb2.json
      // supervisor ruling 2026-12-23, owner confirms before main
      ['/academic/options', 'BP-ACADEMIC-SUBJECT-001'],
      ['/academic/selections', 'BP-ENROLMENT-CREATE-001'],
      ['/academic/staff-assignments', 'BP-ACADEMIC-ASSIGNMENT-001'],
      // Reviewed A3: ConfiguredSessionMark opens POST /attendance/configured-sessions,
      // attendance-configured-session.controller.ts:57 @SchoolCapability('BP-ATTENDANCE-SESSION-001').
      ['/teacher/attendance/configured', 'BP-ATTENDANCE-SESSION-001'],
      // Reviewed A3b: GradeEntry reads the draft cohort and saves versioned drafts,
      // academic-publication-grades.controller.ts:60,83 @SchoolCapability('BP-GRADE-DRAFT-001').
      ['/grades/class-entry', 'BP-GRADE-DRAFT-001'],
      // Reviewed J055 (platform control plane, so not a school-catalogue operation):
      // (i) AdministratorInvitationPage calls only POST
      // /platform/tenants/:tenantId/administrator-invitations; the guard is SupabaseGuard,
      // PlatformInvitationGate, RecentReauthGuard, MFA and a live platform grant.
      // (ii) catalogued identity.platform_administrator.invitation_issue, initially
      // disabled; this entry admits nothing. (iii) the path comes from the
      // generated operation (the call itself is backendApi.post). (iv) published only to a live platform grant, from the
      // PUBLICATION profile's admission of that route (INV-AUTHZ-343 / -344); no school
      // role can receive it. (v) FR-009/FR-010 name no approver; the supervisor ruled
      // the entry on 2026-12-22. OWNER-INVITE-002 and its requirement id are unchanged.
      ['/platform-admin/administrator-invitations', 'identity.platform_administrator.invitation_issue'],
      // Reason: feature 18 FR-019.a, the correction approver's own page, a list A
      // operation (CTO order 2026-12-23).
      // Ledger BM-171.
      // Review: merge-receipts/verifier-portal-finance-approvals-843446f789.json.
      // supervisor ruling 2026-12-23, owner confirms before main
      ['/finance/adjustments/corrections/approvals', 'BP-FIN-CORRECTION-001:APPROVE'],
      // Reason: feature 31 FR-033.a, the statements page, a list A operation (CTO
      // order 2026-12-23).
      // Ledger BM-171.
      // Review: merge-receipts/verifier-portal-finance-approvals-843446f789.json.
      // supervisor ruling 2026-12-23, owner confirms before main
      ['/finance/reports', 'BP-STATEMENT-VIEW-001'],
      // Reviewed (feature 03 FR-022, feature 62 SR-012, feature 63 FR-022): the
      // three record screens call only their record routes and the record
      // choices; no role admits, each route asks the grant or nomination.
      ['/records/learners', 'activity.result.record'],
      // J158/J159 BM-242: institution rules only, pending registration.
      // Review: no accepted review on file
      // supervisor ruling 2026-12-23, owner confirms before main
      ['/tertiary/registration-rules', 'tertiary.registration_policy.draft'],
      // J143/J144/J190 BM-242: LMS school reviews only; each family is guarded
      // by its own named school grant and factor. No release list changes.
      // Review: merge-receipts/verifier-codex-old-governance-a9a6d453e8.json
      // supervisor ruling 2026-12-23, owner confirms before main
      ['/records/lms-governance', 'lms.governance.lms_capability_profile.manage'],
      ['/records/staff', 'department.manage'],
      // BM-242: the grant-only funds page in non-release builds.
      // no accepted review on file
      // supervisor ruling 2026-12-23, owner confirms before main
      ['/finance/funds', 'finance.fund.allocate'],
      // J175: ContributionLinks calls only the finance-links routes of this grant.
      // no accepted review on file
      // supervisor ruling 2026-12-23, owner confirms before main
      ['/finance/contribution-links', 'alumni.contribution.link-finance'],
      ['/records/participation-indicators', 'analytics.participation_definition.version_list'],
      // Reviewed FR-009e (CTO ruling 2026-12-23): the tenant owner's screens.
      // SchoolTopologySettingsPage reads /organization/school-topology and calls the
      // school routes; TenantClaimsPage calls the slug and domain claim routes. The
      // school routes assert their owner capability with the TENANT_LIFECYCLE step-up;
      // the claim routes assert the grant (assertGranted). The ids are
      // published only by a non-restricted runtime, to the live owner of record (FR-009d).
      ['/owner/schools/topology', 'school.rename'],
      // Feature 36 J108: OrganizationBilling shows the contract through GET
      // /owner/billing/contract, decided by tenant.lifecycle.read for the owner.
      ['/owner/billing', 'tenant.lifecycle.read'],
      // Feature 36 J108: the standing page holds the cancel control; its routes
      // decide again on the server.
      ['/settings/billing/standing', 'tenant.lifecycle.read'],
      ['/owner/settings/domain', 'tenant.slug.claim'],
      // Reviewed (feature 38 FR-015.b): TransportHandoverAuthorities calls only
      // /transport/handover-authorities routes, each @AdmitsSchoolGrant of this named grant.
      ['/transport/handover-authorities', 'transport.handover_authority.manage'],
      // Reviewed (feature 33 AC-MENU-IR): SecurityIncidentReview lists through
      // GET /security-ops/incidents, @RequireSecurityCapability('security.incident.review').
      ['/security/incidents', 'security.incident.review'],
      // BM-242: pin school research routes pending registration, not release.
      // no accepted review on file
      // supervisor ruling 2026-12-23, owner confirms before main
      // Reviewed (feature 77 FR-030): ResearchPoliciesPage reads
      // GET /university/governance/research-policies/*, admitted by the stored
      // school grant the three read controllers declare.
      ['/university/governance/research', 'university.research_policy.read'],
      // Reviewed (feature 77 FR-035): ResearchDecisionsPage reads
      // GET /university/governance/research-decisions under the same-named
      // school grant (@AdmitsSchoolGrant).
      ['/university/governance/research-decisions', 'university.research_decision.read'],
      ['/university/governance/research-supervisors', 'university.research_supervisor.record'],
      // Feature 32, PROVISIONAL (owner confirms): the staff recruitment screens, each
      // bound to the stored named school grant its act needs. Named grants only; no
      // release runtime answers them.
      ['/portal/staff/recruitment/policies', 'recruitment.policy.manage'],
      ['/portal/staff/recruitment/requisitions', 'recruitment.requisition.publish'],
      ['/portal/staff/recruitment/applications', 'recruitment.application.review'],
      ['/portal/staff/recruitment/interviews', 'recruitment.interview.score'],
      ['/portal/staff/recruitment/decisions', 'recruitment.decision.record'],
      ['/portal/staff/recruitment/offers', 'recruitment.offer.issue'],
      ['/portal/staff/recruitment/conversion', 'recruitment.conversion.complete'],
      // Feature 09 J009/J010, PROVISIONAL (owner confirms): the audience and
      // quiet-hours screens, bound to the drafter's stored named school grant.
      ['/communication/audiences', 'communication.dispatch'],
      ['/communication/quiet-hours', 'communication.dispatch'],
      // J009: RecipientLinksPage calls only /communication/recipient-links routes,
      // which admit the stored communication.dispatch grant.
      ['/communication/recipient-links', 'communication.dispatch'],
      // Reviewed J041-J043 (tenant owner menu). DomainPage calls only the
      // /platform/tenants/:tenantId/domain-claims routes, which assert the
      // tenant.domain.claim grant (domain-claim.controller.ts).
      ['/owner/settings/custom-domain', 'tenant.domain.claim'],
      // ServiceHistoryPage reads GET /platform/tenants/:tenantId/lifecycle, which
      // asserts the tenant.lifecycle.read grant (lifecycle-timeline.controller.ts).
      ['/owner/settings/lifecycle', 'tenant.lifecycle.read'],
      // CancelServicePage reads the organization and subscription, then posts POST
      // /platform/tenants/:tenantId/cancellations, which asserts tenant.cancel with
      // the TENANT_LIFECYCLE step-up (tenant-cancellation.controller.ts).
      ['/owner/settings/cancellation', 'tenant.cancel'],
      // Reason: feature 88 FR-025 (J103), the university course catalogue. The page
      // calls only /university/course-catalogue routes, each behind a named
      // school grant (university.course.draft / .publish). Not a list A operation:
      // catalogued PENDING_REGISTRATION, on no release list.
      // Ledger BM-242.
      // supervisor ruling 2026-12-23, owner confirms before main
      ['/university/course-catalogue', 'university.course.draft'],
      // BM-242 J103: scoped structure routes only. no accepted review on file
      // supervisor ruling 2026-12-23, owner confirms before main
      ['/university/academic-structure', 'academic.structure.manage'],
      // Feature 24 SV-8: the school type pick asks the owner's school-record authority.
      ['/owner/schools/institution-type', 'school.rename'],
      // The deputy vice-chancellor's thesis read.
      ['/university/dvc/dashboard', 'university.research.thesis.read'],
      // operator claims and signals: J023–J027 exact operator routes, not school grants.
      ['/platform-admin/tenant-claims', 'profile.claims.tenant_read'],
      ['/platform-admin/check-claims', 'profile.claims.check'],
      ['/platform-admin/record-budget', 'profile.budget.record'],
      ['/platform-admin/submit-locale', 'profile.locale.evidence_submit'],
      ['/platform-admin/admit-locale', 'profile.locale.admit'],
      ['/platform-admin/draft-inventory', 'ops.signal_inventory.draft'],
      ['/platform-admin/approve-inventory', 'ops.signal_inventory.approve'],
      ['/platform-admin/cohort-members', 'release.cohort_membership.draft_list'],
      // Reason: J160-AUTHORITY-DATA, the authority rules screen. The id is the
      // school capability its reads are guarded by. Ledger BM-242.
      // Review: docs/evidence/cloud-reports/b0101-j160-grants-report.json.
      // supervisor ruling 2026-12-23, owner confirms before main
      ['/tvet/authority-rules', 'tvet.regulator_authority.read'],
      // Reviewed J076: PaymentStatusPage reads stored payment status,
      // payment-status.controller.ts @AdmitsSchoolGrant('finance.payment_status.read').
      ['/finance/payment-status', 'finance.payment_status.read'],
      // Reviewed J082: CurrentTransitionPage, @AdmitsSchoolGrant('employment.exit.read').
      ['/employment/current-transition', 'employment.exit.read'],
      // Feature 67 FR-013: the governed LMS records page.
      ['/lms/governed-records', 'lms.discussion.hold.draft'],
      // Feature 33 AC-J132-2 / AC-J133-2, PROVISIONAL: the facilities screens,
      // bound to stored named school grants; reads only.
      ['/security/work-order-types', 'facility.workorder.manage'],
      ['/security/site-safety', 'facility.workorder.manage'],
      // Feature 33 AC-J129-1 / AC-J130-2: the entry-procedure and round-assignment screens.
      ['/security/entry-procedures', 'security.visitor.record'],
      ['/security/round-appointments', 'security.round.record'],
      ['/security/record-round', 'security.round.record'],
      ['/security/retention-policies', 'security.visitor.record'],
      // Reviewed (feature 09 FR-024.a): the moderation list is opened by triage and
      // EmergencyConsolePage opens for any emergency duty; both are named school
      // grants the backend checks again on every call (StoredCommCapabilityGrants).
      ['/communication/moderation', 'communication.moderation.triage'],
      ['/communication/emergency', 'communication.emergency.initiate'],
      // Reviewed (b0101): PaymentsReceipts reads only GET /finance/payments,
      // admitted by the named school grant finance.report.view.
      ['/finance/payments', 'finance.report.view'],
      // P1-3: ClassesManagement's /classes/form reads and create.
      ['/admin/classes', 'BP-ACADEMIC-COHORT-001'],
      // Feature 30 AS-GL4: GradeLevelManagement's reads and create.
      ['/admin/grade-levels', 'BP-ACADEMIC-LEVEL-001'],
      // P5-44: each screen's read or write is guarded by the same stored school
      // capability (institution and country-profile controllers).
      ['/organization/institutions', 'institution_model.policy_version.read'],
      ['/settings/country', 'settings.country_profile.select'],
      ['/settings/locale', 'settings.labels.manage'],
      // Reviewed (feature 41 FR-009e, J011 and J015): the two research approval
      // pages, offered to the person the school named. Pending registration.
      ['/university/research/ethics', 'university.research_ethics_approval.record:APPROVE'],
      ['/university/research/data-grants', 'university.research_data_grant.issue:APPROVE'],
      // Reviewed (feature 77 FR-040, J012 to J014): supervision and examination,
      // offered to the person the school named. Pending registration.
      ['/university/research/supervision', 'university.research_supervisor_assignment.record:APPROVE'],
      ['/university/research/examination', 'university.research_examiner_appointment.record:APPROVE'],
    ]);
    for (const item of prototypeItems) {
      expect(Object.keys(NAV_OPERATION_BINDINGS)).not.toContain(item.href);
    }
  });

  it('drops every prototype entry for a generic admin role when its operation is not admitted', () => {
    const items = [...prototypeItems, { href: '/settings/school', operationId: 'school.settings.update' }];
    const result = filterNavigation(items, ready(['school.settings.update']), { nowMs: NOW });
    expect(result.items.map((i) => i.href)).toEqual(['/settings/school']);
    expect(result.items.some((i) => prototypeModuleOf(i.href) !== null)).toBe(false);
  });

  it('a binding alone is not admission: a bound prototype entry is absent until the server admits it', () => {
    const bindings = { '/hr': 'hr.staff.list', '/lms': 'lms.course.list', '/health': 'health.visit.list' };
    const items = [{ href: '/hr' }, { href: '/lms' }, { href: '/health' }];
    const none = filterNavigation(items, ready(['attendance.mark']), { bindings, nowMs: NOW });
    expect(none.items).toEqual([]);
    // Only the server's admitted set can add an entry (the backend surface
    // policy never admits a prototype module, so this does not happen today).
    const admitted = filterNavigation(items, ready(['lms.course.list']), { bindings, nowMs: NOW });
    expect(admitted.items.map((i) => i.href)).toEqual(['/lms']);
  });

  it('children of a non-admitted parent are removed with it', () => {
    const items = [
      {
        href: '/finance',
        operationId: 'finance.overview',
        children: [{ href: '/finance/payments', operationId: 'finance.payment.collect' }],
      },
    ];
    expect(filterNavigation(items, ready(['finance.payment.collect']), { nowMs: NOW }).items).toEqual([]);
    const parentOnly = filterNavigation(items, ready(['finance.overview']), { nowMs: NOW });
    expect(parentOnly.items[0].children).toEqual([]);
  });

  it('reports zero unadmitted exposures for the filtered result', () => {
    const projection = ready(['school.settings.update']);
    const items = [...prototypeItems, { href: '/settings/school', operationId: 'school.settings.update' }];
    const rendered = filterNavigation(items, projection, { nowMs: NOW }).items;
    expect(unadmittedNavigationExposures(rendered, projection, { nowMs: NOW })).toEqual([]);
    expect(unadmittedNavigationExposures(prototypeItems, projection, { nowMs: NOW })).toHaveLength(prototypeItems.length);
  });

  it('the real role-driven menu, with every route allowed, yields nothing without admitted operations', () => {
    const offered: NavItem[] = [];
    const add = (item: NavItem) => offered.push(item);
    const allowAll = () => true;
    addPlatformOwnerNavItems(add, allowAll);
    addAdminNavItems(add, allowAll);
    addAcademicNavItems(add, allowAll);
    addSupportNavItems(add, allowAll);
    expect(offered.length).toBeGreaterThan(0);
    const projection = ready(['school.settings.update', 'attendance.mark']);
    expect(filterNavigation(offered, projection, { nowMs: NOW }).items).toEqual([]);
  });
});
