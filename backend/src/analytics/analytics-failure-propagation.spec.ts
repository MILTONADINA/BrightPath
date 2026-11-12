import { ExecutionContext, INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request = require('supertest');
import { HttpExceptionFilter } from '../common/filters/http-exception.filter';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { AnalyticsEngagementController } from './analytics-engagement.controller';
import { AnalyticsMetricsController } from './analytics-metrics.controller';
import { AttendanceSummaryService } from './attendance-summary.service';
import { StatsMetricsService } from './stats-metrics.service';
import { StatsService } from './stats.service';
import { StatsTenantAnalyticsService } from './stats-tenant-analytics.service';

const UUID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

describe('analytics dependency failure HTTP contract', () => {
  let app: INestApplication;
  const prisma = {
    $queryRaw: jest.fn(),
    // getRevenueByPaymentMethod narrows to the tenant's own currency, so the
    // tenant row is read for its unit before the rollup.
    tenants: { findUnique: jest.fn().mockResolvedValue({ currency: 'KES' }) },
    audit_logs: { count: jest.fn() },
    assignment_submissions: { count: jest.fn() },
    students: { count: jest.fn() },
  };

  beforeAll(async () => {
    const tenantAnalytics = new StatsTenantAnalyticsService(
      prisma as unknown as PrismaService,
    );
    const metrics = new StatsMetricsService(prisma as unknown as PrismaService);
    const statsFacade = {
      getAttendanceByClass: (tenantId: string) =>
        tenantAnalytics.getAttendanceByClass(tenantId),
      getRevenueByPaymentMethod: (tenantId: string) =>
        tenantAnalytics.getRevenueByPaymentMethod(tenantId),
      getTopPerformers: (tenantId: string) =>
        tenantAnalytics.getTopPerformers(tenantId),
      fetchEngagementMetrics: (tenantId: string) =>
        metrics.fetchEngagementMetrics(tenantId),
      getStudentEnrollmentStats: (tenantId: string) =>
        metrics.getStudentEnrollmentStats(tenantId),
    };
    const moduleRef: TestingModule = await Test.createTestingModule({
      controllers: [AnalyticsEngagementController, AnalyticsMetricsController],
      providers: [
        { provide: StatsService, useValue: statsFacade },
        { provide: AttendanceSummaryService, useValue: {} },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({
        canActivate: (context: ExecutionContext) => {
          context.switchToHttp().getRequest().user = {
            sub: 'tagged-user',
            userId: 'tagged-user',
            tenant_id: 'tagged-tenant',
          };
          context.switchToHttp().getRequest().authorizedRoleRows = [
            { role: 'admin', organization_id: null },
          ];
          context.switchToHttp().getRequest().organizationScope = {
            tenantWide: true,
            organizationIds: [],
          };
          return true;
        },
      })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    app = moduleRef.createNestApplication();
    app.useGlobalFilters(new HttpExceptionFilter());
    await app.init();
  });

  beforeEach(() => {
    jest.clearAllMocks();
    prisma.$queryRaw.mockResolvedValue([]);
    prisma.audit_logs.count.mockResolvedValue(0);
    prisma.assignment_submissions.count.mockResolvedValue(0);
    prisma.students.count.mockResolvedValue(0);
  });

  afterAll(async () => app.close());

  const failureCases = [
    ['/analytics/attendance/by-class', '$queryRaw'],
    ['/analytics/finance/revenue-by-method', '$queryRaw'],
    ['/analytics/academic/top-performers', '$queryRaw'],
    ['/analytics/engagement/metrics', 'audit_logs'],
    ['/analytics/student/enrollment-stats', 'students'],
  ] as const;

  it.each(failureCases)(
    'GET %s returns a 500 envelope when %s rejects',
    async (path, dependency) => {
      const taggedFailure = new Error(`TAGGED_${dependency}_FAILURE`);
      if (dependency === '$queryRaw') {
        prisma.$queryRaw.mockRejectedValue(taggedFailure);
      } else {
        prisma[dependency].count.mockRejectedValue(taggedFailure);
      }

      const response = await request(app.getHttpServer()).get(path).expect(500);

      expect(response.body).toEqual(
        expect.objectContaining({
          success: false,
          data: null,
          // Error envelope v1: the redacted 500 carries its retry contract
          // and one correlation id echoed as the request id.
          error: {
            envelope_version: 1,
            code: 'INTERNAL_SERVER_ERROR',
            message: 'An unexpected error occurred. Please try again later.',
            message_key: 'error.internal.retry_later',
            client_transition: 'retry_later',
            reconciliation: 'read_status_by_intent',
            retryability: 'with_backoff',
            retryable: true,
            correlation_id: expect.stringMatching(UUID),
            request_id: response.body.error.correlation_id,
          },
          meta: expect.objectContaining({ path, method: 'GET' }),
        }),
      );
      expect(response.body).not.toEqual(
        expect.objectContaining({
          totalStudents: 0,
          active: 0,
          logins: 0,
        }),
      );
    },
  );

  it('returns exact 200 empty states when every dependency succeeds empty', async () => {
    const attendance = await request(app.getHttpServer()).get(
      '/analytics/attendance/by-class',
    );
    const revenue = await request(app.getHttpServer()).get(
      '/analytics/finance/revenue-by-method',
    );
    const performers = await request(app.getHttpServer()).get(
      '/analytics/academic/top-performers',
    );
    const engagement = await request(app.getHttpServer()).get(
      '/analytics/engagement/metrics',
    );
    const enrollment = await request(app.getHttpServer()).get(
      '/analytics/student/enrollment-stats',
    );

    expect(attendance.status).toBe(200);
    expect(attendance.body).toEqual([]);
    expect(revenue.status).toBe(200);
    expect(revenue.body).toEqual({});
    expect(performers.status).toBe(200);
    expect(performers.body).toEqual([]);
    expect(engagement.status).toBe(200);
    expect(engagement.body).toEqual({
      logins: 0,
      assignmentSubmissions: 0,
      period: '30d',
    });
    expect(enrollment.status).toBe(200);
    expect(enrollment.body).toEqual({
      active: 0,
      graduated: 0,
      withdrawn: 0,
      transferred: 0,
    });
  });
});
