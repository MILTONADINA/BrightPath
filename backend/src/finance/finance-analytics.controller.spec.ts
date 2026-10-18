import { requestFixture } from '../../test/request-fixture';
import { UnauthorizedException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { FinanceAnalyticsController } from './finance-analytics.controller';
import { FinanceAnalyticsService } from './finance-analytics.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { ROLES_KEY, UserRole } from '../auth/roles.decorator';
import { DECORATORS } from '@nestjs/swagger';
import {
  AverageInvoiceAnalyticsResponseDto,
  CollectionRateAnalyticsResponseDto,
  MonthlyRevenueResponseDto,
  MrrAnalyticsResponseDto,
  PaymentAnalyticsResponseDto,
  PaymentMethodAnalyticsResponseDto,
} from './dto/finance-analytics-response.dto';

const organizationScope = { tenantWide: false, organizationIds: ['school-a'] };
const req = {
  user: { sub: 'u-1' },
  organizationScope,
} as unknown as RoleScopedRequest;

describe('FinanceAnalyticsController', () => {
  let controller: FinanceAnalyticsController;
  let analytics: jest.Mocked<FinanceAnalyticsService>;

  beforeEach(async () => {
    analytics = {
      monthlyRevenue: jest.fn().mockResolvedValue([]),
      mrr: jest.fn().mockResolvedValue({}),
      avgInvoice: jest.fn().mockResolvedValue({}),
      collectionRate: jest.fn().mockResolvedValue({}),
      paymentMethods: jest.fn().mockResolvedValue([]),
      paymentAnalytics: jest.fn().mockResolvedValue({}),
    } as unknown as jest.Mocked<FinanceAnalyticsService>;

    const module: TestingModule = await Test.createTestingModule({
      controllers: [FinanceAnalyticsController],
      providers: [{ provide: FinanceAnalyticsService, useValue: analytics }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(FinanceAnalyticsController);
  });

  afterEach(() => jest.clearAllMocks());

  it('each endpoint delegates with the caller sub', async () => {
    await controller.monthlyRevenue(req);
    await controller.mrr(req);
    await controller.avgInvoice(req);
    await controller.collectionRate(req);
    await controller.paymentMethods(req);
    await controller.paymentAnalytics(req, {});
    expect(analytics.monthlyRevenue).toHaveBeenCalledWith(
      'u-1',
      organizationScope,
    );
    expect(analytics.mrr).toHaveBeenCalledWith('u-1', organizationScope);
    expect(analytics.avgInvoice).toHaveBeenCalledWith('u-1', organizationScope);
    expect(analytics.collectionRate).toHaveBeenCalledWith(
      'u-1',
      organizationScope,
    );
    expect(analytics.paymentMethods).toHaveBeenCalledWith(
      'u-1',
      organizationScope,
    );
    expect(analytics.paymentAnalytics).toHaveBeenCalledWith(
      'u-1',
      {},
      organizationScope,
    );
  });

  it('REGRESSION: forwards the reporting window instead of discarding it', async () => {
    // The portal's Analytics range picker has always sent a window; the
    // endpoint accepted none, so the panel showed all-time numbers under the
    // operator's chosen dates.
    await controller.paymentAnalytics(req, {
      from: '2026-03-01',
      to: '2026-03-31',
    });
    expect(analytics.paymentAnalytics).toHaveBeenCalledWith(
      'u-1',
      { from: '2026-03-01', to: '2026-03-31' },
      organizationScope,
    );
  });

  it.each([
    'monthlyRevenue',
    'mrr',
    'avgInvoice',
    'collectionRate',
    'paymentMethods',
    'paymentAnalytics',
  ] as const)(
    'admits the complete principal and bursar workflow on %s',
    (handler) => {
      const roles = Reflect.getMetadata(
        ROLES_KEY,
        FinanceAnalyticsController.prototype[handler],
      );
      expect(roles).toEqual(
        expect.arrayContaining([UserRole.PRINCIPAL, UserRole.BURSAR]),
      );
    },
  );

  it('falls back to empty sub when JWT has none', async () => {
    await expect(async () =>
      controller.mrr(requestFixture({ user: {} })),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    expect(analytics.mrr).not.toHaveBeenCalled();
  });

  it('publishes explicit response DTOs for every analytics contract', () => {
    const expected = {
      monthlyRevenue: MonthlyRevenueResponseDto,
      mrr: MrrAnalyticsResponseDto,
      avgInvoice: AverageInvoiceAnalyticsResponseDto,
      collectionRate: CollectionRateAnalyticsResponseDto,
      paymentMethods: PaymentMethodAnalyticsResponseDto,
      paymentAnalytics: PaymentAnalyticsResponseDto,
    } as const;
    for (const [handler, dto] of Object.entries(expected)) {
      const responses = Reflect.getMetadata(
        DECORATORS.API_RESPONSE,
        FinanceAnalyticsController.prototype[handler as keyof typeof expected],
      );
      expect(responses['200'].type).toBe(dto);
    }
    const currentMrr = Reflect.getMetadata(
      DECORATORS.API_MODEL_PROPERTIES,
      MrrAnalyticsResponseDto.prototype,
      'current_mrr',
    );
    expect(currentMrr).toMatchObject({
      type: String,
      pattern: '^-?\\d+\\.\\d{2}$',
    });
  });
});
