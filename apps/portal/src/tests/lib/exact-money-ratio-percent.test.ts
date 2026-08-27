import { describe, expect, it } from 'vitest';

import { exactMoneyRatioPercent } from '@/lib/exact-money';

describe('exactMoneyRatioPercent', () => {
  it('does all money arithmetic in minor units before the dimensionless UI boundary', () => {
    expect(exactMoneyRatioPercent('1.00', '3.00')).toBe(33.33);
    expect(exactMoneyRatioPercent('-1.00', '8.00')).toBe(-12.5);
  });

  it('fails closed when the final percentage cannot be represented safely', () => {
    expect(exactMoneyRatioPercent('9007199254740993.00', '0.01')).toBeNull();
  });
});
