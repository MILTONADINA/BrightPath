import { Test, TestingModule } from '@nestjs/testing';
import { PlatformRevenueFxService } from './platform-revenue-fx.service';
import { BillingCurrencyRatesService } from '../billing/billing-currency-rates.service';
import { PrismaService } from '../prisma/prisma.service';

describe('PlatformRevenueFxService', () => {
  let service: PlatformRevenueFxService;
  let prisma: { payments: { groupBy: jest.Mock } };
  let rates: { getRate: jest.Mock };

  beforeEach(async () => {
    prisma = { payments: { groupBy: jest.fn() } };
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
      expect(fx.rate('KES')).toBe(1);
      // A NULL currency column is the KES default, so it also needs no rate.
      expect(fx.rate(null)).toBe(1);
      expect(rates.getRate).not.toHaveBeenCalled();
    });

    it('uses the direct pair and bounds it to rates in effect today', async () => {
      rates.getRate.mockResolvedValue({ rate: 0.0836 });

      const fx = await service.rateTable(['NGN']);

      expect(fx.rate('NGN')).toBe(0.0836);
      expect(rates.getRate).toHaveBeenCalledWith({
        from: 'NGN',
        to: 'KES',
        // effective_date is @db.Date — a future-dated rate must not apply yet.
        date: new Date().toISOString().slice(0, 10),
      });
    });

    it('inverts the stored reverse pair when only that direction exists', async () => {
      rates.getRate.mockImplementation(({ from }: { from: string }) =>
        Promise.resolve({ rate: from === 'KES' ? 4 : null }),
      );

      const fx = await service.rateTable(['UGX']);

      // Stored KES->UGX = 4, so UGX->KES = 0.25.
      expect(fx.rate('UGX')).toBe(0.25);
    });

    it('returns null (never 1) when no pair exists in either direction', async () => {
      const fx = await service.rateTable(['GHS']);

      expect(fx.rate('GHS')).toBeNull();
      // An unseen code is also unconverted rather than silently at parity.
      expect(fx.rate('ZAR')).toBeNull();
    });

    it('ignores a zero or negative stored rate instead of dividing by it', async () => {
      rates.getRate.mockResolvedValue({ rate: 0 });

      const fx = await service.rateTable(['TZS']);

      expect(fx.rate('TZS')).toBeNull();
    });

    it('looks a currency up once however many rows carry it', async () => {
      rates.getRate.mockResolvedValue({ rate: 0.5 });

      await service.rateTable(['NGN', 'NGN', 'ngn', 'NGN']);

      expect(rates.getRate).toHaveBeenCalledTimes(1);
    });
  });

  describe('paymentRevenue', () => {
    it('groups by the payment currency and converts what it can', async () => {
      prisma.payments.groupBy.mockResolvedValue([
        { currency: 'KES', _sum: { amount: 500000 } },
        { currency: 'NGN', _sum: { amount: 500000 } },
      ]);
      rates.getRate.mockImplementation(({ from }: { from: string }) =>
        Promise.resolve({ rate: from === 'NGN' ? 0.0836 : null }),
      );

      const result = await service.paymentRevenue({ status: 'completed' });

      expect(prisma.payments.groupBy).toHaveBeenCalledWith({
        by: ['currency'],
        _sum: { amount: true },
        where: { status: 'completed' },
      });
      expect(result.revenue).toBe(541800);
      expect(result.mixedCurrency).toBe(true);
    });

    it('coerces a Decimal sum via Number() and a null sum to 0', async () => {
      // @db.Decimal serialises as a STRING through the driver.
      prisma.payments.groupBy.mockResolvedValue([
        { currency: 'KES', _sum: { amount: '1500.50' } },
        { currency: null, _sum: { amount: null } },
      ]);

      const result = await service.paymentRevenue({});

      expect(result.revenue).toBe(1500.5);
      expect(result.byCurrency).toEqual([{ currency: 'KES', revenue: 1500.5 }]);
    });
  });

  describe('paymentRevenueByTenant', () => {
    it('folds each tenant separately so tenants are comparable', async () => {
      prisma.payments.groupBy.mockResolvedValue([
        { tenant_id: 't1', currency: 'KES', _sum: { amount: 100 } },
        { tenant_id: 't1', currency: 'NGN', _sum: { amount: 1000 } },
        { tenant_id: 't2', currency: 'NGN', _sum: { amount: 1000 } },
      ]);
      rates.getRate.mockImplementation(({ from }: { from: string }) =>
        Promise.resolve({ rate: from === 'NGN' ? 0.1 : null }),
      );

      const result = await service.paymentRevenueByTenant({
        status: 'completed',
      });

      expect(prisma.payments.groupBy).toHaveBeenCalledWith({
        by: ['tenant_id', 'currency'],
        _sum: { amount: true },
        where: { status: 'completed' },
      });
      expect(result.get('t1')?.revenue).toBe(200);
      expect(result.get('t1')?.byCurrency).toEqual([
        { currency: 'KES', revenue: 100 },
        { currency: 'NGN', revenue: 1000 },
      ]);
      expect(result.get('t2')?.revenue).toBe(100);
    });

    it('returns an empty map when no tenant has payments', async () => {
      prisma.payments.groupBy.mockResolvedValue([]);
      expect((await service.paymentRevenueByTenant({})).size).toBe(0);
    });
  });
});
