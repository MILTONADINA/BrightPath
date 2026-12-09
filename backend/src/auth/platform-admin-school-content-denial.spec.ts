import {
  ExecutionContext,
  ForbiddenException,
  Logger,
  Type,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Test, TestingModule } from '@nestjs/testing';
import { PrismaService } from '../prisma/prisma.service';
import { requestSnapshotReads } from './request-snapshot-prisma.spec-helper';
import { RolesGuard } from './roles.guard';
import { ROLES_KEY } from './roles.decorator';
import { AdminController } from '../admin/admin.controller';
import { AdminTestDataController } from '../admin/admin-test-data.controller';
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
  ['admin test-data cleanup', AdminTestDataController, 'cleanupTestData'],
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
  [
    'impersonation audit logs',
    AuthImpersonationController,
    'getImpersonationLogs',
  ],
  [
    'impersonation audit stats',
    AuthImpersonationController,
    'getImpersonationStats',
  ],
  [
    'impersonation action',
    AuthImpersonationController,
    'logImpersonationAction',
  ],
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
  const targetOrganizationRead = jest.fn();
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
            organizations: {
              ...requestSnapshotReads().organizations,
              findFirst: targetOrganizationRead,
            },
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

  // INV-SEC-059 / feature 82 FR-011 / O-05-2. Verify the denial boundary,
  // not just the role decorator: no target lookup/handler and no disclosure,
  // even if stale navigation/token fields claim school-admin authority.
  it.each(REMOVED_SCHOOL_CONTENT_ROUTES)(
    '%s: operator/support denial precedes target disclosure',
    async (_label, ctrl, method) => {
      const warn = jest.spyOn(Logger.prototype, 'warn').mockImplementation();
      const targetHandler = jest.fn();
      const targets = [
        'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
        'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
      ];
      try {
        for (const role of ['platform_admin', 'support']) {
          for (const tenantId of ['tenant-1', null]) {
            userRolesFindMany.mockResolvedValue([
              { role, tenant_id: tenantId, organization_id: null },
            ]);
            const responses: unknown[] = [];
            for (const target of targets) {
              const request = {
                user: {
                  sub: 'operator-1',
                  tenant_id: tenantId,
                  roles: ['admin'],
                },
                userRoles: ['admin'],
                authorizedRoles: ['admin'],
                headers: {
                  'x-impersonation-token': 'client-selected',
                  'x-nav-visible': 'admin',
                },
                query: { organization_id: target },
                params: { id: target },
                body: { targetUserId: target, reason: 'synthetic support' },
              };
              const error: unknown = await guard
                .canActivate(contextFor(handlerOf(ctrl, method), ctrl, request))
                .then(
                  () => targetHandler(),
                  (denial: unknown) => denial,
                );
              expect(error).toBeInstanceOf(ForbiddenException);
              if (!(error instanceof ForbiddenException))
                throw new Error('expected closed denial');
              responses.push(error.getResponse());
              expect(error.getStatus()).toBe(403);
            }
            expect(responses[0]).toEqual(responses[1]);
            for (const target of targets) {
              expect(JSON.stringify(responses)).not.toContain(target);
              expect(JSON.stringify(warn.mock.calls)).not.toContain(target);
            }
          }
        }
        expect(targetOrganizationRead).not.toHaveBeenCalled();
        expect(targetHandler).not.toHaveBeenCalled();
      } finally {
        warn.mockRestore();
      }
    },
  );

  it('positive control: a current school-admin grant reaches the authorized boundary, then revocation denies the next request', async () => {
    const [, , method] = REMOVED_SCHOOL_CONTENT_ROUTES[0];
    const ctrl = AdminController;
    userRolesFindMany.mockResolvedValue([
      { role: 'admin', tenant_id: 'tenant-1', organization_id: null },
    ]);
    const context = () =>
      contextFor(handlerOf(ctrl, method), ctrl, {
        user: { sub: 'school-admin', tenant_id: 'tenant-1' },
        headers: {},
        query: {},
        params: {},
        body: {},
      });
    await expect(guard.canActivate(context())).resolves.toBe(true);
    userRolesFindMany.mockResolvedValue([
      { role: 'platform_admin', tenant_id: 'tenant-1', organization_id: null },
    ]);
    await expect(guard.canActivate(context())).rejects.toBeInstanceOf(
      ForbiddenException,
    );
  });
});
