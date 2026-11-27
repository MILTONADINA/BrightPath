import 'reflect-metadata';
import {
  ForbiddenException,
  RequestMethod,
  UnauthorizedException,
} from '@nestjs/common';
import {
  METHOD_METADATA,
  PATH_METADATA,
  ROUTE_ARGS_METADATA,
} from '@nestjs/common/constants';
import { AdvancedAnalyticsController } from './advanced-analytics.controller';
import { AnalyticsActivityController } from './analytics-activity.controller';
import { AnalyticsChartsController } from './analytics-charts.controller';
import { AnalyticsController } from './analytics.controller';
import { AnalyticsEngagementController } from './analytics-engagement.controller';
import { AnalyticsGradeLevelsController } from './analytics-grade-levels.controller';
import { AnalyticsMetricsController } from './analytics-metrics.controller';
import { AnalyticsPredictiveController } from './analytics-predictive.controller';
import { AnalyticsRiskController } from './analytics-risk.controller';
import { KcseAnalyticsController } from './kcse-analytics.controller';
import { ReportDatasetsController } from './report-datasets.controller';
import { RiskAlertsController } from './risk-alerts.controller';

/**
 * Fail-closed request identity: every handler below must refuse a request that
 * carries no tenant (403) or no actor (401) BEFORE touching its service.
 * Backend Prisma runs as service_role, so a '' tenant/actor must never reach it.
 */
type Ctor = new (...args: never[]) => object;
type Need = 'tenant' | 'actor' | 'both';
type ArgMeta = {
  index: number;
  data?: unknown;
  factory?: (data: unknown, ctx: unknown) => unknown;
};

const CASES: Array<[Ctor, Array<[string, Need]>]> = [
  [
    AdvancedAnalyticsController,
    [
      ['getAdvancedAnalytics', 'actor'],
      ['getClassPerformanceComparison', 'actor'],
      ['getPerformanceTrends', 'actor'],
      ['getStudentEngagement', 'actor'],
      ['getStudentsAtRisk', 'actor'],
    ],
  ],
  [AnalyticsActivityController, [['getActivityFeed', 'tenant']]],
  [
    AnalyticsChartsController,
    [
      ['getAttendanceBreakdown', 'actor'],
      ['getCoursePerformance', 'actor'],
      ['getEnrollmentChart', 'actor'],
      ['getGradeDistributionChart', 'actor'],
      ['getStudentPerformanceChart', 'actor'],
    ],
  ],
  [
    AnalyticsController,
    [
      ['getAcademicPerformance', 'actor'],
      ['getAttendanceTrends', 'actor'],
      ['getDashboardStats', 'actor'],
      ['getFinancialTrends', 'actor'],
    ],
  ],
  [
    AnalyticsEngagementController,
    [
      ['fetchEngagementMetrics', 'tenant'],
      ['getAttendanceByClass', 'both'],
      ['getAttendanceSummary', 'actor'],
      ['getClassComparisons', 'actor'],
      ['getRevenueByPaymentMethod', 'both'],
      ['getTopPerformers', 'both'],
    ],
  ],
  [AnalyticsGradeLevelsController, [['getGradeLevelOverview', 'actor']]],
  [
    AnalyticsMetricsController,
    [
      ['getOnboardingFunnelData', 'tenant'],
      ['getSchoolStats', 'actor'],
      ['getStudentEnrollmentStats', 'both'],
    ],
  ],
  [
    AnalyticsPredictiveController,
    [
      ['attendancePatterns', 'actor'],
      ['detectPatterns', 'actor'],
      ['gradeTrends', 'actor'],
      ['policyTemplates', 'actor'],
      ['recentAlerts', 'actor'],
    ],
  ],
  [
    AnalyticsRiskController,
    [
      ['calculate', 'actor'],
      ['calculateBulk', 'actor'],
      ['listAlerts', 'actor'],
    ],
  ],
  [KcseAnalyticsController, [['getYear', 'actor']]],
  [
    ReportDatasetsController,
    [
      ['attendance', 'actor'],
      ['classPerformance', 'actor'],
    ],
  ],
  [
    RiskAlertsController,
    [
      ['acknowledge', 'actor'],
      ['dismiss', 'actor'],
      ['resolve', 'actor'],
    ],
  ],
];

const serviceCalls: string[] = [];
/** Every property of the stub is a function that records and fails when called. */
const failingService = (): object =>
  new Proxy(
    {},
    {
      get: (_target, prop) => {
        if (prop === 'then') return undefined;
        return () => {
          serviceCalls.push(String(prop));
          throw new Error(`service called: ${String(prop)}`);
        };
      },
    },
  );

const scope = {
  headers: {},
  organizationScope: { tenantWide: true, organizationIds: [] },
  authorizedRoleRows: [{ role: 'admin', organization_id: null }],
  authorizedRoles: ['admin'],
  userRoles: ['admin'],
};
const withoutTenant = { ...scope, user: { sub: 'actor-1' } };
const withoutActor = { ...scope, user: { tenant_id: 'tenant-1' } };

/** Place the request ONLY in the slot its @Req()/@Request() decorator occupies. */
function argsFor(ctor: Ctor, handler: string, req: object): unknown[] {
  const meta: Record<string, ArgMeta> =
    Reflect.getMetadata(ROUTE_ARGS_METADATA, ctor, handler) ?? {};
  const args: unknown[] = [];
  for (const [key, m] of Object.entries(meta)) {
    if (key.includes('customRouteArgs')) {
      // @CurrentUser() and friends: run the decorator factory against req.
      args[m.index] = m.factory?.(m.data, {
        switchToHttp: () => ({ getRequest: () => req }),
      });
    } else if (key.startsWith('0:')) {
      args[m.index] = req; // @Req() / @Request()
    } else {
      args[m.index] = key.startsWith('5:') ? 'actor-1' : {};
    }
  }
  return args;
}

function routeHandlers(ctor: Ctor): string[] {
  return Object.getOwnPropertyNames(ctor.prototype).filter((name) => {
    const fn: unknown = Reflect.get(ctor.prototype, name);
    return (
      name !== 'constructor' &&
      typeof fn === 'function' &&
      Reflect.getMetadata(METHOD_METADATA, fn) !== undefined
    );
  });
}

function invoke(ctor: Ctor, handler: string, req: object): Promise<unknown> {
  const arity: number =
    Reflect.getMetadata('design:paramtypes', ctor)?.length ?? 0;
  const instance = new ctor(
    ...(Array.from({ length: arity }, failingService) as never[]),
  );
  const fn = Reflect.get(instance, handler) as (...a: unknown[]) => unknown;
  return Promise.resolve().then(() =>
    fn.apply(instance, argsFor(ctor, handler, req)),
  );
}

function label(ctor: Ctor, handler: string): string {
  const fn: unknown = Reflect.get(ctor.prototype, handler);
  const verb =
    RequestMethod[Reflect.getMetadata(METHOD_METADATA, fn as object)];
  const path = Reflect.getMetadata(PATH_METADATA, fn as object);
  return `${ctor.name}.${handler} (${verb} /${path})`;
}

describe('analytics request identity (fail closed)', () => {
  beforeEach(() => {
    serviceCalls.length = 0;
  });

  it.each(CASES.map(([ctor, hs]) => [ctor.name, ctor, hs] as const))(
    '%s lists only real route handlers',
    (_name, ctor, handlers) => {
      const real = routeHandlers(ctor);
      expect(handlers.length).toBeGreaterThan(0);
      for (const [handler] of handlers) expect(real).toContain(handler);
    },
  );

  const rows = CASES.flatMap(([ctor, hs]) =>
    hs.map(
      ([handler, need]) => [label(ctor, handler), ctor, handler, need] as const,
    ),
  );

  it.each(rows.filter(([, , , need]) => need !== 'actor'))(
    '%s refuses a request with no tenant (403)',
    async (_label, ctor, handler) => {
      await expect(invoke(ctor, handler, withoutTenant)).rejects.toBeInstanceOf(
        ForbiddenException,
      );
      expect(serviceCalls).toEqual([]);
    },
  );

  it.each(rows.filter(([, , , need]) => need !== 'tenant'))(
    '%s refuses a request with no actor (401)',
    async (_label, ctor, handler) => {
      await expect(invoke(ctor, handler, withoutActor)).rejects.toBeInstanceOf(
        UnauthorizedException,
      );
      expect(serviceCalls).toEqual([]);
    },
  );
});
