import { Test, TestingModule } from '@nestjs/testing';
import { BillingCurrencyRatesService } from './billing-currency-rates.service';
import { BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

describe('BillingCurrencyRatesService', () => {
  let service: BillingCurrencyRatesService;
  let prisma: {
    currency_rates: { findFirst: jest.Mock; upsert: jest.Mock };
    $queryRaw: jest.Mock;
  };

  beforeEach(async () => {
    prisma = {
      currency_rates: {
        findFirst: jest.fn().mockResolvedValue({ rate: '129.5' }),
        upsert: jest.fn(),
      },
      $queryRaw: jest.fn().mockResolvedValue([]),
    };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        BillingCurrencyRatesService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get(BillingCurrencyRatesService);
  });

  afterEach(() => jest.clearAllMocks());

  it('returns 1 for identical currencies without a DB hit', async () => {
    const res = await service.getRate({ from: 'usd', to: 'USD' });
    expect(res).toEqual({ rate: '1' });
    expect(prisma.currency_rates.findFirst).not.toHaveBeenCalled();
  });

  it('returns the most-recent rate on/before the date', async () => {
    const res = await service.getRate({
      from: 'usd',
      to: 'kes',
      date: '2026-06-01',
    });
    const arg = prisma.currency_rates.findFirst.mock.calls[0][0];
    expect(arg.where.from_currency).toBe('USD');
    expect(arg.where.to_currency).toBe('KES');
    expect(arg.where.effective_date).toEqual({ lte: new Date('2026-06-01') });
    expect(arg.orderBy).toEqual({ effective_date: 'desc' });
    expect(res).toEqual({ rate: '129.5' });
  });

  it.each([
    [
      'getRate',
      () => service.getRate({ from: 'USD', to: 'KES', date: '2026-02-31' }),
    ],
    ['listLatest', () => service.listLatest({ to: 'USD', date: '2026-02-31' })],
  ])(
    'rejects an impossible calendar day before %s reads',
    async (_name, call) => {
      await expect(call()).rejects.toThrow(/valid YYYY-MM-DD date/);
      expect(prisma.currency_rates.findFirst).not.toHaveBeenCalled();
      expect(prisma.$queryRaw).not.toHaveBeenCalled();
    },
  );

  it('returns rate null when the pair is unknown (portal falls back)', async () => {
    prisma.currency_rates.findFirst.mockResolvedValueOnce(null);
    expect(await service.getRate({ from: 'USD', to: 'XYZ' })).toEqual({
      rate: null,
    });
  });

  /**
   * The platform's Currency & Localization screen seeded nine hand-typed
   * `rate_to_usd` values into component state and persisted them to
   * `platform_settings` — a second copy of the FX table that diverged from
   * `currency_rates`, which is what PlatformRevenueFxService actually converts
   * every tenant's revenue with. These two methods make that screen read and
   * write the real table.
   */
  describe('listLatest', () => {
    it('returns one row per base currency, rate kept as a string', async () => {
      prisma.$queryRaw.mockResolvedValueOnce([
        {
          from_currency: 'KES',
          rate: '0.007752',
          effective_date: new Date('2026-08-01T00:00:00.000Z'),
        },
      ]);
      const res = await service.listLatest({ to: 'usd' });
      expect(res).toEqual([
        {
          from: 'KES',
          to: 'USD',
          // A string, never a float: the column is Decimal(10,6).
          rate: '0.007752',
          effective_date: '2026-08-01',
        },
      ]);
    });

    it('is empty when nothing has been recorded (no invented rate)', async () => {
      expect(await service.listLatest({ to: 'USD' })).toEqual([]);
    });
  });

  describe('upsert', () => {
    const row = {
      from_currency: 'KES',
      to_currency: 'USD',
      rate: '0.007752',
      effective_date: new Date('2026-08-20T00:00:00.000Z'),
    };

    it('writes the operator rate to the unique (from,to,date) key', async () => {
      prisma.currency_rates.upsert.mockResolvedValueOnce(row);
      const res = await service.upsert({
        from: 'kes',
        to: 'usd',
        rate: '0.007752',
        effective_date: '2026-08-20',
      });
      const arg = prisma.currency_rates.upsert.mock.calls[0][0];
      expect(arg.where.from_currency_to_currency_effective_date).toEqual({
        from_currency: 'KES',
        to_currency: 'USD',
        effective_date: new Date('2026-08-20'),
      });
      // The string reaches the Decimal column unchanged.
      expect(arg.create.rate).toBe('0.007752');
      expect(arg.update.rate).toBe('0.007752');
      expect(res.rate).toBe('0.007752');
    });

    it('re-saving the same day CORRECTS it rather than stacking a row', async () => {
      prisma.currency_rates.upsert.mockResolvedValueOnce(row);
      await service.upsert({ from: 'KES', to: 'USD', rate: '0.008' });
      // An upsert on the unique key, not a create — otherwise `DISTINCT ON`
      // would have two rows for the same day to arbitrate between.
      expect(prisma.currency_rates.upsert).toHaveBeenCalledTimes(1);
    });

    it('REGRESSION (R120-30): refuses a rate the DECIMAL(10,6) column cannot hold', async () => {
      // The DTO regex used to bound only the 6 decimal places, so 10000+
      // reached Postgres, raised 22003 numeric_field_overflow, and — with no
      // P2020/22003 case in prisma-error.mapper.ts — surfaced as a 500. This
      // service-side backstop covers any caller that arrives without the pipe.
      await expect(
        service.upsert({ from: 'USD', to: 'IDR', rate: '16250' }),
      ).rejects.toThrow(/less than 10000/);
      expect(prisma.currency_rates.upsert).not.toHaveBeenCalled();
    });

    it('REGRESSION (R120-30): accepts the largest value the column can hold', async () => {
      prisma.currency_rates.upsert.mockResolvedValueOnce({
        ...row,
        rate: '9999.999999',
      });
      await service.upsert({ from: 'USD', to: 'KES', rate: '9999.999999' });
      expect(prisma.currency_rates.upsert).toHaveBeenCalledTimes(1);
    });

    it('refuses a self-pair and a non-positive rate', async () => {
      await expect(
        service.upsert({ from: 'USD', to: 'usd', rate: '1' }),
      ).rejects.toBeInstanceOf(BadRequestException);
      await expect(
        service.upsert({ from: 'KES', to: 'USD', rate: '0' }),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(prisma.currency_rates.upsert).not.toHaveBeenCalled();
    });

    it('rejects malformed exact rate strings before writing', async () => {
      await expect(
        service.upsert({ from: 'KES', to: 'USD', rate: 'not-a-rate' }),
      ).rejects.toThrow(/exact decimal string/);
      expect(prisma.currency_rates.upsert).not.toHaveBeenCalled();
    });

    it('rejects an impossible effective day before writing', async () => {
      await expect(
        service.upsert({
          from: 'KES',
          to: 'USD',
          rate: '0.007752',
          effective_date: '2026-02-31',
        }),
      ).rejects.toThrow(/effective_date must be a valid YYYY-MM-DD date/);
      expect(prisma.currency_rates.upsert).not.toHaveBeenCalled();
    });
  });
});
