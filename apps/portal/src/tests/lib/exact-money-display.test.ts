import { describe, expect, it } from 'vitest';

import { formatExactMoneyForDisplay } from '@/lib/exact-money-display';

describe('formatExactMoneyForDisplay', () => {
  it('groups exact whole-unit values without retaining insignificant zeroes', () => {
    expect(formatExactMoneyForDisplay('5000.00')).toBe('5,000');
  });

  it('preserves significant fractional minor units', () => {
    expect(formatExactMoneyForDisplay('5000.50')).toBe('5,000.5');
    expect(formatExactMoneyForDisplay('-1234.56')).toBe('-1,234.56');
  });

  it('can retain the canonical two-decimal presentation', () => {
    expect(formatExactMoneyForDisplay('5000', { minimumFractionDigits: 2 })).toBe('5,000.00');
  });

  it('does not lose precision for values beyond the safe-number range', () => {
    expect(formatExactMoneyForDisplay('9007199254740993123456.78')).toBe(
      '9,007,199,254,740,993,123,456.78',
    );
  });

  it('fails closed for non-exact input', () => {
    expect(formatExactMoneyForDisplay('12.345')).toBeNull();
  });
});
