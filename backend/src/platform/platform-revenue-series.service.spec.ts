import { Test, TestingModule } from '@nestjs/testing';
import { PlatformRevenueSeriesService } from './platform-revenue-series.service';
import { PrismaService } from '../prisma/prisma.service';

describe('PlatformRevenueSeriesService', () => {
  let service: PlatformRevenueSeriesService;
  let prisma: {
    tenants: { findMany: jest.Mock };
    tenant_subscription: { findMany: jest.Mock };
    payments: { findMany: jest.Mock; groupBy: jest.Mock };
    country_presets: { findMany: jest.Mock };
  };

  beforeEach(async () => {
    prisma = {
      tenants: { findMany: jest.fn() },
      tenant_subscription: { findMany: jest.fn() },
      payments: { findMany: jest.fn(), groupBy: jest.fn() },
      country_presets: { findMany: jest.fn() },
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PlatformRevenueSeriesService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();

    service = module.get(PlatformRevenueSeriesService);
  });

  afterEach(() => jest.clearAllMocks());

  describe('getMonthlyRevenue', () => {
    it('buckets completed payments and derives new/churned deltas', async () => {
      const now = new Date();
      const thisMonth = new Date(now.getFullYear(), now.getMonth(), 15);
      prisma.payments.findMany.mockResolvedValue([
        { amount: 100, payment_date: thisMonth },
        { amount: 50, payment_date: thisMonth },
      ]);

      const result = await service.getMonthlyRevenue();

      expect(result).toHaveLength(12);
      const last = result[result.length - 1];
      expect(last.revenue).toBe(150);
      expect(last.new_revenue).toBe(150);
      expect(last.churned_revenue).toBe(0);
      expect(prisma.payments.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            status: 'completed',
            deleted_at: null,
          }),
        }),
      );
    });

    it('marks churn when a later month drops below the previous', async () => {
      const now = new Date();
      const prevMonth = new Date(now.getFullYear(), now.getMonth() - 1, 10);
      prisma.payments.findMany.mockResolvedValue([
        { amount: 200, payment_date: prevMonth },
      ]);

      const result = await service.getMonthlyRevenue();
      const last = result[result.length - 1];
      expect(last.revenue).toBe(0);
      expect(last.churned_revenue).toBe(200);
      expect(last.new_revenue).toBe(0);
    });

    it('ignores payments outside the tracked window', async () => {
      prisma.payments.findMany.mockResolvedValue([
        { amount: 999, payment_date: new Date('2000-01-01T00:00:00Z') },
      ]);
      const result = await service.getMonthlyRevenue();
      expect(result.every((r) => r.revenue === 0)).toBe(true);
    });

    it('returns 12 zeroed buckets when there are no payments', async () => {
      prisma.payments.findMany.mockResolvedValue([]);
      const result = await service.getMonthlyRevenue();
      expect(result).toHaveLength(12);
      expect(result.every((r) => r.revenue === 0)).toBe(true);
    });
  });

  describe('getRevenueByPlan', () => {
    it('groups active subscriptions by plan with percentages', async () => {
      prisma.tenant_subscription.findMany.mockResolvedValue([
        {
          plan_id: 'p1',
          plan_catalog: {
            id: 'p1',
            name: 'pro',
            display_name: 'Pro',
            monthly_price_cents: 5000,
          },
        },
        {
          plan_id: 'p1',
          plan_catalog: {
            id: 'p1',
            name: 'pro',
            display_name: 'Pro',
            monthly_price_cents: 5000,
          },
        },
        {
          plan_id: 'p2',
          plan_catalog: {
            id: 'p2',
            name: 'basic',
            display_name: 'Basic',
            monthly_price_cents: 1000,
          },
        },
      ]);

      const result = await service.getRevenueByPlan();

      const pro = result.find((r) => r.plan_id === 'p1');
      // Page-expected fields (name/tier/count) + legacy aggregate fields.
      expect(pro).toMatchObject({
        name: 'Pro',
        tier: 'pro',
        count: 2,
        revenue: 100,
        plan_name: 'Pro',
        subscriber_count: 2,
      });
      const totalPct = result.reduce((s, r) => s + r.percentage, 0);
      expect(Math.round(totalPct)).toBe(100);
    });

    it('falls back to Unknown plan + 0% when catalog is missing', async () => {
      prisma.tenant_subscription.findMany.mockResolvedValue([
        { plan_id: null, plan_catalog: null },
      ]);

      const result = await service.getRevenueByPlan();
      expect(result).toEqual([
        {
          plan_id: 'unknown',
          plan_name: 'Unknown',
          name: 'Unknown',
          tier: 'unknown',
          count: 1,
          revenue: 0,
          subscriber_count: 1,
          percentage: 0,
        },
      ]);
    });

    it('returns an empty array when no active subscriptions', async () => {
      prisma.tenant_subscription.findMany.mockResolvedValue([]);
      expect(await service.getRevenueByPlan()).toEqual([]);
    });
  });

  describe('getRevenueByCountry', () => {
    it('groups completed revenue by country and maps preset names', async () => {
      prisma.payments.groupBy.mockResolvedValue([
        { tenant_id: 't1', _sum: { amount: 300 } },
        { tenant_id: 't2', _sum: { amount: 100 } },
      ]);
      prisma.tenants.findMany.mockResolvedValue([
        { id: 't1', country_code: 'KE' },
        { id: 't2', country_code: 'KE' },
        { id: 't3', country_code: '' },
      ]);
      prisma.country_presets.findMany.mockResolvedValue([
        { id: 'KE', name: 'Kenya' },
      ]);

      const result = await service.getRevenueByCountry();

      const kenya = result.find((r) => r.country_code === 'KE');
      // Page-expected `count` mirrors legacy `tenant_count`.
      expect(kenya).toMatchObject({
        country: 'Kenya',
        revenue: 400,
        count: 2,
        tenant_count: 2,
      });
      const fallback = result.find((r) => r.country_code === 'XX');
      expect(fallback).toMatchObject({
        country: 'XX',
        revenue: 0,
        count: 1,
        tenant_count: 1,
      });
      expect(prisma.payments.groupBy).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { status: 'completed', deleted_at: null },
        }),
      );
    });

    it('returns empty when there are no tenants', async () => {
      prisma.payments.groupBy.mockResolvedValue([]);
      prisma.tenants.findMany.mockResolvedValue([]);
      prisma.country_presets.findMany.mockResolvedValue([]);
      expect(await service.getRevenueByCountry()).toEqual([]);
    });

    it('handles a null payment sum', async () => {
      prisma.payments.groupBy.mockResolvedValue([
        { tenant_id: 't1', _sum: { amount: null } },
      ]);
      prisma.tenants.findMany.mockResolvedValue([
        { id: 't1', country_code: 'KE' },
      ]);
      prisma.country_presets.findMany.mockResolvedValue([]);
      const result = await service.getRevenueByCountry();
      expect(result[0].revenue).toBe(0);
      expect(result[0].percentage).toBe(0);
    });
  });
});
