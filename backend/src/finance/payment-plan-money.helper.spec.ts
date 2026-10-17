import { BadRequestException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { splitPlanInstallments } from './payment-plan-money.helper';

describe('splitPlanInstallments exact currency units', () => {
  it('reconciles a two-decimal total exactly and puts the remainder last', () => {
    const amounts = splitPlanInstallments('100.00', 'KES', 3);
    expect(amounts).toEqual(['33.33', '33.33', '33.34']);
    expect(
      amounts
        .reduce((sum, amount) => sum.plus(amount), new Prisma.Decimal(0))
        .toFixed(2),
    ).toBe('100.00');
  });

  it('uses whole provider units for zero-decimal African currencies', () => {
    const amounts = splitPlanInstallments('100', 'XOF', 3);
    expect(amounts).toEqual(['33', '33', '34']);
    expect(amounts.reduce((sum, amount) => sum + BigInt(amount), 0n)).toBe(
      100n,
    );
  });

  it('rejects fractional XOF and a total smaller than one unit per installment', () => {
    expect(() => splitPlanInstallments('100.50', 'XOF', 3)).toThrow(
      BadRequestException,
    );
    expect(() => splitPlanInstallments('2', 'XOF', 3)).toThrow(
      /one currency minor unit per installment/,
    );
  });

  it('rejects a JSON number even when a direct service caller bypasses DTO validation', () => {
    expect(() =>
      splitPlanInstallments(100 as unknown as string, 'KES', 3),
    ).toThrow('exact decimal string');
  });

  it.each(['1.000', '2.000'])(
    'fails %s TND closed before Decimal(10,2) installment storage can round it',
    (total) => {
      expect(() => splitPlanInstallments(total, 'TND', 3)).toThrow(
        /storage supports 3 decimal places/,
      );
    },
  );
});
