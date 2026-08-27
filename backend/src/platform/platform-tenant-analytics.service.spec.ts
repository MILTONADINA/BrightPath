import { Test, TestingModule } from '@nestjs/testing';
import { Prisma } from '@prisma/client';
import { PlatformTenantAnalyticsService } from './platform-tenant-analytics.service';
import { PlatformRevenueFxService } from './platform-revenue-fx.service';
import { BillingCurrencyRatesService } from '../billing/billing-currency-rates.service';
import { PrismaService } from '../prisma/prisma.service';

describe('PlatformTenantAnalyticsService', () => {
  let service: PlatformTenantAnalyticsService;
  let prisma: {
    $queryRaw: jest.Mock;
    tenants: { findMany: jest.Mock; groupBy: jest.Mock };
    students: { groupBy: jest.Mock };
    staff: { groupBy: jest.Mock };
    plan_catalog: { findMany: jest.Mock };
  };
  // The REAL fx service is used (only its rate SOURCE is mocked) so these tests
  // exercise the actual currency grouping/conversion, not a stub of it.
  let rates: { getRate: jest.Mock };

  beforeEach(async () => {
    prisma = {
      $queryRaw: jest.fn(),
      tenants: { findMany: jest.fn(), groupBy: jest.fn() },
      students: { groupBy: jest.fn() },
      staff: { groupBy: jest.fn() },
      plan_catalog: { findMany: jest.fn() },
    };
    rates = { getRate: jest.fn().mockResolvedValue({ rate: null }) };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PlatformTenantAnalyticsService,
        PlatformRevenueFxService,
        { provide: BillingCurrencyRatesService, useValue: rates },
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();

    service = module.get(PlatformTenantAnalyticsService);
  });

  describe('getTenantAnalyticsComparison', () => {
    it('joins per-tenant aggregates and computes the engagement proxy', async () => {
      prisma.tenants.findMany.mockResolvedValue([
        { id: 't1', name: 'Alpha', type: 'k12' },
        { id: 't2', name: 'Beta', type: 'university' },
      ]);
      // t1: 10 students, 8 active -> 80% engagement
      prisma.students.groupBy
        .mockResolvedValueOnce([
          { tenant_id: 't1', _count: { _all: 10 } },
          { tenant_id: 't2', _count: { _all: 0 } },
        ])
        .mockResolvedValueOnce([{ tenant_id: 't1', _count: { _all: 8 } }]);
      prisma.staff.groupBy.mockResolvedValue([
        { tenant_id: 't1', _count: { _all: 3 } },
      ]);
      prisma.$queryRaw.mockResolvedValue([
        { tenant_id: 't1', currency: 'KES', revenue: '1500.50' },
        // A tenant whose completed-payment sum is null coerces to 0, never NaN.
        { tenant_id: 't2', currency: 'KES', revenue: null },
      ]);

      const result = await service.getTenantAnalyticsComparison();

      expect(result).toEqual([
        {
          id: 't1',
          name: 'Alpha',
          level: 'k12',
          students: 10,
          staff: 3,
          revenue: '1500.50',
          // A NULL payments.currency is the column DEFAULT, which is KES
          // (schema.prisma model payments), so it needs no rate and converts 1:1.
          revenueCurrency: 'KES',
          revenueByCurrency: [{ currency: 'KES', revenue: '1500.50' }],
          revenueUnconvertedCurrencies: [],
          engagement: 80,
        },
        {
          id: 't2',
          name: 'Beta',
          level: 'university',
          students: 0,
          staff: 0,
          revenue: '0.00',
          revenueCurrency: 'KES',
          revenueByCurrency: [{ currency: 'KES', revenue: '0.00' }],
          revenueUnconvertedCurrencies: [],
          engagement: 0, // no students -> honest zero, never divide-by-zero
        },
      ]);
    });

    it('INV-TRUTH-004 exhausts tenant pages before joining complete aggregates', async () => {
      const firstPage = Array.from({ length: 100 }, (_, index) => ({
        id: `tenant-${String(index).padStart(3, '0')}`,
        name: `Tenant ${String(index).padStart(3, '0')}`,
        type: 'k12',
      }));
      prisma.tenants.findMany
        .mockResolvedValueOnce(firstPage)
        .mockResolvedValueOnce([
          { id: 'tenant-100', name: 'Tenant 100', type: 'university' },
        ]);
      prisma.students.groupBy.mockResolvedValue([]);
      prisma.staff.groupBy.mockResolvedValue([]);
      prisma.$queryRaw.mockResolvedValue([]);

      const result = await service.getTenantAnalyticsComparison();

      expect(result).toHaveLength(101);
      expect(result[100]).toMatchObject({
        id: 'tenant-100',
        level: 'university',
      });
      expect(prisma.tenants.findMany).toHaveBeenCalledTimes(2);
      expect(prisma.tenants.findMany.mock.calls[1][0]).toEqual(
        expect.objectContaining({
          cursor: { id: 'tenant-099' },
          skip: 1,
        }),
      );
    });

    it('converts each tenant to ONE currency so the comparison is comparable', async () => {
      // The bug: a Nigerian school collecting 500,000 NGN (~USD 320) was listed
      // as EQUAL to a Kenyan school collecting 500,000 KES (~USD 3,850), and the
      // page's "above average revenue" highlight compared the two directly.
      prisma.tenants.findMany.mockResolvedValue([
        { id: 'ke', name: 'Nairobi Academy', type: 'k12' },
        { id: 'ng', name: 'Lagos College', type: 'k12' },
      ]);
      prisma.students.groupBy.mockResolvedValue([]);
      prisma.staff.groupBy.mockResolvedValue([]);
      prisma.$queryRaw.mockResolvedValue([
        { tenant_id: 'ke', currency: 'KES', revenue: '500000.00' },
        { tenant_id: 'ng', currency: 'NGN', revenue: '500000.00' },
      ]);
      // 1 NGN = 0.0836 KES
      rates.getRate.mockImplementation(({ from }: { from: string }) =>
        Promise.resolve({ rate: from === 'NGN' ? '0.0836' : null }),
      );

      const result = await service.getTenantAnalyticsComparison();

      expect(result[0]).toMatchObject({
        id: 'ke',
        revenue: '500000.00',
        revenueCurrency: 'KES',
      });
      expect(result[1]).toMatchObject({
        id: 'ng',
        revenue: '41800.00', // 500,000 NGN in KES — NOT 500,000
        revenueCurrency: 'KES',
        revenueByCurrency: [{ currency: 'NGN', revenue: '500000.00' }],
        revenueUnconvertedCurrencies: [],
      });
      expect(new Prisma.Decimal(result[1].revenue).lt(result[0].revenue)).toBe(
        true,
      );
    });

    it('excludes an unconvertible currency from the total and names it', async () => {
      prisma.tenants.findMany.mockResolvedValue([
        { id: 'gh', name: 'Accra High', type: 'k12' },
      ]);
      prisma.students.groupBy.mockResolvedValue([]);
      prisma.staff.groupBy.mockResolvedValue([]);
      prisma.$queryRaw.mockResolvedValue([
        { tenant_id: 'gh', currency: 'KES', revenue: '1000.00' },
        { tenant_id: 'gh', currency: 'GHS', revenue: '2000.00' },
      ]);
      // No rate row in either direction for GHS.
      rates.getRate.mockResolvedValue({ rate: null });

      const result = await service.getTenantAnalyticsComparison();

      // 1 GHS is NEVER treated as 1 KES: the GHS money is reported separately.
      expect(result[0]).toMatchObject({
        revenue: '1000.00',
        revenueCurrency: 'KES',
        revenueUnconvertedCurrencies: ['GHS'],
      });
      expect(result[0].revenueByCurrency).toEqual([
        { currency: 'GHS', revenue: '2000.00' },
        { currency: 'KES', revenue: '1000.00' },
      ]);
    });

    it('reads completed subscription receipts for tenant revenue', async () => {
      prisma.tenants.findMany.mockResolvedValue([]);
      prisma.students.groupBy.mockResolvedValue([]);
      prisma.staff.groupBy.mockResolvedValue([]);
      prisma.$queryRaw.mockResolvedValue([]);

      await service.getTenantAnalyticsComparison();

      const sql = (
        prisma.$queryRaw.mock.calls[0][0] as { strings: string[] }
      ).strings.join('?');
      expect(sql).toContain('GROUP BY sp.tenant_id, sp.currency');
      expect(sql).toContain("sp.status = 'completed'");
      expect(sql).toContain('FROM subscription_payments sp');
    });

    it('only sums completed payments and never fabricates figures', async () => {
      prisma.tenants.findMany.mockResolvedValue([
        { id: 't1', name: 'Alpha', type: 'k12' },
      ]);
      prisma.students.groupBy.mockResolvedValue([]);
      prisma.staff.groupBy.mockResolvedValue([]);
      prisma.$queryRaw.mockResolvedValue([]);

      const result = await service.getTenantAnalyticsComparison();

      expect(result).toEqual([
        {
          id: 't1',
          name: 'Alpha',
          level: 'k12',
          students: 0,
          staff: 0,
          revenue: '0.00',
          // A tenant with no payments has no currency of its own; the reporting
          // currency is still declared so the portal never guesses.
          revenueCurrency: 'KES',
          revenueByCurrency: [],
          revenueUnconvertedCurrencies: [],
          engagement: 0,
        },
      ]);
      const sql = (
        prisma.$queryRaw.mock.calls[0][0] as { strings: string[] }
      ).strings.join('?');
      expect(sql).toContain("sp.status = 'completed'");
      expect(sql).toContain('FROM subscription_payments sp');
    });
  });

  describe('getTenantCountsByLevel', () => {
    it('keys tenant counts by institution level and drops null types', async () => {
      prisma.tenants.groupBy.mockResolvedValue([
        { type: 'k12', _count: { _all: 4 } },
        { type: 'university', _count: { _all: 2 } },
        { type: null, _count: { _all: 1 } },
      ]);

      const result = await service.getTenantCountsByLevel();

      expect(result).toEqual({ k12: 4, university: 2 });
    });
  });

  describe('getSubscriptionPlanCatalog', () => {
    it('maps active plan_catalog rows to the assignable-plan shape (price in units)', async () => {
      prisma.plan_catalog.findMany.mockResolvedValue([
        {
          id: 'pc1',
          name: 'basic',
          display_name: 'Basic',
          monthly_price_cents: 1500,
          is_active: true,
        },
        {
          id: 'pc2',
          name: 'pro',
          display_name: '',
          monthly_price_cents: null,
          is_active: null,
        },
      ]);

      const result = await service.getSubscriptionPlanCatalog();

      expect(prisma.plan_catalog.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: { is_active: true } }),
      );
      expect(result).toEqual([
        {
          id: 'pc1',
          name: 'Basic',
          price: '15.00',
          billing_period: 'monthly',
          is_active: true,
        },
        // display_name '' falls back to name; null price → 0; null is_active → true
        {
          id: 'pc2',
          name: 'pro',
          price: '0.00',
          billing_period: 'monthly',
          is_active: true,
        },
      ]);
    });
  });
});
