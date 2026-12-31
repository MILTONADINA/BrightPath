/**
 * Feature 37 FR-002 (BP-AUDIT-SEARCH-001, LB-06-F09, O-37-1 decided "No"):
 * the platform operator (`platform_admin`) is denied every school-content
 * operation, including routes where `platform_admin` sat in a content
 * allow-list. This file is the closed classification of every route that
 * listed `UserRole.PLATFORM_ADMIN` in `@Roles` (directly or through a shared
 * role constant) when FR-002 was applied. It is data only; the behaviour spec
 * `fr-002-operator-content-denied.spec.ts` reads each controller's `@Roles`
 * metadata and proves it matches this list.
 *
 * Classification rule (spec FR-002 + task brief, never a guess):
 * - CONTROL_PLANE (kept): tenant provisioning, activation, restriction and
 *   lift, invitation, grant and session operations, the plan/entitlement
 *   catalogue, platform health and queue/job status. The handler reads only
 *   platform or tenant-registry rows, not rows a school owns.
 * - SCHOOL_CONTENT (denied): students, consent policy, finance invoices and
 *   fee payments (including aggregates over them), dashboards and analytics,
 *   principal approvals, grade release and HOD, search, school settings,
 *   school integrations, data import, and any unscoped audit read that
 *   carries a payload.
 * - AMBIGUOUS (denied): neither the spec nor BLUEPRINT.md settles it; the
 *   operator is denied (deny by default) and the open question is recorded in
 *   workers/open-questions/s37.md.
 *
 * Support elevation stays disabled (FR-013, FR-014), so impersonation start
 * and end are denied to the operator.
 *
 * A route whose only role was `platform_admin` now carries `@Roles()`; the
 * RolesGuard fails closed on an empty role list (403 for everyone).
 */
export type OperatorRouteClass =
  'CONTROL_PLANE' | 'SCHOOL_CONTENT' | 'AMBIGUOUS';

export interface OperatorRouteDecision {
  readonly controller: string;
  readonly handler: string;
  readonly route: string;
  readonly class: OperatorRouteClass;
  readonly operator: 'KEPT' | 'DENIED';
  readonly reason: string;
}

const kept = (
  controller: string,
  handler: string,
  route: string,
  reason: string,
): OperatorRouteDecision => ({
  controller,
  handler,
  route,
  class: 'CONTROL_PLANE',
  operator: 'KEPT',
  reason,
});
const content = (
  controller: string,
  handler: string,
  route: string,
  reason: string,
): OperatorRouteDecision => ({
  controller,
  handler,
  route,
  class: 'SCHOOL_CONTENT',
  operator: 'DENIED',
  reason,
});
const ambiguous = (
  controller: string,
  handler: string,
  route: string,
  reason: string,
): OperatorRouteDecision => ({
  controller,
  handler,
  route,
  class: 'AMBIGUOUS',
  operator: 'DENIED',
  reason,
});

const FEE_PAYMENTS =
  'aggregates school fee payments (payments rows carry student_id/guardian_id)';
const PRINCIPAL =
  'principal dashboard over school content (approvals, grade release, HOD)';
const SUBSCRIPTION_TENANT_VIEW =
  "tenant-context view of the school's own subscription billing; the operator uses /finance/platform/* and /platform/subscription-plans";

export const PLATFORM_OPERATOR_ROUTE_DECISIONS: readonly OperatorRouteDecision[] =
  Object.freeze([
    // ---- denied: school content ----
    content(
      'AdminController',
      'getImportHistory',
      'GET /admin/import-history',
      'school data-import history',
    ),
    content(
      'AdminTestDataController',
      'cleanupTestData',
      'DELETE /admin/test-data/cleanup',
      'deletes school records in a tenant',
    ),
    content(
      'DataImportLogController',
      'logImport',
      'POST /data/import/log',
      'writes a school data-import record',
    ),
    content(
      'AnalyticsPlatformMetricsController',
      'getNetworkAnalytics',
      'GET /analytics/network/analytics',
      'school network analytics',
    ),
    content(
      'AnalyticsController',
      'getDashboardStats',
      'GET /analytics/dashboard/stats',
      'school dashboard counts (DASHBOARD_STATS_ROLES)',
    ),
    content(
      'AnalyticsGradeLevelsController',
      'getGradeLevelOverview',
      'GET /analytics/grade-levels/overview',
      'school analytics (DASHBOARD_STATS_ROLES)',
    ),
    content(
      'AssignmentsAdminController',
      'create',
      'POST /assignments',
      'school teaching content (ASSIGNMENT_MANAGER_ROLES)',
    ),
    content(
      'AssignmentsAdminController',
      'update',
      'PATCH /assignments/:id',
      'school teaching content (ASSIGNMENT_MANAGER_ROLES)',
    ),
    content(
      'AssignmentsAdminController',
      'publish',
      'PATCH /assignments/:id/publish',
      'school teaching content (ASSIGNMENT_MANAGER_ROLES)',
    ),
    content(
      'AssignmentsAdminController',
      'close',
      'PATCH /assignments/:id/close',
      'school teaching content (ASSIGNMENT_MANAGER_ROLES)',
    ),
    content(
      'AssignmentsAdminController',
      'remove',
      'DELETE /assignments/:id',
      'school teaching content (ASSIGNMENT_MANAGER_ROLES)',
    ),
    content(
      'AssignmentSubmissionsController',
      'listForAssignment',
      'GET /assignments/:id/submissions',
      'learner submissions (ASSIGNMENT_GRADER_ROLES)',
    ),
    content(
      'AssignmentSubmissionsController',
      'grade',
      'POST /assignments/submissions/:id/grade',
      'learner grades (ASSIGNMENT_GRADER_ROLES)',
    ),
    content(
      'AssignmentSubmissionsController',
      'returnSubmission',
      'PATCH /assignments/submissions/:id/return',
      'learner submissions (ASSIGNMENT_GRADER_ROLES)',
    ),
    content(
      'AuditController',
      'create',
      'POST /audit-logs',
      "writes into a school's own audit trail",
    ),
    content(
      'DataHealthController',
      'getDataHealth',
      'GET /admin/data-health',
      'counts of school data issues (students without guardians, staff without departments)',
    ),
    content(
      'AuthImpersonationController',
      'startImpersonation',
      'POST /auth/impersonation/start',
      'support elevation disabled (FR-013, FR-014, LB-06-F09)',
    ),
    content(
      'AuthImpersonationController',
      'endImpersonation',
      'POST /auth/impersonation/:sessionId/end',
      'support elevation disabled (FR-013, FR-014, LB-06-F09)',
    ),
    content(
      'AdminTablesController',
      'getTable',
      'GET /admin/tables/:table',
      'database browser over school tables under a selected tenant context',
    ),
    content(
      'FinanceAnalyticsController',
      'monthlyRevenue',
      'GET /finance/analytics/monthly-revenue',
      'school finance analytics',
    ),
    content(
      'FinanceAnalyticsController',
      'mrr',
      'GET /finance/analytics/mrr',
      'school finance analytics',
    ),
    content(
      'FinanceAnalyticsController',
      'avgInvoice',
      'GET /finance/analytics/avg-invoice',
      'school finance analytics',
    ),
    content(
      'FinanceAnalyticsController',
      'collectionRate',
      'GET /finance/analytics/collection-rate',
      'school finance analytics',
    ),
    content(
      'FinanceAnalyticsController',
      'paymentMethods',
      'GET /finance/analytics/payment-methods',
      'school finance analytics',
    ),
    content(
      'FinanceAnalyticsController',
      'paymentAnalytics',
      'GET /finance/analytics/payments',
      'school finance analytics',
    ),
    content(
      'FinanceDashboardController',
      'userOrganization',
      'GET /finance/users/:userId/organization',
      "a school user's organization membership",
    ),
    content(
      'FinanceInvoicesController',
      'getSummary',
      'GET /finance/summary',
      'school fee invoices summary',
    ),
    content(
      'FinanceInvoicesController',
      'getSummaryStats',
      'GET /finance/summary-stats',
      'school fee invoices summary',
    ),
    content(
      'IntegrationsCountryConfigController',
      'countryConfig',
      'GET /integrations/country-config/:tenantId',
      'school integration configuration',
    ),
    content(
      'IntegrationsManagementController',
      'list',
      'GET /integrations',
      'school integrations',
    ),
    content(
      'IntegrationsManagementController',
      'getByProvider',
      'GET /integrations/provider/:provider',
      'school integrations',
    ),
    content(
      'IntegrationsManagementController',
      'update',
      'PATCH /integrations/:id',
      'school integrations',
    ),
    content(
      'IntegrationsController',
      'saveCredentials',
      'POST /integrations/credentials',
      'school integration credentials',
    ),
    content(
      'IntegrationsController',
      'testConnection',
      'POST /integrations/test/:type',
      'school integration credentials',
    ),
    content(
      'PlatformAdminController',
      'getAuditLogs',
      'GET /platform/audit-logs',
      'unscoped auth audit rows with payload and IP (FR-001: no payload); use GET /audit/search',
    ),
    content(
      'PlatformHodAuditController',
      'departments',
      'GET /platform/departments',
      'school departments (HOD)',
    ),
    content(
      'PlatformHodAuditController',
      'orphanedHods',
      'GET /platform/hod-audit/orphaned',
      'school HOD records',
    ),
    content(
      'PlatformHodAuditController',
      'assignHod',
      'POST /platform/hod-audit/assign',
      'school HOD assignment',
    ),
    content(
      'PlatformInsightsController',
      'getDashboardMetrics',
      'GET /platform/dashboard/metrics',
      `includes revenue that ${FEE_PAYMENTS}`,
    ),
    content(
      'PlatformPoliciesController',
      'getPolicies',
      'GET /platform/policies',
      'school policy templates (school settings)',
    ),
    content(
      'PlatformPoliciesController',
      'createPolicy',
      'POST /platform/policies',
      'school policy templates (school settings)',
    ),
    content(
      'PlatformPoliciesController',
      'updatePolicy',
      'PATCH /platform/policies/:id',
      'school policy templates (school settings)',
    ),
    content(
      'PlatformPoliciesController',
      'deletePolicy',
      'DELETE /platform/policies/:id',
      'school policy templates (school settings)',
    ),
    content(
      'PlatformRevenueController',
      'getMonthlyRevenue',
      'GET /platform/revenue/monthly',
      FEE_PAYMENTS,
    ),
    content(
      'PlatformRevenueController',
      'getRevenueByCountry',
      'GET /platform/revenue/by-country',
      FEE_PAYMENTS,
    ),
    content(
      'PlatformRevenueController',
      'getTopTenants',
      'GET /platform/revenue/top-tenants',
      FEE_PAYMENTS,
    ),
    content(
      'PlatformRevenueController',
      'getAuditActions',
      'GET /platform/audit-logs/actions',
      'distinct actions over every tenant audit row, school content included',
    ),
    content(
      'PlatformRevenueController',
      'getAuditEntityTypes',
      'GET /platform/audit-logs/entity-types',
      'distinct resource types over every tenant audit row, school content included',
    ),
    content(
      'PlatformSystemController',
      'getLiveActivityFeed',
      'GET /platform/system/activity',
      'SELECT * over audit_logs of every tenant, payload included',
    ),
    content(
      'PlatformTenantsController',
      'getTenantAnalyticsComparison',
      'GET /platform/tenants/analytics-comparison',
      'per-tenant student and staff analytics',
    ),
    content(
      'PlatformTenantsController',
      'getTenantAnalytics',
      'GET /platform/tenants/:id/analytics',
      'per-tenant student, staff and class counts',
    ),
    content(
      'PlatformController',
      'getPlatformRevenue',
      'GET /platform/revenue',
      FEE_PAYMENTS,
    ),
    content(
      'PlatformController',
      'getPlatformMetrics',
      'GET /platform/metrics',
      `includes revenue that ${FEE_PAYMENTS}`,
    ),
    content(
      'PlatformController',
      'getPaymentIssues',
      'GET /platform/payment-issues',
      'lists failed school fee payments',
    ),
    content(
      'PrincipalApprovalsListController',
      'pendingAssessments',
      'GET /principal/approvals/assessments',
      PRINCIPAL,
    ),
    content(
      'PrincipalApprovalsListController',
      'pendingLeaveRequests',
      'GET /principal/approvals/leave-requests',
      PRINCIPAL,
    ),
    content(
      'PrincipalApprovalsListController',
      'recentCommunications',
      'GET /principal/recent-communications',
      PRINCIPAL,
    ),
    content(
      'PrincipalGradeReleaseController',
      'currentTerm',
      'GET /principal/grade-release/current-term',
      PRINCIPAL,
    ),
    content(
      'PrincipalGradeReleaseController',
      'termAssessments',
      'GET /principal/grade-release/terms/:termId/assessments',
      PRINCIPAL,
    ),
    content(
      'PrincipalGradeReleaseController',
      'gradeStats',
      'GET /principal/grade-release/terms/:termId/grade-stats',
      PRINCIPAL,
    ),
    content(
      'PrincipalGradeReleaseController',
      'activeStudentCount',
      'GET /principal/students/active-count',
      PRINCIPAL,
    ),
    content(
      'PrincipalHodController',
      'assignHod',
      'POST /principal/assign-hod',
      PRINCIPAL,
    ),
    content(
      'PrincipalController',
      'recipientCounts',
      'GET /principal/recipient-counts',
      PRINCIPAL,
    ),
    content(
      'PrincipalController',
      'approvalCounts',
      'GET /principal/approvals/counts',
      PRINCIPAL,
    ),
    content(
      'PrincipalController',
      'assessmentsCount',
      'GET /principal/approvals/assessments/count',
      PRINCIPAL,
    ),
    content(
      'PrincipalController',
      'expensesCount',
      'GET /principal/approvals/expenses/count',
      PRINCIPAL,
    ),
    content(
      'PrincipalController',
      'leaveRequestsCount',
      'GET /principal/approvals/leave-requests/count',
      PRINCIPAL,
    ),
    content(
      'PrincipalController',
      'systemAlerts',
      'GET /principal/system-alerts',
      PRINCIPAL,
    ),
    content(
      'PrincipalController',
      'orphanedHods',
      'GET /principal/orphaned-hods',
      PRINCIPAL,
    ),
    content(
      'SearchController',
      'getStats',
      'GET /search/stats',
      'search over school content (spec: search is school content)',
    ),
    content(
      'SettingsSystemController',
      'getSystem',
      'GET /settings/system/:key',
      'school settings',
    ),
    content(
      'SettingsSystemController',
      'upsertSystem',
      'POST /settings/system',
      'school settings',
    ),
    content(
      'SettingsSystemController',
      'updateTenant',
      'PATCH /settings/tenants',
      'school settings',
    ),
    content(
      'ChildConsentPolicyController',
      'getPolicy',
      'GET /students/child-consent-policy',
      'student consent policy',
    ),
    content(
      'ChildConsentPolicyController',
      'updatePolicy',
      'PUT /students/child-consent-policy',
      'student consent policy',
    ),
    content(
      'SyncConflictReadController',
      'read',
      'GET /sync/conflicts/:table/:id',
      'offline replay of school records (SYNC_WRITE_ROLES)',
    ),
    content(
      'SyncRecordController',
      'syncRecordCreate',
      'POST /sync/record/:table',
      'offline replay of school records (SYNC_WRITE_ROLES)',
    ),
    content(
      'SyncRecordController',
      'syncRecordUpdate',
      'PATCH /sync/record/:table/:id',
      'offline replay of school records (SYNC_WRITE_ROLES)',
    ),
    content(
      'SyncRecordController',
      'syncRecordDelete',
      'DELETE /sync/record/:table/:id',
      'offline replay of school records (SYNC_WRITE_ROLES)',
    ),
    content(
      'SyncController',
      'refuseTableEnvelope',
      'POST /sync/:table',
      'retired generic table envelope; refused for every caller (SYNC_WRITE_ROLES)',
    ),
    // ---- denied: ambiguous (open question recorded) ----
    ambiguous(
      'AdminCostMetricsController',
      'costMetrics',
      'GET /admin/cost-metrics',
      "tenant admin's monitoring page; not named control-plane",
    ),
    ambiguous(
      'PlatformAdminController',
      'getSecurityAuditLogs',
      'GET /platform/audit-logs/security',
      'tenant security events with description, metadata and IP',
    ),
    ambiguous(
      'PlatformTenantsController',
      'getTenantPrincipalUser',
      'GET /platform/tenants/:id/principal-user',
      "a school user's identity; its consumer is impersonation, which is disabled",
    ),
    ambiguous(
      'FinancePlatformWritesController',
      'recordSubscriptionPayment',
      'POST /finance/invoices/:id/payments',
      'tenant-context settlement record; operator recording not named in the spec',
    ),
    ambiguous(
      'SubscriptionPaymentInitiationController',
      'stripeIntent',
      'POST /finance/subscription-payments/stripe/intent',
      'payer-side money initiation for the tenant',
    ),
    ambiguous(
      'SubscriptionPaymentInitiationController',
      'mpesaInitiate',
      'POST /finance/subscription-payments/mpesa/initiate',
      'payer-side money initiation for the tenant',
    ),
    ambiguous(
      'FinanceSubscriptionReadsController',
      'invoices',
      'GET /finance/subscription-invoices/page',
      SUBSCRIPTION_TENANT_VIEW,
    ),
    ambiguous(
      'FinanceSubscriptionReadsController',
      'payments',
      'GET /finance/subscription-payments/page',
      SUBSCRIPTION_TENANT_VIEW,
    ),
    ambiguous(
      'FinanceSubscriptionReadsController',
      'summary',
      'GET /finance/subscription-billing-summary',
      SUBSCRIPTION_TENANT_VIEW,
    ),
    ambiguous(
      'FinanceSubscriptionsController',
      'invoices',
      'GET /finance/subscription-invoices',
      SUBSCRIPTION_TENANT_VIEW,
    ),
    ambiguous(
      'FinanceSubscriptionsController',
      'allInvoices',
      'GET /finance/subscription-invoices/all',
      SUBSCRIPTION_TENANT_VIEW,
    ),
    ambiguous(
      'FinanceSubscriptionsController',
      'invoicePdf',
      'GET /finance/subscription-invoices/:id/pdf',
      SUBSCRIPTION_TENANT_VIEW,
    ),
    ambiguous(
      'FinanceSubscriptionsController',
      'recentInvoices',
      'GET /finance/subscription-invoices/recent',
      SUBSCRIPTION_TENANT_VIEW,
    ),
    ambiguous(
      'FinanceSubscriptionsController',
      'upcomingInvoices',
      'GET /finance/subscription-invoices/upcoming',
      SUBSCRIPTION_TENANT_VIEW,
    ),
    ambiguous(
      'FinanceSubscriptionsController',
      'payments',
      'GET /finance/subscription-payments',
      SUBSCRIPTION_TENANT_VIEW,
    ),
    ambiguous(
      'FinanceSubscriptionsController',
      'planInstances',
      'GET /finance/plan-instances',
      SUBSCRIPTION_TENANT_VIEW,
    ),
    ambiguous(
      'FinanceSubscriptionsController',
      'billingHistory',
      'GET /finance/billing-history',
      SUBSCRIPTION_TENANT_VIEW,
    ),
    ambiguous(
      'FinanceSubscriptionsController',
      'plans',
      'GET /finance/subscription-plans',
      SUBSCRIPTION_TENANT_VIEW,
    ),
    ambiguous(
      'FinanceSubscriptionsController',
      'addons',
      'GET /finance/subscription-addons',
      SUBSCRIPTION_TENANT_VIEW,
    ),
    ambiguous(
      'PlatformAdminController',
      'getSupportTickets',
      'GET /platform/support-tickets',
      'ticket text is written by school staff and may carry school content; not named control-plane',
    ),
    ambiguous(
      'PlatformAdminController',
      'updateSupportTicket',
      'PATCH /platform/support-tickets/:id',
      'ticket text is written by school staff and may carry school content; not named control-plane',
    ),
    ambiguous(
      'PlatformBulkController',
      'sendBulkEmail',
      'POST /platform/bulk/email',
      "reads every selected tenant's administrator roster and email; not named control-plane",
    ),
    ambiguous(
      'BillingPlansController',
      'getActivePlan',
      'GET /billing/tenant-plans/active',
      "tenant-context read of the school's own plan instance (requires a tenant-wide grant); the operator uses /platform/tenants/:tenantId/subscription",
    ),
    // ---- kept: control plane ----
    kept(
      'AnalyticsPlatformMetricsController',
      'fetchSystemHealthMetrics',
      'GET /analytics/system/health',
      'platform health',
    ),
    kept(
      'AnalyticsPlatformMetricsController',
      'fetchPerformanceMetrics',
      'GET /analytics/performance/metrics',
      'platform health',
    ),
    kept(
      'AuditSearchSnapshotController',
      'search',
      'GET /audit/search',
      'operator scope is the closed control-plane allowlist (FR-002), metadata only',
    ),
    kept(
      'AuditSearchSnapshotController',
      'createSnapshot',
      'POST /audit/search/snapshots',
      'operator scope is the closed control-plane allowlist (FR-002), metadata only',
    ),
    kept(
      'AuditController',
      'search',
      'GET /audit-logs',
      'operator branch limited to control-plane facts (LB-06-F09)',
    ),
    kept(
      'BillingCatalogController',
      'features',
      'GET /feature-catalog',
      'plan catalogue (no tenant_id)',
    ),
    kept(
      'BillingCatalogController',
      'parameters',
      'GET /parameter-catalog',
      'plan catalogue (no tenant_id)',
    ),
    kept(
      'BillingCatalogController',
      'addons',
      'GET /addon-catalog',
      'plan catalogue (no tenant_id)',
    ),
    kept(
      'BillingCatalogController',
      'pricingRules',
      'GET /pricing-rules',
      'plan catalogue (no tenant_id)',
    ),
    kept(
      'BillingCurrencyRatesController',
      'upsert',
      'PUT /currency-rates',
      'platform FX reference catalogue (no tenant_id)',
    ),
    kept(
      'HealthController',
      'getDatabaseHealth',
      'GET /health/database',
      'platform health',
    ),
    kept(
      'PlanTemplatesController',
      'create',
      'POST /plan-templates',
      'plan catalogue',
    ),
    kept(
      'PlanTemplatesController',
      'update',
      'PATCH /plan-templates/:id',
      'plan catalogue',
    ),
    kept(
      'PlanTemplatesController',
      'duplicate',
      'POST /plan-templates/:id/duplicate',
      'plan catalogue',
    ),
    kept(
      'FeatureFlagsController',
      'createFlag',
      'POST /feature-flags',
      'entitlement catalogue',
    ),
    kept(
      'FeatureFlagsController',
      'updateFlag',
      'PATCH /feature-flags/:key',
      'entitlement catalogue',
    ),
    kept(
      'FeatureFlagsController',
      'setOverride',
      'POST /feature-flags/:key/override',
      'per-tenant entitlement grant',
    ),
    kept(
      'FeatureFlagsController',
      'removeOverride',
      'DELETE /feature-flags/:key/override',
      'per-tenant entitlement grant',
    ),
    kept(
      'FinanceOrgMgmtController',
      'availableTenants',
      'GET /finance/organizations/:orgId/available-tenants',
      'tenant provisioning: network membership',
    ),
    kept(
      'FinanceOrgMgmtController',
      'listInstitutions',
      'GET /finance/organizations/:orgId/institutions',
      'tenant provisioning: network membership',
    ),
    kept(
      'FinanceOrgMgmtController',
      'addInstitution',
      'POST /finance/organizations/:orgId/institutions',
      'tenant provisioning: network membership',
    ),
    kept(
      'FinanceOrgMgmtController',
      'removeInstitution',
      'DELETE /finance/organizations/:orgId/institutions/:tenantId',
      'tenant provisioning: network membership',
    ),
    kept(
      'FinancePlatformCatalogController',
      'planInstances',
      'GET /finance/platform/plan-instances',
      'plan catalogue',
    ),
    kept(
      'FinancePlatformInvoicesController',
      'listAll',
      'GET /finance/platform/subscription-invoices',
      'platform-to-tenant subscription billing (subscription_invoices), not school fees',
    ),
    kept(
      'FinancePlatformInvoicesController',
      'update',
      'PATCH /finance/platform/subscription-invoices/:id',
      'platform-to-tenant subscription billing',
    ),
    kept(
      'FinancePlatformInvoicesController',
      'resend',
      'POST /finance/platform/subscription-invoices/:id/resend',
      'platform-to-tenant subscription billing',
    ),
    kept(
      'FinancePlatformInvoicesController',
      'pdf',
      'GET /finance/platform/subscription-invoices/:id/pdf',
      'platform-to-tenant subscription billing',
    ),
    kept(
      'FinancePlatformWritesController',
      'deletePlan',
      'DELETE /finance/subscription-plans/:planId',
      'plan catalogue',
    ),
    kept(
      'FinancePlatformWritesController',
      'createTenantInvoice',
      'POST /finance/tenants/:tenantId/invoices',
      'platform-to-tenant subscription billing',
    ),
    kept(
      'FinanceSubscriptionsController',
      'createAddon',
      'POST /finance/subscription-addons',
      'plan catalogue (global addon catalog)',
    ),
    kept(
      'FinanceSubscriptionsController',
      'tenants',
      'GET /finance/tenants',
      'tenant registry',
    ),
    kept(
      'MiscAdminController',
      'listOverrides',
      'GET /admin/contract-overrides',
      'tenant contract/entitlement grant',
    ),
    kept(
      'MiscAdminController',
      'createOverride',
      'POST /admin/contract-overrides',
      'tenant contract/entitlement grant',
    ),
    kept(
      'MiscAdminController',
      'updateOverride',
      'PATCH /admin/contract-overrides/:id',
      'tenant contract/entitlement grant',
    ),
    kept(
      'MiscAdminController',
      'removeOverride',
      'DELETE /admin/contract-overrides/:id',
      'tenant contract/entitlement grant',
    ),
    kept(
      'OnboardingInvitationsController',
      'createInvitation',
      'POST /onboarding/invitations',
      'invitation',
    ),
    kept(
      'OrganizationOnboardingController',
      'getTenantOnboardingStatus',
      'GET /organization/onboarding-status',
      'tenant provisioning status',
    ),
    kept(
      'PlatformAdminController',
      'getScheduledJobs',
      'GET /platform/scheduled-jobs',
      'job/queue status',
    ),
    kept(
      'PlatformAdminController',
      'updateScheduledJob',
      'PATCH /platform/scheduled-jobs/:id',
      'job/queue status',
    ),
    kept(
      'PlatformAdminController',
      'getTransferRequests',
      'GET /platform/transfer-requests',
      'principal-role transfer is a grant operation',
    ),
    kept(
      'PlatformAdminController',
      'reviewTransferRequest',
      'POST /platform/transfer-requests/:id/review',
      'principal-role transfer is a grant operation',
    ),
    kept(
      'PlatformBulkController',
      'upgradePlan',
      'POST /platform/bulk/plan',
      'plan/entitlement',
    ),
    kept(
      'PlatformBulkController',
      'rolloutFeature',
      'POST /platform/bulk/feature',
      'entitlement',
    ),
    kept(
      'PlatformInsightsController',
      'searchAuditLogs',
      'GET /platform/audit-logs/search',
      'limited to the control-plane allowlist inside the query, no payload',
    ),
    kept(
      'PlatformInsightsController',
      'getChangelog',
      'GET /platform/changelog',
      'platform changelog (static, reads nothing)',
    ),
    kept(
      'PlatformInsightsController',
      'getOnboardingStatus',
      'GET /platform/onboarding-status',
      'tenant provisioning status',
    ),
    kept(
      'PlatformCustomReportsController',
      'getCustomReports',
      'GET /platform/custom-reports',
      'operator report definitions only',
    ),
    kept(
      'PlatformCustomReportsController',
      'createCustomReport',
      'POST /platform/custom-reports',
      'writes one definition about one school',
    ),
    kept(
      'PlatformCustomReportsController',
      'runCustomReport',
      'POST /platform/custom-reports/:id/run',
      'tenant registry, plan and subscription invoice rows only',
    ),
    kept(
      'PlatformInsightsController',
      'getMrr',
      'GET /platform/revenue/mrr',
      'subscription plan MRR (tenant_subscription x plan_catalog)',
    ),
    kept(
      'PlatformRevenueController',
      'getDashboardTenants',
      'GET /platform/dashboard/tenants',
      'tenant registry',
    ),
    kept(
      'PlatformRevenueController',
      'getPaymentIssues',
      'GET /platform/dashboard/payment-issues',
      'tenant_subscription status (restriction/lift input)',
    ),
    kept(
      'PlatformRevenueController',
      'getRevenueByPlan',
      'GET /platform/revenue/by-plan',
      'tenant_subscription x plan catalogue',
    ),
    kept(
      'PlatformRevenueController',
      'getOutstanding',
      'GET /platform/revenue/outstanding',
      'subscription_invoices only',
    ),
    kept(
      'PlatformSettingsItemsController',
      'upsertItem',
      'PUT /platform/settings/:key/items/:itemId',
      'platform settings',
    ),
    kept(
      'PlatformSettingsItemsController',
      'deleteItem',
      'DELETE /platform/settings/:key/items/:itemId',
      'platform settings',
    ),
    kept(
      'PlatformSubscriptionsController',
      'upsertSubscriptionPlan',
      'POST /platform/subscription-plans',
      'plan catalogue',
    ),
    kept(
      'PlatformSubscriptionsController',
      'getTenantSubscription',
      'GET /platform/tenants/:tenantId/subscription',
      'tenant entitlement',
    ),
    kept(
      'PlatformSubscriptionsController',
      'upsertTenantSubscription',
      'POST /platform/tenants/:tenantId/subscription',
      'tenant entitlement',
    ),
    kept(
      'PlatformSystemController',
      'getApiKeys',
      'GET /platform/api-keys',
      'platform API-key metadata',
    ),
    kept(
      'PlatformSystemController',
      'getSystemHealth',
      'GET /platform/system/health',
      'platform health',
    ),
    kept(
      'PlatformTenantsController',
      'getTenants',
      'GET /platform/tenants',
      'tenant registry',
    ),
    kept(
      'PlatformTenantsController',
      'getTenantCountsByLevel',
      'GET /platform/tenants/counts-by-level',
      'tenant registry counts',
    ),
    kept(
      'PlatformTenantsController',
      'createTenant',
      'POST /platform/tenants',
      'tenant provisioning',
    ),
    kept(
      'PlatformTenantsController',
      'deleteTenant',
      'DELETE /platform/tenants/:id',
      'tenant provisioning',
    ),
    kept(
      'PlatformTenantsController',
      'getTenantById',
      'GET /platform/tenants/:id',
      'tenant registry',
    ),
    kept(
      'PlatformTenantsController',
      'updateTenant',
      'PATCH /platform/tenants/:id',
      'tenant activation, restriction and lift',
    ),
    kept(
      'PlatformTenantsController',
      'getAllPlans',
      'GET /platform/plans',
      'plan catalogue',
    ),
    kept(
      'PlatformTenantsController',
      'getSubscriptionPlans',
      'GET /platform/subscription-plans',
      'plan catalogue',
    ),
    kept(
      'PlatformTenantsController',
      'getSubscriptionSummary',
      'GET /platform/subscriptions/summary',
      'plan mix (tenant_subscription)',
    ),
    kept(
      'PlatformController',
      'getIntegrationHealth',
      'GET /platform/integrations/health',
      'platform health',
    ),
    kept(
      'PlatformController',
      'getSettingsValue',
      'GET /platform/settings/:key',
      'platform settings',
    ),
    kept(
      'PlatformController',
      'saveSettingsValue',
      'PUT /platform/settings/:key',
      'platform settings',
    ),
    kept(
      'PlatformController',
      'testWebhook',
      'POST /platform/webhooks/:id/test',
      'platform webhook health probe (no tenant context for the operator)',
    ),
    kept(
      'PlatformController',
      'getPlatformStats',
      'GET /platform/stats',
      'tenant counts plus pg_class size estimates; reads no school row',
    ),
    kept(
      'PlatformController',
      'getQuotaBreaches',
      'GET /platform/quota-breaches',
      'entitlement quota: usage_counters against plan_entitlements',
    ),
    kept(
      'QueueStatusController',
      'getStatus',
      'GET /queues/status',
      'queue status',
    ),
    kept(
      'SearchController',
      'health',
      'GET /search/health',
      'service health boolean',
    ),
    kept(
      'SettingsAdminController',
      'findAllTenants',
      'GET /settings/tenants',
      'tenant registry',
    ),
  ]);

export const OPERATOR_DENIED_ROUTES = PLATFORM_OPERATOR_ROUTE_DECISIONS.filter(
  (d) => d.operator === 'DENIED',
);
export const OPERATOR_KEPT_ROUTES = PLATFORM_OPERATOR_ROUTE_DECISIONS.filter(
  (d) => d.operator === 'KEPT',
);
