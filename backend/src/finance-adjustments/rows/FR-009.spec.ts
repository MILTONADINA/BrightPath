import {
  fromMinorUnits,
  ledgerMoney,
  minorExponent,
  sumByCurrency,
  toMinorUnits,
  assertSameCurrency,
} from '../finance-adjustments-money.helper';

describe('FR-009 exact minor units with explicit currency; no conversion, no default', () => {
  it('uses the server-owned ISO 4217 exponent, never a hard-coded 100', () => {
    expect(minorExponent('KES')).toBe(2);
    expect(minorExponent('UGX')).toBe(0);
    expect(minorExponent('TND')).toBe(3);
    expect(toMinorUnits('1500', 'UGX')).toBe(1500n);
    expect(toMinorUnits('12.345', 'TND')).toBe(12345n);
    expect(toMinorUnits('12.30', 'KES')).toBe(1230n);
  });

  it('refuses a value not representable in the currency exponent instead of rounding', () => {
    expect(() => toMinorUnits('10.5', 'UGX')).toThrow();
    expect(() => toMinorUnits('10.005', 'KES')).toThrow();
    expect(toMinorUnits('10.500', 'KES')).toBe(1050n);
  });

  it('refuses a currency outside the table (no default currency)', () => {
    expect(() => minorExponent('XXX')).toThrow();
  });

  it('never combines currencies', () => {
    const sums = sumByCurrency([
      { currency: 'KES', amount_minor: 100n },
      { currency: 'UGX', amount_minor: 100n },
      { currency: 'KES', amount_minor: 5n },
    ]);
    expect([...sums.entries()]).toEqual([
      ['KES', 105n],
      ['UGX', 100n],
    ]);
    expect(() => assertSameCurrency('KES', 'UGX')).toThrow();
  });

  it('serialises money with currency and exponent', () => {
    expect(ledgerMoney(150000n, 'KES')).toEqual({
      amount: '1500.00',
      amount_minor: '150000',
      currency: 'KES',
      exponent: 2,
    });
    expect(fromMinorUnits(-5n, 'KES')).toBe('-0.05');
  });
});
