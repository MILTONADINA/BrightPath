import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { Reflector } from '@nestjs/core';
import { CONTROL_PLANE_AUDIT_RESOURCE_TYPES } from '../audit/audit-search.constants';
import { ROLES_KEY, UserRole } from '../auth/roles.decorator';
import {
  OPERATOR_DENIED_ROUTES,
  OPERATOR_KEPT_ROUTES,
  PLATFORM_OPERATOR_ROUTE_DECISIONS,
  type OperatorRouteDecision,
} from './platform-operator-content-routes';
import { AdminController } from '../admin/admin.controller';
import { AdminTestDataController } from '../admin/admin-test-data.controller';
import { logTenantUpdate } from '../platform/platform-audit.helper';
import { logSubscriptionPlanDeletion } from '../finance/finance-platform-audit.helper';
import { insertEntitlementDenial } from '../entitlements/entitlements-quota-limit.helper';
import { AdminCostMetricsController } from '../admin/admin-cost-metrics.controller';
import { AdminTablesController } from '../exams-messages/admin-tables.controller';
import { AnalyticsController } from '../analytics/analytics.controller';
import { AnalyticsGradeLevelsController } from '../analytics/analytics-grade-levels.controller';
import { AnalyticsPlatformMetricsController } from '../analytics/analytics-platform-metrics.controller';
import { AssignmentsAdminController } from '../assignments/assignments-admin.controller';
import { AssignmentSubmissionsController } from '../assignments/assignment-submissions.controller';
import { AuditController } from '../audit/audit.controller';
import { AuditSearchSnapshotController } from '../audit/audit-search-snapshot.controller';
import { AuditSearchAuthorityGuard } from '../audit/audit-search-authority.guard';
import { PlatformOperatorGrantGuard } from '../platform/platform-operator-grant.guard';
import { AuthImpersonationController } from '../auth/auth-impersonation.controller';
import { BillingCatalogController } from '../billing/billing-catalog.controller';
import { BillingCurrencyRatesController } from '../billing/billing-currency-rates.controller';
import { BillingPlansController } from '../auth-calendar-billing/billing-plans.controller';
import { ChildConsentPolicyController } from '../students/child-consent-policy.controller';
import { DataHealthController } from '../auth-calendar-billing/data-health.controller';
import { DataImportLogController } from '../admin/data-import-log.controller';
import { FeatureFlagsController } from '../feature-flags/feature-flags.controller';
import { FinanceAnalyticsController } from '../finance/finance-analytics.controller';
import { FinanceDashboardController } from '../finance/finance-dashboard.controller';
import { FinanceInvoicesController } from '../finance/finance-invoices.controller';
import { FinanceOrgMgmtController } from '../finance/finance-org-mgmt.controller';
import { FinancePlatformCatalogController } from '../finance/finance-platform-catalog.controller';
import { FinancePlatformInvoicesController } from '../finance/finance-platform-invoices.controller';
import { FinancePlatformWritesController } from '../finance/finance-platform-writes.controller';
import { FinanceSubscriptionReadsController } from '../finance/finance-subscription-reads.controller';
import { FinanceSubscriptionsController } from '../finance/finance-subscriptions.controller';
import { HealthController } from './health.controller';
import { IntegrationsController } from '../integrations/integrations.controller';
import { IntegrationsCountryConfigController } from '../integrations/integrations-country-config.controller';
import { IntegrationsManagementController } from '../integrations/integrations-management.controller';
import { MiscAdminController } from '../misc/misc-admin.controller';
import { OnboardingInvitationsController } from '../onboarding/onboarding-invitations.controller';
import { OrganizationOnboardingController } from '../organization/organization-onboarding.controller';
import { PlatformPerformanceDutyGuard } from '../platform-performance/platform-performance-duty.guard';
import { PlanTemplatesController } from '../entitlements/plan-templates.controller';
import { PlatformAdminController } from '../platform/platform-admin.controller';
import { PlatformBulkController } from '../platform/platform-bulk.controller';
import { PlatformController } from '../platform/platform.controller';
import { PlatformHodAuditController } from '../platform/platform-hod-audit.controller';
import { PlatformInsightsController } from '../platform/platform-insights.controller';
import { PlatformPoliciesController } from '../platform/platform-policies.controller';
import { PlatformRevenueController } from '../platform/platform-revenue.controller';
import { PlatformSettingsItemsController } from '../platform/platform-settings-items.controller';
import { PlatformSubscriptionsController } from '../platform/platform-subscriptions.controller';
import { PlatformSystemController } from '../platform/platform-system.controller';
import { PlatformTenantsController } from '../platform/platform-tenants.controller';
import { PrincipalApprovalsListController } from '../principal/principal-approvals-list.controller';
import { PrincipalController } from '../principal/principal.controller';
import { PrincipalGradeReleaseController } from '../principal/principal-grade-release.controller';
import { PrincipalHodController } from '../principal/principal-hod.controller';
import { QueueStatusController } from '../queues/queue-status.controller';
import { SearchController } from '../search/search.controller';
import { SettingsAdminController } from '../settings/settings-admin.controller';
import { SettingsSystemController } from '../settings/settings-system.controller';
import { SubscriptionPaymentInitiationController } from '../finance/subscription-payment-initiation.controller';
import { SyncConflictReadController } from '../sync/sync-conflict-read.controller';
import { SyncController } from '../sync/sync.controller';
import { SyncRecordController } from '../sync/sync-record.controller';

/**
 * FR-002 (BP-AUDIT-SEARCH-001, LB-06-F09, SC-004): the platform operator is
 * denied every school-content operation, including routes where
 * platform_admin used to sit in a content allow-list. Reads the real @Roles
 * metadata (handler, then class) through Reflector, the same lookup the
 * RolesGuard performs, so a role re-added to a content route fails here.
 */
type ControllerClass = { name: string; prototype: object };

const CONTROLLERS: ControllerClass[] = [
  AdminController,
  AdminTestDataController,
  AdminCostMetricsController,
  AdminTablesController,
  AnalyticsController,
  AnalyticsGradeLevelsController,
  AnalyticsPlatformMetricsController,
  AssignmentsAdminController,
  AssignmentSubmissionsController,
  AuditController,
  AuditSearchSnapshotController,
  AuthImpersonationController,
  BillingCatalogController,
  BillingCurrencyRatesController,
  BillingPlansController,
  ChildConsentPolicyController,
  DataHealthController,
  DataImportLogController,
  FeatureFlagsController,
  FinanceAnalyticsController,
  FinanceDashboardController,
  FinanceInvoicesController,
  FinanceOrgMgmtController,
  FinancePlatformCatalogController,
  FinancePlatformInvoicesController,
  FinancePlatformWritesController,
  FinanceSubscriptionReadsController,
  FinanceSubscriptionsController,
  HealthController,
  IntegrationsController,
  IntegrationsCountryConfigController,
  IntegrationsManagementController,
  MiscAdminController,
  OnboardingInvitationsController,
  OrganizationOnboardingController,
  PlanTemplatesController,
  PlatformAdminController,
  PlatformBulkController,
  PlatformController,
  PlatformHodAuditController,
  PlatformInsightsController,
  PlatformPoliciesController,
  PlatformRevenueController,
  PlatformSettingsItemsController,
  PlatformSubscriptionsController,
  PlatformSystemController,
  PlatformTenantsController,
  PrincipalApprovalsListController,
  PrincipalController,
  PrincipalGradeReleaseController,
  PrincipalHodController,
  QueueStatusController,
  SearchController,
  SettingsAdminController,
  SettingsSystemController,
  SubscriptionPaymentInitiationController,
  SyncConflictReadController,
  SyncController,
  SyncRecordController,
];

const reflector = new Reflector();
const byName = new Map(CONTROLLERS.map((c) => [c.name, c]));

function handlerOf(
  controller: string,
  handler: string,
): {
  cls: ControllerClass;
  fn: (...args: unknown[]) => unknown;
} {
  const cls = byName.get(controller);
  if (!cls) throw new Error(`Controller not imported: ${controller}`);
  const fn = (cls.prototype as Record<string, unknown>)[handler];
  if (typeof fn !== 'function') {
    throw new Error(`Handler missing: ${controller}.${handler}`);
  }
  return { cls, fn: fn as (...args: unknown[]) => unknown };
}

function routeGuards(controller: string): unknown[] {
  const cls = byName.get(controller);
  if (!cls) throw new Error(`Controller not imported: ${controller}`);
  return (
    (Reflect.getMetadata('__guards__', cls as object) as
      unknown[] | undefined) ?? []
  );
}

function routeRoles(controller: string, handler: string): string[] {
  const { cls, fn } = handlerOf(controller, handler);
  return (
    reflector.getAllAndOverride<string[]>(ROLES_KEY, [fn, cls as never]) ?? []
  );
}

describe('FR-002 operator is denied every school-content operation', () => {
  it('FR-002: the classification list is closed and has no duplicate route', () => {
    const keys = PLATFORM_OPERATOR_ROUTE_DECISIONS.map(
      (d) => `${d.controller}.${d.handler}`,
    );
    expect(new Set(keys).size).toBe(keys.length);
    expect(Object.isFrozen(PLATFORM_OPERATOR_ROUTE_DECISIONS)).toBe(true);
    for (const d of PLATFORM_OPERATOR_ROUTE_DECISIONS) {
      expect(d.reason.length).toBeGreaterThan(0);
      expect(d.operator === 'KEPT').toBe(d.class === 'CONTROL_PLANE');
    }
  });

  it.each(
    OPERATOR_DENIED_ROUTES.map((d): [string, OperatorRouteDecision] => [
      `${d.route} (${d.class})`,
      d,
    ]),
  )('FR-002: %s does not admit platform_admin', (_label, d) => {
    const roles = routeRoles(d.controller, d.handler);
    // An empty list is a valid deny: RolesGuard fails closed on it.
    expect(Array.isArray(roles)).toBe(true);
    expect(roles).not.toContain(UserRole.PLATFORM_ADMIN);
  });

  it.each(
    OPERATOR_KEPT_ROUTES.map((d): [string, OperatorRouteDecision] => [
      d.route,
      d,
    ]),
  )(
    'FR-002: control-plane route %s still admits platform_admin',
    (_label, d) => {
      // OWNER-GRANT-001: a route rebound to the grant store admits the operator
      // through a live PLATFORM operator grant (AuditSearchAuthorityGuard), not
      // through the platform_admin label; either admission keeps the route.
      if (routeGuards(d.controller).includes(AuditSearchAuthorityGuard)) return;
      // J056 (CTO default 23): admitted by the platform performance duty, a
      // signed roster entry plus a live operator grant, not by the label.
      const { fn } = handlerOf(d.controller, d.handler);
      const handlerGuards: unknown = Reflect.getMetadata('__guards__', fn);
      if (
        Array.isArray(handlerGuards) &&
        handlerGuards.includes(PlatformPerformanceDutyGuard)
      )
        return;
      // BM-242: an operator picker admits by the live platform operator grant.
      const own = Reflect.getMetadata(
        '__guards__',
        handlerOf(d.controller, d.handler).fn,
      ) as unknown[] | undefined;
      if (own?.includes(PlatformOperatorGrantGuard)) return;
      expect(routeRoles(d.controller, d.handler)).toContain(
        UserRole.PLATFORM_ADMIN,
      );
    },
  );

  it('FR-002: support elevation stays denied to the operator (FR-013, FR-014)', () => {
    for (const handler of ['startImpersonation', 'endImpersonation']) {
      expect(routeRoles('AuthImpersonationController', handler)).not.toContain(
        UserRole.PLATFORM_ADMIN,
      );
    }
  });

  it('FR-002: no handler on a classified controller admits platform_admin unless it is a kept control-plane route', () => {
    const kept = new Set(
      OPERATOR_KEPT_ROUTES.map((d) => `${d.controller}.${d.handler}`),
    );
    const leaks: string[] = [];
    for (const cls of CONTROLLERS) {
      for (const name of Object.getOwnPropertyNames(cls.prototype)) {
        if (name === 'constructor') continue;
        const fn = (cls.prototype as Record<string, unknown>)[name];
        if (typeof fn !== 'function') continue;
        const roles =
          reflector.getAllAndOverride<string[]>(ROLES_KEY, [
            fn as never,
            cls as never,
          ]) ?? [];
        if (
          roles.includes(UserRole.PLATFORM_ADMIN) &&
          !kept.has(`${cls.name}.${name}`)
        ) {
          leaks.push(`${cls.name}.${name}`);
        }
      }
    }
    expect(leaks).toEqual([]);
  });

  it('BP-AUDIT-SEARCH-001 behaviour: the three control-plane audit writers emit exactly the searchable resource types', async () => {
    const emitted: unknown[] = [];
    const audit = {
      log: jest.fn((entry: { resourceType: string }) =>
        emitted.push(entry.resourceType),
      ),
    };
    const tx = {
      audit_logs: {
        create: jest.fn(async (args: { data: { resource_type: string } }) => {
          emitted.push(args.data.resource_type);
          return args.data;
        }),
      },
    };
    const logger = { warn: jest.fn() };
    logTenantUpdate(
      audit as never,
      'tenant-1',
      { status: 'suspended' },
      'operator-1',
    );
    await logSubscriptionPlanDeletion(
      tx as never,
      'tenant-1',
      'operator-1',
      'plan-1',
      'Basic',
    );
    await insertEntitlementDenial(tx as never, logger as never, {
      tenant_id: 'tenant-1',
      user_id: 'user-1',
      feature_key: 'students',
      denial_reason: 'QUOTA',
    });
    expect([...emitted].sort()).toEqual(
      [...CONTROL_PLANE_AUDIT_RESOURCE_TYPES].sort(),
    );
    // A global plan deletion without a tenant writes no tenant audit row.
    tx.audit_logs.create.mockClear();
    await logSubscriptionPlanDeletion(
      tx as never,
      undefined,
      'operator-1',
      'plan-2',
      'Pro',
    );
    expect(tx.audit_logs.create).not.toHaveBeenCalled();
  });

  it('BP-AUDIT-SEARCH-001 the operator audit search covers every control-plane audit writer and admits no other resource type', () => {
    // The operator's whole search scope is this closed allowlist. Each entry
    // must be a resource_type an audit writer in backend/src actually emits for
    // a control-plane operation, and each such writer must be searchable, or
    // the operator cannot see the fact it is responsible for.
    const writers: [string, string][] = [
      [
        readFileSync(
          resolve(__dirname, '..', 'platform/platform-audit.helper.ts'),
          'utf8',
        ),
        'Tenant',
      ],
      [
        readFileSync(
          resolve(__dirname, '..', 'finance/finance-platform-audit.helper.ts'),
          'utf8',
        ),
        'SubscriptionPlan',
      ],
      [
        readFileSync(
          resolve(
            __dirname,
            '..',
            'entitlements/entitlements-quota-limit.helper.ts',
          ),
          'utf8',
        ),
        'entitlement',
      ],
    ];
    const covered = new Set<string>();
    for (const [source, resourceType] of writers) {
      expect(source).toMatch(
        new RegExp(`resource_?[Tt]ype: '${resourceType}'`),
      );
      expect(CONTROL_PLANE_AUDIT_RESOURCE_TYPES).toContain(resourceType);
      covered.add(resourceType);
    }
    expect([...covered].sort()).toEqual(
      [...CONTROL_PLANE_AUDIT_RESOURCE_TYPES].sort(),
    );

    // Tenant-content, school-content and support facts are outside the operator
    // scope (LB-06-F09, O-37-1): none of them may be added to the allowlist
    // without a new decision.
    for (const outOfScope of [
      'students',
      'Grade',
      'attendance',
      'medical_records',
      'fee_invoices',
      'SupportTicket',
      'tenant',
      'impersonation.start',
    ]) {
      expect(CONTROL_PLANE_AUDIT_RESOURCE_TYPES).not.toContain(outOfScope);
    }
  });
});
