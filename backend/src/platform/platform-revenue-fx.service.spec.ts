import { Test, TestingModule } from '@nestjs/testing';
import { PlatformRevenueFxService } from './platform-revenue-fx.service';
import { BillingCurrencyRatesService } from '../billing/billing-currency-rates.service';
import { PrismaService } from '../prisma/prisma.service';

describe('PlatformRevenueFxService', () => {
  let service: PlatformRevenueFxService;
  let prisma: {
    $queryRaw: jest.Mock;
    // Kept in the regression fixture so swapping the service back to HEAD
    // exercises the old raw-amount groupBy path and proves the test goes RED.
    payments: { groupBy: jest.Mock };
  };
  let rates: { getRate: jest.Mock };

  beforeEach(async () => {
    prisma = {
      $queryRaw: jest.fn(),
      payments: { groupBy: jest.fn() },
    };
    rates = { getRate: jest.fn().mockResolvedValue({ rate: null }) };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PlatformRevenueFxService,
        { provide: PrismaService, useValue: prisma },
        { provide: BillingCurrencyRatesService, useValue: rates },
      ],
    }).compile();

    service = module.get(PlatformRevenueFxService);
  });

  afterEach(() => jest.clearAllMocks());

  describe('rateTable', () => {
    it('resolves the reporting currency itself without hitting the rates table', async () => {
      const fx = await service.rateTable(['KES', null, 'kes']);

      expect(fx.currency).toBe('KES');
      expect(fx.rate('KES')?.toString()).toBe('1');
      // A NULL currency column is the KES default, so it also needs no rate.
      expect(fx.rate(null)?.toString()).toBe('1');
      expect(rates.getRate).not.toHaveBeenCalled();
    });

    it('uses the direct pair and bounds it to rates in effect today', async () => {
      rates.getRate.mockResolvedValue({ rate: '0.0836' });

      const fx = await service.rateTable(['NGN']);

      expect(fx.rate('NGN')?.toString()).toBe('0.0836');
      expect(rates.getRate).toHaveBeenCalledWith({
        from: 'NGN',
        to: 'KES',
        // effective_date is @db.Date — a future-dated rate must not apply yet.
        date: new Date().toISOString().slice(0, 10),
      });
    });

    it('inverts the stored reverse pair when only that direction exists', async () => {
      rates.getRate.mockImplementation(({ from }: { from: string }) =>
        Promise.resolve({ rate: from === 'KES' ? '4' : null }),
      );

      const fx = await service.rateTable(['UGX']);

      // Stored KES->UGX = 4, so UGX->KES = 0.25.
      expect(fx.rate('UGX')?.toString()).toBe('0.25');
    });

    it('returns null (never 1) when no pair exists in either direction', async () => {
      const fx = await service.rateTable(['GHS']);

      expect(fx.rate('GHS')).toBeNull();
      // An unseen code is also unconverted rather than silently at parity.
      expect(fx.rate('ZAR')).toBeNull();
    });

    it('ignores a zero or negative stored rate instead of dividing by it', async () => {
      rates.getRate.mockResolvedValue({ rate: '0' });

      const fx = await service.rateTable(['TZS']);

      expect(fx.rate('TZS')).toBeNull();
    });

    it('looks a currency up once however many rows carry it', async () => {
      rates.getRate.mockResolvedValue({ rate: '0.5' });

      await service.rateTable(['NGN', 'NGN', 'ngn', 'NGN']);

      expect(rates.getRate).toHaveBeenCalledTimes(1);
    });
  });

  describe('paymentRevenue', () => {
    it('reads BrightPath subscription receipts, never school-fee collections', async () => {
      prisma.$queryRaw.mockResolvedValue([
        { currency: 'USD', revenue: '25.00' },
      ]);

      await service.paymentRevenue({ status: 'completed', deleted_at: null });

      const sql = (
        prisma.$queryRaw.mock.calls[0][0] as { strings: string[] }
      ).strings.join(' ');
      expect(sql).toContain('FROM subscription_payments sp');
      expect(sql).not.toMatch(/FROM\s+payments\s+p\b/);
    });

    it('groups by the payment currency and converts what it can', async () => {
      prisma.$queryRaw.mockResolvedValue([
        { currency: 'KES', revenue: '500000.00' },
        { currency: 'NGN', revenue: '500000.00' },
      ]);
      rates.getRate.mockImplementation(({ from }: { from: string }) =>
        Promise.resolve({ rate: from === 'NGN' ? '0.0836' : null }),
      );

      const result = await service.paymentRevenue({
        status: 'completed',
        deleted_at: null,
      });

      const sql = prisma.$queryRaw.mock.calls[0][0] as { strings: string[] };
      expect(sql.strings.join(' ')).toContain('GROUP BY sp.currency');
      expect(result.revenue).toBe('541800.00');
      expect(result.mixedCurrency).toBe(true);
    });

    it('keeps a Decimal sum exact and treats a null sum as zero', async () => {
      // @db.Decimal serialises as a STRING through the driver.
      prisma.$queryRaw.mockResolvedValue([
        { currency: 'KES', revenue: '1500.50' },
        { currency: null, revenue: null },
      ]);

      const result = await service.paymentRevenue({
        status: 'completed',
        deleted_at: null,
      });

      expect(result.revenue).toBe('1500.50');
      expect(result.byCurrency).toEqual([
        { currency: 'KES', revenue: '1500.50' },
      ]);
    });

    it('sums only completed subscription receipt amounts', async () => {
      prisma.$queryRaw.mockResolvedValue([
        { currency: 'KES', revenue: '40.00' },
      ]);
      prisma.payments.groupBy.mockResolvedValue([
        { currency: 'KES', _sum: { amount: '100.00' } },
      ]);

      const result = await service.paymentRevenue({
        status: 'completed',
        deleted_at: null,
      });

      expect(result.revenue).toBe('40.00');
      const sql = (
        prisma.$queryRaw.mock.calls[0][0] as { strings: string[] }
      ).strings.join('?');
      expect(sql).toContain('SUM(sp.amount)');
      expect(sql).toContain("sp.status = 'completed'");
      expect(sql).toContain('FROM subscription_payments sp');
      expect(sql).not.toContain('metadata');
    });
  });

  describe('paymentRevenueByTenant', () => {
    it('folds each tenant separately so tenants are comparable', async () => {
      prisma.$queryRaw.mockResolvedValue([
        { tenant_id: 't1', currency: 'KES', revenue: '100.00' },
        { tenant_id: 't1', currency: 'NGN', revenue: '1000.00' },
        { tenant_id: 't2', currency: 'NGN', revenue: '1000.00' },
      ]);
      rates.getRate.mockImplementation(({ from }: { from: string }) =>
        Promise.resolve({ rate: from === 'NGN' ? '0.1' : null }),
      );

      const result = await service.paymentRevenueByTenant({
        status: 'completed',
        deleted_at: null,
      });

      const sql = prisma.$queryRaw.mock.calls[0][0] as { strings: string[] };
      expect(sql.strings.join(' ')).toContain(
        'GROUP BY sp.tenant_id, sp.currency',
      );
      expect(result.get('t1')?.revenue).toBe('200.00');
      expect(result.get('t1')?.byCurrency).toEqual([
        { currency: 'KES', revenue: '100.00' },
        { currency: 'NGN', revenue: '1000.00' },
      ]);
      expect(result.get('t2')?.revenue).toBe('100.00');
    });

    it('returns an empty map when no tenant has payments', async () => {
      prisma.$queryRaw.mockResolvedValue([]);
      expect(
        (
          await service.paymentRevenueByTenant({
            status: 'completed',
            deleted_at: null,
          })
        ).size,
      ).toBe(0);
    });

    it('groups completed subscription receipts for tenant rankings', async () => {
      prisma.$queryRaw.mockResolvedValue([
        { tenant_id: 't1', currency: 'KES', revenue: '60.00' },
      ]);
      prisma.payments.groupBy.mockResolvedValue([
        {
          tenant_id: 't1',
          currency: 'KES',
          _sum: { amount: '100.00' },
        },
      ]);

      const result = await service.paymentRevenueByTenant({
        status: 'completed',
        deleted_at: null,
      });

      expect(result.get('t1')?.revenue).toBe('60.00');
      const sql = (
        prisma.$queryRaw.mock.calls[0][0] as { strings: string[] }
      ).strings.join('?');
      expect(sql).toContain('SUM(sp.amount)');
      expect(sql).toContain('FROM subscription_payments sp');
      expect(sql).not.toContain('metadata');
    });
  });
});
