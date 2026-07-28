import { Test, TestingModule } from '@nestjs/testing';
import { PlatformRevenueSeriesService } from './platform-revenue-series.service';
import { PlatformRevenueFxService } from './platform-revenue-fx.service';
import { BillingCurrencyRatesService } from '../billing/billing-currency-rates.service';
import { PrismaService } from '../prisma/prisma.service';

describe('PlatformRevenueSeriesService', () => {
  let service: PlatformRevenueSeriesService;
  let prisma: {
    $queryRaw: jest.Mock;
    tenants: { findMany: jest.Mock };
    tenant_subscription: { findMany: jest.Mock };
    payments: { findMany: jest.Mock };
    country_presets: { findMany: jest.Mock };
  };
  // The REAL fx service is used (only its rate SOURCE is mocked) so these tests
  // exercise the actual currency grouping/conversion, not a stub of it.
  let rates: { getRate: jest.Mock };

  beforeEach(async () => {
    prisma = {
      $queryRaw: jest.fn(),
      tenants: { findMany: jest.fn() },
      tenant_subscription: { findMany: jest.fn() },
      payments: { findMany: jest.fn() },
      country_presets: { findMany: jest.fn() },
    };
    rates = { getRate: jest.fn().mockResolvedValue({ rate: null }) };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PlatformRevenueSeriesService,
        PlatformRevenueFxService,
        { provide: BillingCurrencyRatesService, useValue: rates },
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
      prisma.$queryRaw.mockResolvedValue([
        { amount: 100, payment_date: thisMonth },
        { amount: 50, payment_date: thisMonth },
      ]);

      const result = await service.getMonthlyRevenue();

      expect(result).toHaveLength(12);
      const last = result[result.length - 1];
      expect(last.revenue).toBe(150);
      expect(last.new_revenue).toBe(150);
      expect(last.churned_revenue).toBe(0);
      const sql = prisma.$queryRaw.mock.calls[0][0].strings.join('?');
      expect(sql).toContain("p.status = 'completed'");
      expect(sql).toContain('p.deleted_at IS NULL');
    });

    it('marks churn when a later month drops below the previous', async () => {
      const now = new Date();
      const prevMonth = new Date(now.getFullYear(), now.getMonth() - 1, 10);
      prisma.$queryRaw.mockResolvedValue([
        { amount: 200, payment_date: prevMonth },
      ]);

      const result = await service.getMonthlyRevenue();
      const last = result[result.length - 1];
      expect(last.revenue).toBe(0);
      expect(last.churned_revenue).toBe(200);
      expect(last.new_revenue).toBe(0);
    });

    it('ignores payments outside the tracked window', async () => {
      prisma.$queryRaw.mockResolvedValue([
        { amount: 999, payment_date: new Date('2000-01-01T00:00:00Z') },
      ]);
      const result = await service.getMonthlyRevenue();
      expect(result.every((r) => r.revenue === 0)).toBe(true);
    });

    it('returns 12 zeroed buckets when there are no payments', async () => {
      prisma.$queryRaw.mockResolvedValue([]);
      const result = await service.getMonthlyRevenue();
      expect(result).toHaveLength(12);
      expect(result.every((r) => r.revenue === 0)).toBe(true);
      expect(result.every((r) => r.currency === 'KES')).toBe(true);
    });

    it('converts a month that mixes currencies instead of summing them raw', async () => {
      const now = new Date();
      const thisMonth = new Date(now.getFullYear(), now.getMonth(), 15);
      prisma.$queryRaw.mockResolvedValue([
        { amount: 500000, currency: 'KES', payment_date: thisMonth },
        { amount: 500000, currency: 'NGN', payment_date: thisMonth },
      ]);
      rates.getRate.mockImplementation(({ from }: { from: string }) =>
        Promise.resolve({ rate: from === 'NGN' ? 0.0836 : null }),
      );

      const result = await service.getMonthlyRevenue();
      const last = result[result.length - 1];

      // 500,000 KES + 41,800 KES, NOT 1,000,000 of no currency.
      expect(last.revenue).toBe(541800);
      expect(last.currency).toBe('KES');
      expect(last.mixedCurrency).toBe(true);
      expect(last.byCurrency).toEqual([
        { currency: 'KES', revenue: 500000 },
        { currency: 'NGN', revenue: 500000 },
      ]);
      // currency must be selected — the bug was that it was not.
      const sql = prisma.$queryRaw.mock.calls[0][0].strings.join('?');
      expect(sql).toContain('p.payment_date');
      expect(sql).toContain('p.currency');
    });

    it('reports a month whose currency has no rate instead of assuming parity', async () => {
      const now = new Date();
      const thisMonth = new Date(now.getFullYear(), now.getMonth(), 2);
      prisma.$queryRaw.mockResolvedValue([
        { amount: 900000, currency: 'GHS', payment_date: thisMonth },
      ]);
      rates.getRate.mockResolvedValue({ rate: null });

      const last = (await service.getMonthlyRevenue()).at(-1)!;

      expect(last.revenue).toBe(0);
      expect(last.unconvertedCurrencies).toEqual(['GHS']);
      expect(last.byCurrency).toEqual([{ currency: 'GHS', revenue: 900000 }]);
    });

    it('nets partial refunds before bucketing monthly revenue', async () => {
      const now = new Date();
      const thisMonth = new Date(now.getFullYear(), now.getMonth(), 15);
      prisma.$queryRaw.mockResolvedValue([
        { amount: '40.00', currency: 'KES', payment_date: thisMonth },
      ]);
      // Retain the old-path fixture so restoring the pre-fix service proves
      // that the same completed payment was previously reported at gross value.
      prisma.payments.findMany.mockResolvedValue([
        { amount: '100.00', currency: 'KES', payment_date: thisMonth },
      ]);

      const last = (await service.getMonthlyRevenue()).at(-1)!;

      expect(last.revenue).toBe(40);
      const sql = prisma.$queryRaw.mock.calls[0][0].strings.join('?');
      expect(sql).toContain("metadata->'refunded_amount'");
      expect(sql).toContain("metadata->'manual_refunded_amount'");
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
      prisma.$queryRaw.mockResolvedValue([
        { tenant_id: 't1', currency: 'KES', revenue: 300 },
        { tenant_id: 't2', currency: 'KES', revenue: 100 },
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
      const sql = (
        prisma.$queryRaw.mock.calls[0][0] as { strings: string[] }
      ).strings.join('?');
      expect(sql).toContain("p.status = 'completed'");
      expect(sql).toContain('p.deleted_at IS NULL');
    });

    it('returns empty when there are no tenants', async () => {
      prisma.$queryRaw.mockResolvedValue([]);
      prisma.tenants.findMany.mockResolvedValue([]);
      prisma.country_presets.findMany.mockResolvedValue([]);
      expect(await service.getRevenueByCountry()).toEqual([]);
    });

    it('handles a null payment sum', async () => {
      prisma.$queryRaw.mockResolvedValue([
        { tenant_id: 't1', currency: 'KES', revenue: null },
      ]);
      prisma.tenants.findMany.mockResolvedValue([
        { id: 't1', country_code: 'KE' },
      ]);
      prisma.country_presets.findMany.mockResolvedValue([]);
      const result = await service.getRevenueByCountry();
      expect(result[0].revenue).toBe(0);
      expect(result[0].percentage).toBe(0);
    });

    it('compares countries in one currency so `percentage` is real arithmetic', async () => {
      // Kenya collected 500,000 KES (~USD 3,850); Nigeria collected 500,000 NGN
      // (~USD 320). The raw sum made them a 50/50 split of platform revenue.
      prisma.$queryRaw.mockResolvedValue([
        { tenant_id: 'tke', currency: 'KES', revenue: 500000 },
        { tenant_id: 'tng', currency: 'NGN', revenue: 500000 },
      ]);
      prisma.tenants.findMany.mockResolvedValue([
        { id: 'tke', country_code: 'KE' },
        { id: 'tng', country_code: 'NG' },
      ]);
      prisma.country_presets.findMany.mockResolvedValue([
        { id: 'KE', name: 'Kenya' },
        { id: 'NG', name: 'Nigeria' },
      ]);
      rates.getRate.mockImplementation(({ from }: { from: string }) =>
        Promise.resolve({ rate: from === 'NGN' ? 0.0836 : null }),
      );

      const result = await service.getRevenueByCountry();
      const kenya = result.find((r) => r.country_code === 'KE');
      const nigeria = result.find((r) => r.country_code === 'NG');

      expect(kenya).toMatchObject({ revenue: 500000, currency: 'KES' });
      expect(nigeria).toMatchObject({
        revenue: 41800,
        currency: 'KES',
        byCurrency: [{ currency: 'NGN', revenue: 500000 }],
        unconvertedCurrencies: [],
      });
      // 41,800 / 541,800 = 7.72%, not 50%.
      expect(nigeria?.percentage).toBe(7.72);
      expect(kenya?.percentage).toBe(92.28);
    });

    it('flags a country whose currency has no rate', async () => {
      prisma.$queryRaw.mockResolvedValue([
        { tenant_id: 'tgh', currency: 'GHS', revenue: 900000 },
      ]);
      prisma.tenants.findMany.mockResolvedValue([
        { id: 'tgh', country_code: 'GH' },
      ]);
      prisma.country_presets.findMany.mockResolvedValue([]);
      rates.getRate.mockResolvedValue({ rate: null });

      const result = await service.getRevenueByCountry();

      expect(result[0]).toMatchObject({
        country_code: 'GH',
        revenue: 0,
        currency: 'KES',
        unconvertedCurrencies: ['GHS'],
      });
      expect(result[0].byCurrency).toEqual([
        { currency: 'GHS', revenue: 900000 },
      ]);
    });
  });
});
