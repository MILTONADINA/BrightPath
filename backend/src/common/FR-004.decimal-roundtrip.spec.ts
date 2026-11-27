import { Prisma } from '@prisma/client';
import { plainToInstance } from 'class-transformer';
import { IsString, Matches, validateSync } from 'class-validator';
import { IsExactMoney } from './exact-money.decorator';
import {
  displayCurrency,
  parseExactMoney,
  sumExactMoney,
} from './graph-domain-persistence-policy-helper';

class Fr004MoneyDto {
  @IsExactMoney({ min: '0', max: '100000000' })
  amount!: string;

  @IsString()
  @Matches(/^[A-Z]{3}$/)
  currency!: string;
}

/** API wire: DTO body -> JSON text -> parsed body (no Number() anywhere). */
function overTheWire(body: Record<string, unknown>): Record<string, unknown> {
  return JSON.parse(JSON.stringify(body)) as Record<string, unknown>;
}

describe('FR-004 BP-BLUEPRINT-0032-AC-001 Decimal round trip', () => {
  const boundaries = [
    '0',
    '0.01',
    '0.1',
    '0.99',
    '1.00',
    '1.10',
    '99999999.99',
    '100000000',
  ];

  it.each(boundaries)(
    '%s survives DTO -> JSON string -> Decimal unchanged',
    (amount) => {
      const dto = plainToInstance(
        Fr004MoneyDto,
        overTheWire({ amount, currency: 'KES' }),
      );
      expect(validateSync(dto)).toEqual([]);
      expect(typeof dto.amount).toBe('string');
      expect(dto.amount).toBe(amount);
      const money = parseExactMoney(dto);
      expect(money).toEqual({ amount, currency: 'KES' });
      // Database side: Prisma.Decimal keeps the value exactly.
      expect(
        new Prisma.Decimal(money.amount).equals(new Prisma.Decimal(amount)),
      ).toBe(true);
      // Response side: a Decimal serialises back to a JSON string, not a number.
      const scale = (money.amount.split('.')[1] ?? '').length; // @db.Decimal(_, scale)
      const response = overTheWire({
        amount: new Prisma.Decimal(amount).toFixed(scale),
      });
      expect(response.amount).toBe(amount);
    },
  );

  it('rejects a JSON number, exponent, or excess scale at the DTO boundary', () => {
    for (const amount of [
      0.1,
      10,
      '1e3',
      '0.001',
      '01.00',
      '-1.00',
      '100000000.01',
    ]) {
      const dto = plainToInstance(
        Fr004MoneyDto,
        overTheWire({ amount, currency: 'KES' }),
      );
      expect(validateSync(dto).map((e) => e.property)).toContain('amount');
    }
  });

  it('refuses a float before it can be parsed as money', () => {
    expect(() => parseExactMoney({ amount: 0.1, currency: 'KES' })).toThrow(
      'amount must be a decimal string',
    );
    expect(() => parseExactMoney({ amount: '1.00', currency: 'kes' })).toThrow(
      'ISO 4217',
    );
  });

  it('sums fractional boundaries exactly without floating point', () => {
    const total = sumExactMoney([
      { amount: '0.1', currency: 'NGN' },
      { amount: '0.2', currency: 'NGN' },
    ]);
    expect(total).toEqual({ amount: '0.3', currency: 'NGN' });
    expect(0.1 + 0.2).not.toBe(0.3); // the float path this guards against
    expect(
      sumExactMoney([
        { amount: '9007199254740993.01', currency: 'NGN' },
        { amount: '0.10', currency: 'NGN' },
      ]),
    ).toEqual({ amount: '9007199254740993.11', currency: 'NGN' });
  });

  it('rejects combining different currencies without a versioned conversion', () => {
    expect(
      sumExactMoney([
        { amount: '100.00', currency: 'KES' },
        { amount: '100', currency: 'UGX' },
      ]),
    ).toEqual({ error: 'CURRENCY_MIX_REJECTED' });
    expect(sumExactMoney([])).toEqual({ error: 'EMPTY' });
  });

  it('a country default cannot reinterpret the stored currency', () => {
    expect(displayCurrency({ amount: '50.00', currency: 'GHS' }, 'NGN')).toBe(
      'GHS',
    );
  });
});
