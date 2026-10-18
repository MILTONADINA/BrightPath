import { Prisma } from '@prisma/client';
import {
  decimal,
  exactMoney,
  exactSubtract,
  exactSum,
  pct,
} from './finance-analytics.util';

describe('finance analytics exact decimal boundary', () => {
  it.each([
    {},
    [],
    true,
    '',
    '  ',
    'not-money',
    'NaN',
    'Infinity',
    Infinity,
    NaN,
    new Prisma.Decimal(Infinity),
  ])(
    'rejects malformed database numeric values instead of publishing a plausible zero (%#)',
    (value) => {
      expect(() => decimal(value)).toThrow(
        'Finance analytics contains malformed numeric data',
      );
    },
  );

  it('preserves null aggregate identity and exact values beyond the safe integer limit', () => {
    expect(decimal(null).toString()).toBe('0');
    expect(decimal(undefined).toString()).toBe('0');
    expect(decimal(9007199254740993n).toString()).toBe('9007199254740993');
    expect(exactMoney(new Prisma.Decimal('90071992547409.91'))).toBe(
      '90071992547409.91',
    );
    expect(exactMoney(exactSum(['90071992547409.90', '0.01']))).toBe(
      '90071992547409.91',
    );
    expect(
      exactMoney(exactSubtract('90071992547409.91', '90071992547409.90')),
    ).toBe('0.01');
    expect(pct('1', '3')).toBe(33.33);
    expect(pct('1', '0')).toBe(0);
  });
});
