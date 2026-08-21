import { Test, TestingModule } from '@nestjs/testing';
import { Request } from 'express';
import { FinanceAnalyticsController } from './finance-analytics.controller';
import { FinanceAnalyticsService } from './finance-analytics.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';

const req = { user: { sub: 'u-1' } } as unknown as Request;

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
    expect(analytics.monthlyRevenue).toHaveBeenCalledWith('u-1');
    expect(analytics.mrr).toHaveBeenCalledWith('u-1');
    expect(analytics.avgInvoice).toHaveBeenCalledWith('u-1');
    expect(analytics.collectionRate).toHaveBeenCalledWith('u-1');
    expect(analytics.paymentMethods).toHaveBeenCalledWith('u-1');
    expect(analytics.paymentAnalytics).toHaveBeenCalledWith('u-1', {});
  });

  it('REGRESSION: forwards the reporting window instead of discarding it', async () => {
    // The portal's Analytics range picker has always sent a window; the
    // endpoint accepted none, so the panel showed all-time numbers under the
    // operator's chosen dates.
    await controller.paymentAnalytics(req, {
      from: '2026-03-01',
      to: '2026-03-31',
    });
    expect(analytics.paymentAnalytics).toHaveBeenCalledWith('u-1', {
      from: '2026-03-01',
      to: '2026-03-31',
    });
  });

  it('falls back to empty sub when JWT has none', async () => {
    await controller.mrr({ user: {} } as unknown as Request);
    expect(analytics.mrr).toHaveBeenCalledWith('');
  });
});
