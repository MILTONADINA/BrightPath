import { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request = require('supertest');
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { HttpExceptionFilter } from '../common/filters/http-exception.filter';
import { PrismaService } from '../prisma/prisma.service';
import { PlatformController } from './platform.controller';
import { PlatformIntegrationHealthService } from './platform-integration-health.service';
import { PlatformPublicSettingsService } from './platform-public-settings.service';
import { PlatformRevenueFxService } from './platform-revenue-fx.service';
import { PlatformService } from './platform.service';
import { PlatformSettingsJsonService } from './platform-settings-json.service';
import { PlatformStatsService } from './platform-stats.service';
import { PlatformWebhookTestService } from './platform-webhook-test.service';

describe('platform approximate-count HTTP contract', () => {
  let app: INestApplication;
  const prisma = {
    $queryRaw: jest.fn(),
    tenants: { count: jest.fn() },
    tenant_subscription: { findMany: jest.fn() },
  };
  const fx = { paymentRevenue: jest.fn() };

  beforeAll(async () => {
    const stats = new PlatformStatsService(
      prisma as unknown as PrismaService,
      fx as unknown as PlatformRevenueFxService,
    );
    const platformFacade = {
      getPlatformStats: () => stats.getPlatformStats(),
      getPlatformMetrics: () => stats.getPlatformMetrics(),
    };
    const moduleRef: TestingModule = await Test.createTestingModule({
      controllers: [PlatformController],
      providers: [
        { provide: PlatformService, useValue: platformFacade },
        { provide: PlatformSettingsJsonService, useValue: {} },
        { provide: PlatformWebhookTestService, useValue: {} },
        { provide: PlatformIntegrationHealthService, useValue: {} },
        { provide: PlatformPublicSettingsService, useValue: {} },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    app = moduleRef.createNestApplication();
    app.useGlobalFilters(new HttpExceptionFilter());
    await app.init();
  });

  beforeEach(() => {
    jest.clearAllMocks();
    prisma.tenants.count.mockResolvedValue(0);
    prisma.tenant_subscription.findMany.mockResolvedValue([]);
    fx.paymentRevenue.mockResolvedValue({
      revenue: '0.00',
      currency: 'KES',
      byCurrency: [],
      mixedCurrency: false,
      unconvertedCurrencies: [],
    });
  });

  afterAll(async () => app.close());

  it('GET /platform/stats returns 500 when the user count rejects', async () => {
    prisma.$queryRaw.mockRejectedValue(
      new Error('TAGGED_PLATFORM_USER_COUNT_FAILURE'),
    );

    const response = await request(app.getHttpServer())
      .get('/platform/stats')
      .expect(500);

    expect(response.body).toEqual(
      expect.objectContaining({
        success: false,
        data: null,
        // Error envelope v1 adds correlation and retry guidance fields.
        error: expect.objectContaining({
          code: 'INTERNAL_SERVER_ERROR',
          message: 'An unexpected error occurred. Please try again later.',
          retryable: true,
        }),
        meta: expect.objectContaining({
          path: '/platform/stats',
          method: 'GET',
        }),
      }),
    );
    expect(response.body).not.toHaveProperty('totalUsers');
    expect(JSON.stringify(response.body)).not.toContain(
      'TAGGED_PLATFORM_USER_COUNT_FAILURE',
    );
  });

  it.each([
    ['student', 1],
    ['staff', 2],
  ] as const)(
    'GET /platform/metrics returns 500 when the %s count rejects',
    async (label, failedQueryIndex) => {
      const results: Array<unknown> = [
        [{ estimate: 17n }],
        [{ estimate: 23n }],
        [{ estimate: 5n }],
      ];
      prisma.$queryRaw.mockImplementation(() => {
        const result = results.shift();
        const index = 3 - results.length - 1;
        return index === failedQueryIndex
          ? Promise.reject(new Error(`TAGGED_PLATFORM_${label}_FAILURE`))
          : Promise.resolve(result);
      });

      const response = await request(app.getHttpServer())
        .get('/platform/metrics')
        .expect(500);

      expect(response.body.success).toBe(false);
      expect(response.body.error.code).toBe('INTERNAL_SERVER_ERROR');
      expect(response.body.meta).toEqual(
        expect.objectContaining({ path: '/platform/metrics', method: 'GET' }),
      );
      expect(response.body).not.toHaveProperty('total_students');
      expect(response.body).not.toHaveProperty('total_staff');
    },
  );

  it('preserves genuine zero counts as an exact successful response', async () => {
    prisma.$queryRaw.mockResolvedValue([{ estimate: 0n }]);

    const response = await request(app.getHttpServer())
      .get('/platform/stats')
      .expect(200);

    expect(response.body).toEqual({
      totalTenants: 0,
      activeTenants: 0,
      totalUsers: 0,
      monthlyRevenue: '0.00',
    });
  });
});
