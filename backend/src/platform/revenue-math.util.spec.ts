import {
  exactDecimal,
  fixedMoney,
  monthKey,
  monthStart,
  pct,
  sumExact,
  toIso,
} from './revenue-math.util';
import { Prisma } from '@prisma/client';

describe('revenue-math.util', () => {
  describe('monthStart', () => {
    it('returns the first day of a month at the given offset', () => {
      const base = new Date(2026, 5, 20);
      expect(monthStart(base, -1)).toEqual(new Date(2026, 4, 1));
      expect(monthStart(base, 0)).toEqual(new Date(2026, 5, 1));
    });
  });

  describe('monthKey', () => {
    it('formats a Date as YYYY-MM with zero padding', () => {
      expect(monthKey(new Date(2026, 0, 9))).toBe('2026-01');
      expect(monthKey(new Date(2026, 11, 1))).toBe('2026-12');
    });

    it('coerces a non-Date (string/number) input', () => {
      expect(monthKey('2026-03-15T00:00:00Z' as unknown as Date)).toBe(
        '2026-03',
      );
    });
  });

  describe('toIso', () => {
    it('returns empty string for null/undefined', () => {
      expect(toIso(null)).toBe('');
      expect(toIso(undefined)).toBe('');
    });

    it('serialises a Date to ISO', () => {
      expect(toIso(new Date('2026-01-02T00:00:00Z'))).toBe(
        '2026-01-02T00:00:00.000Z',
      );
    });

    it('coerces a non-Date value before serialising', () => {
      expect(toIso('2026-01-02T00:00:00Z' as unknown as Date)).toBe(
        '2026-01-02T00:00:00.000Z',
      );
    });
  });

  describe('exact money', () => {
    it.each([
      {},
      [],
      true,
      'not-money',
      'NaN',
      'Infinity',
      new Prisma.Decimal(NaN),
    ])('rejects malformed or non-finite database values (%#)', (value) => {
      expect(() => exactDecimal(value)).toThrow(
        'Platform revenue contains malformed decimal data',
      );
    });

    it('preserves exact bigint and Decimal values and the null-aggregate zero identity', () => {
      expect(exactDecimal(null).toString()).toBe('0');
      expect(exactDecimal(undefined).toString()).toBe('0');
      expect(exactDecimal(9007199254740993n).toString()).toBe(
        '9007199254740993',
      );
      expect(fixedMoney(new Prisma.Decimal('90071992547409.91'))).toBe(
        '90071992547409.91',
      );
    });
    it('formats exact decimal inputs to two places', () => {
      expect(fixedMoney('1.014')).toBe('1.01');
      expect(fixedMoney('1.016')).toBe('1.02');
      expect(fixedMoney('2')).toBe('2.00');
    });

    it('sums without losing cents above Number.MAX_SAFE_INTEGER', () => {
      expect(fixedMoney(sumExact(['90071992547409.90', '0.01']))).toBe(
        '90071992547409.91',
      );
      expect(sumExact([]).toString()).toBe('0');
    });

    it('rejects malformed decimal data', () => {
      expect(() => exactDecimal('')).toThrow(/malformed decimal data/);
      expect(() => exactDecimal(0.1)).toThrow(/malformed decimal data/);
      expect(() => exactDecimal(Number.POSITIVE_INFINITY)).toThrow(
        /malformed decimal data/,
      );
      expect(exactDecimal(100).toString()).toBe('100');
    });
  });

  describe('pct', () => {
    it('computes a 2-decimal percentage', () => {
      expect(pct('25', '100')).toBe(25);
      expect(pct('1', '3')).toBe(33.33);
    });

    it('returns 0 when total is non-positive', () => {
      expect(pct('5', '0')).toBe(0);
      expect(pct('5', '-10')).toBe(0);
    });
  });
});
