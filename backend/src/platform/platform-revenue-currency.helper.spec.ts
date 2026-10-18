import { Prisma } from '@prisma/client';
import {
  emptyConvertedRevenue,
  foldMonthlyRevenue,
  foldRevenueByCurrency,
  FxRates,
  mergeConvertedRevenue,
  normaliseCurrency,
  PLATFORM_REPORTING_CURRENCY,
} from './platform-revenue-currency.helper';

/** Rate table stub: anything absent from `rates` has NO rate (null). */
const fxWith = (rates: Record<string, string>): FxRates => ({
  currency: PLATFORM_REPORTING_CURRENCY,
  rate: (from) => {
    const rate = rates[normaliseCurrency(from)];
    return rate === undefined ? null : new Prisma.Decimal(rate);
  },
});

describe('platform-revenue-currency.helper', () => {
  describe('normaliseCurrency', () => {
    it('treats a NULL currency column as the schema default (KES)', () => {
      // payments.currency is `String? @default("KES")`, so legacy NULL rows are
      // KES — not "unknown", which would flag every historic tenant as mixed.
      expect(normaliseCurrency(null)).toBe('KES');
      expect(normaliseCurrency(undefined)).toBe('KES');
      expect(normaliseCurrency('')).toBe('KES');
    });

    it('upper-cases the ISO code so ngn and NGN are one bucket', () => {
      expect(normaliseCurrency('ngn')).toBe('NGN');
    });
  });

  describe('foldRevenueByCurrency', () => {
    it('never adds unlike currencies together', () => {
      const result = foldRevenueByCurrency(
        [
          { currency: 'KES', revenue: '500000.00' },
          { currency: 'NGN', revenue: '500000.00' },
        ],
        fxWith({ KES: '1', NGN: '0.0836' }),
      );

      // 500,000 KES + 41,800 KES — NOT the old 1,000,000 of nothing.
      expect(result.revenue).toBe('541800.00');
      expect(result.currency).toBe('KES');
      expect(result.mixedCurrency).toBe(true);
      expect(result.byCurrency).toEqual([
        { currency: 'KES', revenue: '500000.00' },
        { currency: 'NGN', revenue: '500000.00' },
      ]);
      expect(result.unconvertedCurrencies).toEqual([]);
    });

    it('excludes a currency with no rate and names it', () => {
      const result = foldRevenueByCurrency(
        [
          { currency: 'KES', revenue: '100.00' },
          { currency: 'GHS', revenue: '900000.00' },
        ],
        fxWith({ KES: '1' }),
      );

      expect(result.revenue).toBe('100.00');
      expect(result.unconvertedCurrencies).toEqual(['GHS']);
      // The money is still REPORTED, just not converted.
      expect(result.byCurrency).toEqual([
        { currency: 'GHS', revenue: '900000.00' },
        { currency: 'KES', revenue: '100.00' },
      ]);
    });

    it('merges duplicate buckets for the same currency', () => {
      const result = foldRevenueByCurrency(
        [
          { currency: 'KES', revenue: '10.00' },
          { currency: 'kes', revenue: '5.00' },
          { currency: null, revenue: '1.00' },
        ],
        fxWith({ KES: '1' }),
      );

      expect(result.byCurrency).toEqual([
        { currency: 'KES', revenue: '16.00' },
      ]);
      expect(result.mixedCurrency).toBe(false);
    });

    it('rounds to 2dp and reports an honest zero for no rows', () => {
      expect(
        foldRevenueByCurrency(
          [{ currency: 'NGN', revenue: '1000.00' }],
          fxWith({ NGN: '0.083612' }),
        ).revenue,
      ).toBe('83.61');
      const empty = foldRevenueByCurrency([], fxWith({}));
      expect(empty).toEqual(emptyConvertedRevenue());
    });

    it('preserves cents beyond the IEEE-754 safe-integer boundary', () => {
      const result = foldRevenueByCurrency(
        [
          { currency: 'KES', revenue: '90071992547409.90' },
          { currency: 'KES', revenue: '0.01' },
        ],
        fxWith({ KES: '1' }),
      );

      expect(result.revenue).toBe('90071992547409.91');
      expect(result.byCurrency).toEqual([
        { currency: 'KES', revenue: '90071992547409.91' },
      ]);
    });
  });

  describe('mergeConvertedRevenue', () => {
    it('rolls up several converted totals, unioning the unconverted codes', () => {
      const a = foldRevenueByCurrency(
        [{ currency: 'KES', revenue: '100.00' }],
        fxWith({ KES: '1' }),
      );
      const b = foldRevenueByCurrency(
        [
          { currency: 'KES', revenue: '50.00' },
          { currency: 'GHS', revenue: '7.00' },
        ],
        fxWith({ KES: '1' }),
      );

      const merged = mergeConvertedRevenue([a, b]);

      expect(merged.revenue).toBe('150.00');
      expect(merged.currency).toBe('KES');
      expect(merged.byCurrency).toEqual([
        { currency: 'GHS', revenue: '7.00' },
        { currency: 'KES', revenue: '150.00' },
      ]);
      expect(merged.unconvertedCurrencies).toEqual(['GHS']);
      expect(merged.mixedCurrency).toBe(true);
    });

    it('returns a currency-declaring zero for an empty group', () => {
      expect(mergeConvertedRevenue([])).toEqual(emptyConvertedRevenue());
    });
  });

  describe('foldMonthlyRevenue', () => {
    const monthKeyOf = (d: Date) =>
      `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;

    it('converts each month and derives the delta from comparable totals', () => {
      const result = foldMonthlyRevenue(
        [
          {
            amount: '1000.00',
            currency: 'KES',
            payment_date: new Date('2026-01-15T00:00:00Z'),
          },
          {
            amount: '10000.00',
            currency: 'NGN',
            payment_date: new Date('2026-02-15T00:00:00Z'),
          },
        ],
        ['2026-01', '2026-02'],
        fxWith({ KES: '1', NGN: '0.0836' }),
        monthKeyOf,
      );

      expect(result[0]).toMatchObject({
        month: '2026-01',
        revenue: '1000.00',
        new_revenue: '1000.00',
        churned_revenue: '0.00',
        currency: 'KES',
      });
      // 10,000 NGN = 836 KES, i.e. a DROP from 1,000 KES — the raw sum would
      // have called this 10,000 and reported +9,000 of "new revenue".
      expect(result[1]).toMatchObject({
        month: '2026-02',
        revenue: '836.00',
        new_revenue: '0.00',
        churned_revenue: '164.00',
      });
    });

    it('drops payments outside the tracked months and zeroes empty ones', () => {
      const result = foldMonthlyRevenue(
        [
          {
            amount: '999.00',
            currency: 'KES',
            payment_date: new Date('2000-01-01T00:00:00Z'),
          },
        ],
        ['2026-01'],
        fxWith({ KES: '1' }),
        monthKeyOf,
      );

      expect(result).toEqual([
        {
          month: '2026-01',
          revenue: '0.00',
          currency: 'KES',
          byCurrency: [],
          mixedCurrency: false,
          unconvertedCurrencies: [],
          new_revenue: '0.00',
          churned_revenue: '0.00',
        },
      ]);
    });

    it('coerces a null amount to 0 rather than NaN', () => {
      const result = foldMonthlyRevenue(
        [
          {
            amount: null,
            currency: 'KES',
            payment_date: new Date('2026-01-05T00:00:00Z'),
          },
        ],
        ['2026-01'],
        fxWith({ KES: '1' }),
        monthKeyOf,
      );
      expect(result[0].revenue).toBe('0.00');
    });
  });
});
