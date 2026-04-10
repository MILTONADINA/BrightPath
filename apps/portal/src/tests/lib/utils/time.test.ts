import { describe, it, expect } from 'vitest';
import { formatDuration, formatNumber, calculatePercentageChange } from '@/lib/utils/time';

describe('formatDuration()', () => {
  describe('seconds range (< 60)', () => {
    it('formats 0 seconds', () => {
      expect(formatDuration(0)).toBe('0s');
    });

    it('formats 45 seconds', () => {
      expect(formatDuration(45)).toBe('45s');
    });

    it('formats 59 seconds', () => {
      expect(formatDuration(59)).toBe('59s');
    });
  });

  describe('minutes range (60 - 3599)', () => {
    it('formats exactly 60 seconds as 1m', () => {
      expect(formatDuration(60)).toBe('1m');
    });

    it('formats 90 seconds as 1m 30s', () => {
      expect(formatDuration(90)).toBe('1m 30s');
    });

    it('formats 120 seconds as 2m', () => {
      expect(formatDuration(120)).toBe('2m');
    });

    it('formats 3599 seconds as 59m 59s', () => {
      expect(formatDuration(3599)).toBe('59m 59s');
    });

    it('omits seconds when they are 0', () => {
      expect(formatDuration(300)).toBe('5m');
    });
  });

  describe('hours range (>= 3600)', () => {
    it('formats 3600 seconds as 1h', () => {
      expect(formatDuration(3600)).toBe('1h');
    });

    it('formats 3660 seconds as 1h 1m', () => {
      expect(formatDuration(3660)).toBe('1h 1m');
    });

    it('formats 7200 seconds as 2h', () => {
      expect(formatDuration(7200)).toBe('2h');
    });

    it('formats 7380 seconds as 2h 3m', () => {
      expect(formatDuration(7380)).toBe('2h 3m');
    });

    it('omits minutes when they are 0', () => {
      expect(formatDuration(10800)).toBe('3h');
    });
  });
});

describe('formatNumber()', () => {
  it('formats numbers below 1000 as-is', () => {
    expect(formatNumber(0)).toBe('0');
    expect(formatNumber(999)).toBe('999');
    expect(formatNumber(42)).toBe('42');
  });

  it('formats thousands with K suffix', () => {
    expect(formatNumber(1000)).toBe('1.0K');
    expect(formatNumber(1500)).toBe('1.5K');
    expect(formatNumber(999999)).toBe('1000.0K');
  });

  it('formats millions with M suffix', () => {
    expect(formatNumber(1000000)).toBe('1.0M');
    expect(formatNumber(2500000)).toBe('2.5M');
  });

  it('formats billions with B suffix', () => {
    expect(formatNumber(1000000000)).toBe('1.0B');
    expect(formatNumber(3200000000)).toBe('3.2B');
  });
});

describe('calculatePercentageChange()', () => {
  it('returns correct positive change', () => {
    expect(calculatePercentageChange(120, 100)).toBeCloseTo(20);
  });

  it('returns correct negative change', () => {
    expect(calculatePercentageChange(80, 100)).toBeCloseTo(-20);
  });

  it('returns 0 when both values are 0', () => {
    expect(calculatePercentageChange(0, 0)).toBe(0);
  });

  it('returns 100 when previous is 0 and current > 0', () => {
    expect(calculatePercentageChange(50, 0)).toBe(100);
  });

  it('returns 0 when both current and previous are 0', () => {
    expect(calculatePercentageChange(0, 0)).toBe(0);
  });

  it('handles large values', () => {
    expect(calculatePercentageChange(2000, 1000)).toBeCloseTo(100);
  });

  it('handles fractional values', () => {
    expect(calculatePercentageChange(1.5, 1.0)).toBeCloseTo(50);
  });
});
