import {
  monthKey,
  monthStart,
  pct,
  round2,
  sum,
  toIso,
} from './revenue-math.util';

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

  describe('round2', () => {
    it('rounds to two decimals', () => {
      expect(round2(1.014)).toBe(1.01);
      expect(round2(1.016)).toBe(1.02);
      expect(round2(2)).toBe(2);
    });
  });

  describe('sum', () => {
    it('sums a list and returns 0 for empty', () => {
      expect(sum([1, 2, 3])).toBe(6);
      expect(sum([])).toBe(0);
    });
  });

  describe('pct', () => {
    it('computes a 2-decimal percentage', () => {
      expect(pct(25, 100)).toBe(25);
      expect(pct(1, 3)).toBe(33.33);
    });

    it('returns 0 when total is non-positive', () => {
      expect(pct(5, 0)).toBe(0);
      expect(pct(5, -10)).toBe(0);
    });
  });
});
