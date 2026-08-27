import { Test, TestingModule } from '@nestjs/testing';
import { PlatformRevenueBillingService } from './platform-revenue-billing.service';
import { PlatformRevenueFxService } from './platform-revenue-fx.service';
import { BillingCurrencyRatesService } from '../billing/billing-currency-rates.service';
import { PrismaService } from '../prisma/prisma.service';

describe('PlatformRevenueBillingService', () => {
  let service: PlatformRevenueBillingService;
  let prisma: {
    $queryRaw: jest.Mock;
    tenants: { findMany: jest.Mock };
    invoices: { findMany: jest.Mock };
    subscription_invoices: { findMany: jest.Mock };
    subscription_payments: { groupBy: jest.Mock };
    country_presets: { findMany: jest.Mock };
  };
  // The REAL fx service is used (only its rate SOURCE is mocked) so the ranking
  // is verified through the actual conversion code path.
  let rates: { getRate: jest.Mock };

  beforeEach(async () => {
    prisma = {
      $queryRaw: jest.fn(),
      tenants: { findMany: jest.fn().mockResolvedValue([]) },
      invoices: { findMany: jest.fn() },
      subscription_invoices: { findMany: jest.fn().mockResolvedValue([]) },
      subscription_payments: { groupBy: jest.fn().mockResolvedValue([]) },
      country_presets: { findMany: jest.fn() },
    };
    rates = {
      getRate: jest.fn().mockImplementation(({ from, to }) =>
        Promise.resolve({
          rate: from === 'USD' && to === 'KES' ? '1' : null,
        }),
      ),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PlatformRevenueBillingService,
        PlatformRevenueFxService,
        { provide: BillingCurrencyRatesService, useValue: rates },
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();

    service = module.get(PlatformRevenueBillingService);
  });

  afterEach(() => jest.clearAllMocks());

  describe('getTopTenants', () => {
    it('ranks tenants by completed payments', async () => {
      prisma.$queryRaw.mockResolvedValue([
        { tenant_id: 't1', currency: 'KES', revenue: '500.00' },
        { tenant_id: 't2', currency: 'KES', revenue: '200.00' },
      ]);
      prisma.tenants.findMany.mockResolvedValue([
        {
          id: 't1',
          name: 'Acme',
          type: 'primary',
          country_code: 'KE',
          created_at: new Date('2026-01-01T00:00:00Z'),
          tenant_subscription: { plan_catalog: { display_name: 'Pro' } },
        },
        {
          id: 't2',
          name: 'Beta',
          type: 'university',
          country_code: '',
          created_at: new Date('2026-02-01T00:00:00Z'),
          tenant_subscription: null,
        },
      ]);
      prisma.country_presets.findMany.mockResolvedValue([
        { id: 'KE', name: 'Kenya' },
      ]);

      const result = await service.getTopTenants();

      // Page-expected fields (id/name/country/level/monthlyRevenue) + legacy.
      expect(result).toEqual([
        {
          id: 't1',
          name: 'Acme',
          country: 'Kenya',
          level: 'primary',
          monthlyRevenue: '500.00',
          tenant_id: 't1',
          tenant_name: 'Acme',
          revenue: '500.00',
          plan: 'Pro',
          joined_date: '2026-01-01T00:00:00.000Z',
          currency: 'KES',
          byCurrency: [{ currency: 'KES', revenue: '500.00' }],
          unconvertedCurrencies: [],
        },
        {
          id: 't2',
          name: 'Beta',
          country: '',
          level: 'university',
          monthlyRevenue: '200.00',
          tenant_id: 't2',
          tenant_name: 'Beta',
          revenue: '200.00',
          plan: '',
          joined_date: '2026-02-01T00:00:00.000Z',
          currency: 'KES',
          byCurrency: [{ currency: 'KES', revenue: '200.00' }],
          unconvertedCurrencies: [],
        },
      ]);
      const sql = prisma.$queryRaw.mock.calls[0][0] as { strings: string[] };
      expect(sql.strings.join(' ')).toContain(
        'GROUP BY sp.tenant_id, sp.currency',
      );
      expect(sql.strings.join(' ')).toContain("sp.status = 'completed'");
      expect(sql.strings.join(' ')).toContain('FROM subscription_payments sp');
    });

    it('ranks by CONVERTED revenue, not by the raw cross-currency sum', async () => {
      // The bug: ORDER BY SUM(amount) DESC ignored payments.currency, so a school
      // that collected 500,000 NGN (~USD 320) outranked one that collected
      // 100,000 KES (~USD 770) and tied one that collected 500,000 KES.
      prisma.$queryRaw.mockResolvedValue([
        { tenant_id: 'ng', currency: 'NGN', revenue: '500000.00' },
        { tenant_id: 'ke', currency: 'KES', revenue: '100000.00' },
      ]);
      prisma.tenants.findMany.mockResolvedValue([
        {
          id: 'ng',
          name: 'Lagos College',
          type: 'primary',
          country_code: 'NG',
          created_at: new Date('2026-01-01T00:00:00Z'),
          tenant_subscription: null,
        },
        {
          id: 'ke',
          name: 'Nairobi Academy',
          type: 'primary',
          country_code: 'KE',
          created_at: new Date('2026-01-01T00:00:00Z'),
          tenant_subscription: null,
        },
      ]);
      prisma.country_presets.findMany.mockResolvedValue([]);
      // 1 NGN = 0.0836 KES -> 500,000 NGN = 41,800 KES < 100,000 KES.
      rates.getRate.mockImplementation(({ from }: { from: string }) =>
        Promise.resolve({ rate: from === 'NGN' ? '0.0836' : null }),
      );

      const result = await service.getTopTenants();

      expect(result.map((r) => r.id)).toEqual(['ke', 'ng']);
      expect(result[0].monthlyRevenue).toBe('100000.00');
      expect(result[1].monthlyRevenue).toBe('41800.00');
      expect(result[1].byCurrency).toEqual([
        { currency: 'NGN', revenue: '500000.00' },
      ]);
    });

    it('never ranks an unconvertible currency at parity — it is excluded and named', async () => {
      prisma.$queryRaw.mockResolvedValue([
        { tenant_id: 'gh', currency: 'GHS', revenue: '900000.00' },
        { tenant_id: 'ke', currency: 'KES', revenue: '10.00' },
      ]);
      prisma.tenants.findMany.mockResolvedValue([]);
      prisma.country_presets.findMany.mockResolvedValue([]);
      rates.getRate.mockResolvedValue({ rate: null });

      const result = await service.getTopTenants();

      // 900,000 GHS must NOT be ranked as 900,000 KES.
      expect(result.map((r) => r.id)).toEqual(['ke', 'gh']);
      const ghana = result.find((r) => r.id === 'gh');
      expect(ghana?.monthlyRevenue).toBe('0.00');
      expect(ghana?.unconvertedCurrencies).toEqual(['GHS']);
      expect(ghana?.byCurrency).toEqual([
        { currency: 'GHS', revenue: '900000.00' },
      ]);
    });

    it('sums a tenants OWN multi-currency collections into the reporting currency', async () => {
      prisma.$queryRaw.mockResolvedValue([
        { tenant_id: 't1', currency: 'KES', revenue: '1000.00' },
        { tenant_id: 't1', currency: 'UGX', revenue: '2000.00' },
      ]);
      prisma.tenants.findMany.mockResolvedValue([]);
      prisma.country_presets.findMany.mockResolvedValue([]);
      // Only the INVERSE pair exists (KES->UGX), which is how rate tables are
      // usually populated; it must be inverted rather than dropped.
      rates.getRate.mockImplementation(({ from, to }: Record<string, string>) =>
        Promise.resolve({
          rate: from === 'KES' && to === 'UGX' ? '4' : null,
        }),
      );

      const result = await service.getTopTenants();

      // 2000 UGX / 4 = 500 KES, plus 1000 KES.
      expect(result[0].monthlyRevenue).toBe('1500.00');
      expect(result[0].unconvertedCurrencies).toEqual([]);
      expect(result[0].byCurrency).toEqual([
        { currency: 'KES', revenue: '1000.00' },
        { currency: 'UGX', revenue: '2000.00' },
      ]);
    });

    it('caps the ranking at 10 tenants', async () => {
      prisma.$queryRaw.mockResolvedValue(
        Array.from({ length: 14 }, (_, i) => ({
          tenant_id: `t${i}`,
          currency: 'KES',
          revenue: String(i),
        })),
      );
      prisma.tenants.findMany.mockResolvedValue([]);
      prisma.country_presets.findMany.mockResolvedValue([]);

      const result = await service.getTopTenants();

      expect(result).toHaveLength(10);
      expect(result[0].id).toBe('t13');
    });

    it('returns empty when there are no payments', async () => {
      prisma.$queryRaw.mockResolvedValue([]);
      expect(await service.getTopTenants()).toEqual([]);
      expect(prisma.tenants.findMany).not.toHaveBeenCalled();
    });

    it('handles a missing tenant row and null sum', async () => {
      prisma.$queryRaw.mockResolvedValue([
        { tenant_id: 't9', currency: 'KES', revenue: null },
      ]);
      prisma.tenants.findMany.mockResolvedValue([]);
      prisma.country_presets.findMany.mockResolvedValue([]);
      const result = await service.getTopTenants();
      expect(result).toEqual([
        {
          id: 't9',
          name: '',
          country: '',
          level: '',
          monthlyRevenue: '0.00',
          tenant_id: 't9',
          tenant_name: '',
          revenue: '0.00',
          plan: '',
          joined_date: '',
          currency: 'KES',
          byCurrency: [{ currency: 'KES', revenue: '0.00' }],
          unconvertedCurrencies: [],
        },
      ]);
    });
  });

  describe('getOutstanding', () => {
    it('converts subscription receivables into the platform reporting currency', async () => {
      prisma.subscription_invoices.findMany.mockResolvedValue([
        {
          id: 'si-usd',
          tenant_id: 't1',
          total_amount: '100.00',
          currency: 'USD',
          due_date: new Date(),
        },
      ]);
      rates.getRate.mockImplementation(({ from, to }: Record<string, string>) =>
        Promise.resolve({
          rate: from === 'USD' && to === 'KES' ? '130' : null,
        }),
      );

      const [result] = await service.getOutstanding();

      expect(result).toMatchObject({
        amount: '13000.00',
        currency: 'KES',
        byCurrency: [{ currency: 'USD', revenue: '100.00' }],
        unconvertedCurrencies: [],
      });
    });

    it('does not treat an unknown subscription currency as KES at parity', async () => {
      prisma.subscription_invoices.findMany.mockResolvedValue([
        {
          id: 'si-ghs',
          tenant_id: 't1',
          total_amount: '900000.00',
          currency: 'GHS',
          due_date: new Date(),
        },
      ]);
      rates.getRate.mockResolvedValue({ rate: null });

      const [result] = await service.getOutstanding();

      expect(result).toMatchObject({
        amount: '0.00',
        currency: 'KES',
        byCurrency: [{ currency: 'GHS', revenue: '900000.00' }],
        unconvertedCurrencies: ['GHS'],
      });
    });

    it('never reports parent fee invoices as BrightPath receivables', async () => {
      prisma.invoices.findMany.mockResolvedValue([
        {
          tenant_id: 'school-1',
          total_amount: 1_000_000,
          amount_paid: 0,
          due_date: new Date(),
          tenants: { name: 'School fees' },
        },
      ]);
      prisma.subscription_invoices.findMany.mockResolvedValue([]);

      await expect(service.getOutstanding()).resolves.toEqual([]);
      expect(prisma.invoices.findMany).not.toHaveBeenCalled();
    });

    it('rolls up unpaid invoices per tenant with days overdue', async () => {
      const due = new Date(Date.now() - 1000 * 60 * 60 * 24 * 3);
      const olderDue = new Date(Date.now() - 1000 * 60 * 60 * 24 * 10);
      prisma.subscription_invoices.findMany.mockResolvedValue([
        {
          id: 'si-1',
          tenant_id: 't1',
          total_amount: '100.00',
          currency: 'USD',
          due_date: due,
        },
        {
          id: 'si-2',
          tenant_id: 't1',
          total_amount: '50.00',
          currency: 'USD',
          due_date: olderDue,
        },
      ]);
      prisma.tenants.findMany.mockResolvedValue([{ id: 't1', name: 'Acme' }]);

      const result = await service.getOutstanding();

      expect(result).toHaveLength(1);
      expect(result[0]).toMatchObject({
        tenant_id: 't1',
        tenant_name: 'Acme',
        amount: '150.00',
        invoice_count: 2,
      });
      expect(result[0].days_overdue).toBeGreaterThanOrEqual(10);
    });

    it('computes outstanding from total_amount minus amount_paid', async () => {
      prisma.subscription_invoices.findMany.mockResolvedValue([
        {
          id: 'si-1',
          tenant_id: 't1',
          total_amount: '200.00',
          currency: 'USD',
          due_date: new Date(),
        },
      ]);
      prisma.subscription_payments.groupBy.mockResolvedValue([
        { invoice_id: 'si-1', currency: 'USD', _sum: { amount: '120.00' } },
      ]);
      const result = await service.getOutstanding();
      // 200 - 120 = 80, NOT the full 200.
      expect(result[0].amount).toBe('80.00');
      expect(result[0].tenant_name).toBe('');
    });

    it('reduces subscription receivables by completed subscription payments', async () => {
      prisma.subscription_invoices.findMany.mockResolvedValue([
        {
          id: 'si-1',
          tenant_id: 't1',
          total_amount: '500.00',
          currency: 'USD',
          due_date: new Date(),
        },
      ]);
      prisma.subscription_payments.groupBy.mockResolvedValue([
        { invoice_id: 'si-1', currency: 'USD', _sum: { amount: '300.00' } },
      ]);
      const result = await service.getOutstanding();
      expect(result).toHaveLength(1);
      expect(result[0].amount).toBe('200.00');
    });

    it('skips fully-paid invoices and clamps overdue to 0 for future dates', async () => {
      const future = new Date(Date.now() + 1000 * 60 * 60 * 24 * 5);
      prisma.subscription_invoices.findMany.mockResolvedValue([
        {
          id: 'si-paid',
          tenant_id: 't1',
          total_amount: '100.00',
          currency: 'USD',
          due_date: future,
        },
        {
          id: 'si-future',
          tenant_id: 't2',
          total_amount: '40.00',
          currency: 'USD',
          due_date: future,
        },
      ]);
      prisma.subscription_payments.groupBy.mockResolvedValue([
        { invoice_id: 'si-paid', currency: 'USD', _sum: { amount: '100.00' } },
      ]);
      const result = await service.getOutstanding();
      expect(result).toHaveLength(1);
      expect(result[0].tenant_id).toBe('t2');
      expect(result[0].days_overdue).toBe(0);
    });

    it('clamps overpaid invoices (amount_paid > total) to zero outstanding', async () => {
      prisma.subscription_invoices.findMany.mockResolvedValue([
        {
          id: 'si-1',
          tenant_id: 't1',
          total_amount: '100.00',
          currency: 'USD',
          due_date: new Date(),
        },
      ]);
      prisma.subscription_payments.groupBy.mockResolvedValue([
        { invoice_id: 'si-1', currency: 'USD', _sum: { amount: '150.00' } },
      ]);
      expect(await service.getOutstanding()).toEqual([]);
    });

    it('returns empty when no unpaid invoices', async () => {
      prisma.subscription_invoices.findMany.mockResolvedValue([]);
      expect(await service.getOutstanding()).toEqual([]);
    });
  });
});
