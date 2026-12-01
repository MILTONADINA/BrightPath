import { ExecutionContext, ForbiddenException, Type } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Test, TestingModule } from '@nestjs/testing';
import { PrismaService } from '../prisma/prisma.service';
import { requestSnapshotReads } from './request-snapshot-prisma.spec-helper';
import { RolesGuard } from './roles.guard';
import { ROLES_KEY } from './roles.decorator';
import { AdminController } from '../admin/admin.controller';
import { DataImportLogController } from '../admin/data-import-log.controller';
import { AdminCostMetricsController } from '../admin/admin-cost-metrics.controller';
import { AnalyticsPlatformMetricsController } from '../analytics/analytics-platform-metrics.controller';
import { AnalyticsController } from '../analytics/analytics.controller';
import { AnalyticsGradeLevelsController } from '../analytics/analytics-grade-levels.controller';
import { AssignmentSubmissionsController } from '../assignments/assignment-submissions.controller';
import { AssignmentsAdminController } from '../assignments/assignments-admin.controller';
import { AuditController } from '../audit/audit.controller';
import { DataHealthController } from '../auth-calendar-billing/data-health.controller';
import { AuthImpersonationController } from './auth-impersonation.controller';
import { FinanceAnalyticsController } from '../finance/finance-analytics.controller';
import { FinanceDashboardController } from '../finance/finance-dashboard.controller';
import { FinanceInvoicesController } from '../finance/finance-invoices.controller';
import { IntegrationsCountryConfigController } from '../integrations/integrations-country-config.controller';
import { IntegrationsManagementController } from '../integrations/integrations-management.controller';
import { IntegrationsController } from '../integrations/integrations.controller';
import { OnboardingInvitationsController } from '../onboarding/onboarding-invitations.controller';
import { PrincipalGradeReleaseController } from '../principal/principal-grade-release.controller';
import { PrincipalHodController } from '../principal/principal-hod.controller';
import { PrincipalController } from '../principal/principal.controller';
import { PrincipalApprovalsListController } from '../principal/principal-approvals-list.controller';
import { SettingsSystemController } from '../settings/settings-system.controller';
import { SyncRecordController } from '../sync/sync-record.controller';
import { SyncController } from '../sync/sync.controller';
import { SyncConflictReadController } from '../sync/sync-conflict-read.controller';

/**
 * FR-002 / CTO decision 1 (2026-11-10). platform_admin is kept only on
 * control-plane routes (backend/src/platform/**, billing, subscriptions, feature
 * flags, system health and ops). Every school-content route below had it removed
 * from its @Roles. docs/architecture/RBAC.md: a role label never grants
 * blanket authority, so a platform_admin-only actor must be denied (403) by the
 * real RolesGuard, both with a tenant-scoped platform row and with a global one.
 */

type Ctrl = Type<object>;
type Handler = (...args: never[]) => unknown;

const REMOVED_SCHOOL_CONTENT_ROUTES: ReadonlyArray<
  readonly [string, Ctrl, string]
> = [
  ['admin GET import-history', AdminController, 'getImportHistory'],
  ['admin test-data cleanup', AdminController, 'cleanupTestData'],
  ['data import log', DataImportLogController, 'logImport'],
  ['admin cost-metrics', AdminCostMetricsController, 'costMetrics'],
  [
    'analytics network',
    AnalyticsPlatformMetricsController,
    'getNetworkAnalytics',
  ],
  ['analytics dashboard stats', AnalyticsController, 'getDashboardStats'],
  [
    'analytics grade-level overview',
    AnalyticsGradeLevelsController,
    'getGradeLevelOverview',
  ],
  [
    'assignment submissions list',
    AssignmentSubmissionsController,
    'listForAssignment',
  ],
  ['assignment submission grade', AssignmentSubmissionsController, 'grade'],
  [
    'assignment submission return',
    AssignmentSubmissionsController,
    'returnSubmission',
  ],
  ['assignment create', AssignmentsAdminController, 'create'],
  ['assignment update', AssignmentsAdminController, 'update'],
  ['assignment publish', AssignmentsAdminController, 'publish'],
  ['assignment close', AssignmentsAdminController, 'close'],
  ['assignment remove', AssignmentsAdminController, 'remove'],
  ['audit-log write', AuditController, 'create'],
  ['data health', DataHealthController, 'getDataHealth'],
  ['impersonation start', AuthImpersonationController, 'startImpersonation'],
  ['impersonation end', AuthImpersonationController, 'endImpersonation'],
  ['finance monthly revenue', FinanceAnalyticsController, 'monthlyRevenue'],
  ['finance MRR', FinanceAnalyticsController, 'mrr'],
  ['finance average invoice', FinanceAnalyticsController, 'avgInvoice'],
  ['finance collection rate', FinanceAnalyticsController, 'collectionRate'],
  ['finance payment methods', FinanceAnalyticsController, 'paymentMethods'],
  ['finance payment analytics', FinanceAnalyticsController, 'paymentAnalytics'],
  ['finance user organization', FinanceDashboardController, 'userOrganization'],
  ['finance summary', FinanceInvoicesController, 'getSummary'],
  ['finance summary stats', FinanceInvoicesController, 'getSummaryStats'],
  [
    'integrations country config',
    IntegrationsCountryConfigController,
    'countryConfig',
  ],
  ['integrations list', IntegrationsManagementController, 'list'],
  [
    'integrations by provider',
    IntegrationsManagementController,
    'getByProvider',
  ],
  ['integrations update', IntegrationsManagementController, 'update'],
  ['integrations save credentials', IntegrationsController, 'saveCredentials'],
  ['integrations test connection', IntegrationsController, 'testConnection'],
  [
    'staff invitation create',
    OnboardingInvitationsController,
    'createInvitation',
  ],
  [
    'grade release current term',
    PrincipalGradeReleaseController,
    'currentTerm',
  ],
  [
    'grade release term assessments',
    PrincipalGradeReleaseController,
    'termAssessments',
  ],
  ['grade release grade stats', PrincipalGradeReleaseController, 'gradeStats'],
  [
    'grade release active students',
    PrincipalGradeReleaseController,
    'activeStudentCount',
  ],
  ['assign HOD', PrincipalHodController, 'assignHod'],
  ['principal recipient counts', PrincipalController, 'recipientCounts'],
  ['principal approval counts', PrincipalController, 'approvalCounts'],
  ['principal assessment count', PrincipalController, 'assessmentsCount'],
  ['principal expense count', PrincipalController, 'expensesCount'],
  ['principal leave count', PrincipalController, 'leaveRequestsCount'],
  ['principal system alerts', PrincipalController, 'systemAlerts'],
  ['principal orphaned HODs', PrincipalController, 'orphanedHods'],
  [
    'approvals pending assessments',
    PrincipalApprovalsListController,
    'pendingAssessments',
  ],
  [
    'approvals pending leave',
    PrincipalApprovalsListController,
    'pendingLeaveRequests',
  ],
  [
    'approvals recent communications',
    PrincipalApprovalsListController,
    'recentCommunications',
  ],
  ['settings system read', SettingsSystemController, 'getSystem'],
  ['settings system upsert', SettingsSystemController, 'upsertSystem'],
  ['settings tenant localization', SettingsSystemController, 'updateTenant'],
  ['sync record create', SyncRecordController, 'syncRecordCreate'],
  ['sync record update', SyncRecordController, 'syncRecordUpdate'],
  ['sync record delete', SyncRecordController, 'syncRecordDelete'],
  [
    'sync table (PWA, disabled envelope)',
    SyncController,
    'refuseTableEnvelope',
  ],
  ['sync conflict read', SyncConflictReadController, 'read'],
];

function handlerOf(ctrl: Ctrl, method: string): Handler {
  return Reflect.get(ctrl.prototype, method) as Handler;
}

function contextFor(
  handler: Handler,
  ctrl: Ctrl,
  request: object,
): ExecutionContext {
  return {
    getHandler: () => handler,
    getClass: () => ctrl,
    switchToHttp: () => ({ getRequest: () => request }),
  } as ExecutionContext;
}

describe('FR-002: platform_admin is denied school-content routes (RBAC.md)', () => {
  let guard: RolesGuard;
  const userRolesFindMany = jest.fn();
  const reflector = new Reflector();

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        RolesGuard,
        { provide: Reflector, useValue: reflector },
        {
          provide: PrismaService,
          // FR-014: the guard decides on the live snapshot reads; only the
          // role rows vary per test.
          useValue: {
            ...requestSnapshotReads(),
            user_roles: { findMany: userRolesFindMany },
          },
        },
      ],
    }).compile();
    guard = module.get(RolesGuard);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it.each(REMOVED_SCHOOL_CONTENT_ROUTES)(
    '%s (%s.%s): @Roles omits platform_admin',
    (_label, ctrl, method) => {
      const roles =
        reflector.getAllAndOverride<string[]>(ROLES_KEY, [
          handlerOf(ctrl, method),
          ctrl,
        ]) ?? [];
      expect(roles.length).toBeGreaterThan(0);
      expect(roles).not.toContain('platform_admin');
    },
  );

  it.each(REMOVED_SCHOOL_CONTENT_ROUTES)(
    '%s (%s.%s): a tenant-scoped platform_admin row gets 403',
    async (_label, ctrl, method) => {
      userRolesFindMany.mockResolvedValue([
        {
          role: 'platform_admin',
          tenant_id: 'tenant-1',
          organization_id: null,
        },
      ]);
      const request = {
        user: { sub: 'operator-1', tenant_id: 'tenant-1' },
        headers: {},
        query: {},
        body: {},
        params: {},
      };
      await expect(
        guard.canActivate(contextFor(handlerOf(ctrl, method), ctrl, request)),
      ).rejects.toBeInstanceOf(ForbiddenException);
    },
  );

  it.each(REMOVED_SCHOOL_CONTENT_ROUTES)(
    '%s (%s.%s): a global platform_admin row gets 403',
    async (_label, ctrl, method) => {
      userRolesFindMany.mockResolvedValue([
        { role: 'platform_admin', tenant_id: null, organization_id: null },
      ]);
      const request = {
        user: { sub: 'operator-1' },
        headers: {},
        query: {},
        body: {},
        params: {},
      };
      await expect(
        guard.canActivate(contextFor(handlerOf(ctrl, method), ctrl, request)),
      ).rejects.toBeInstanceOf(ForbiddenException);
    },
  );
});
