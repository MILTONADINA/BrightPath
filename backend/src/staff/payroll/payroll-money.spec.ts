import { parseExactMoney, sumSingleCurrency } from './payroll-money';

describe('payroll input validation (sign, currency, conversion)', () => {
  it('FR-013: BP-PAYROLL-INPUT-VALIDATION-AC-001 retains a permitted signed correction exactly as signed', () => {
    const parsed = parseExactMoney(
      { amount: '-12.50', currency: 'usd' },
      'SIGNED_CORRECTION',
      'adj.1',
    );
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) throw new Error('expected parse');
    expect(parsed.value.amount.toFixed(2)).toBe('-12.50');
    expect(parsed.value.currency).toBe('USD');
  });

  it('FR-013: BP-PAYROLL-INPUT-VALIDATION-AC-001 refuses a prohibited negative value with a per-line error', () => {
    const parsed = parseExactMoney(
      { amount: '-1.00', currency: 'USD' },
      'NON_NEGATIVE',
      'base',
    );
    expect(parsed).toEqual({
      ok: false,
      issue: {
        code: 'payroll.input_invalid',
        path: 'base',
        reason: 'NEGATIVE_PROHIBITED',
      },
    });
  });

  it('FR-013: BP-PAYROLL-INPUT-VALIDATION-AC-001 refuses float, exponent and missing inputs instead of coercing to zero', () => {
    expect(
      parseExactMoney({ amount: 10.5, currency: 'USD' }, 'NON_NEGATIVE', 'b'),
    ).toMatchObject({
      ok: false,
      issue: { reason: 'MALFORMED' },
    });
    expect(
      parseExactMoney({ amount: '1e3', currency: 'USD' }, 'NON_NEGATIVE', 'b'),
    ).toMatchObject({
      ok: false,
      issue: { reason: 'MALFORMED' },
    });
    expect(parseExactMoney(undefined, 'NON_NEGATIVE', 'b')).toMatchObject({
      ok: false,
      issue: { reason: 'MISSING' },
    });
  });

  it('FR-014: BP-PAYROLL-INPUT-VALIDATION-AC-001 never silently combines or converts another currency', () => {
    const usd = parseExactMoney(
      { amount: '10.00', currency: 'USD' },
      'NON_NEGATIVE',
      'a',
    );
    const kes = parseExactMoney(
      { amount: '10.00', currency: 'KES' },
      'NON_NEGATIVE',
      'b',
    );
    if (!usd.ok || !kes.ok) throw new Error('expected parse');
    const combined = sumSingleCurrency([usd.value, kes.value], 'USD', 'gross');
    expect(combined).toEqual({
      ok: false,
      issue: {
        code: 'payroll.input_invalid',
        path: 'gross',
        reason: 'CURRENCY_MISMATCH',
      },
    });
  });

  it('FR-014: BP-PAYROLL-INPUT-VALIDATION-AC-001 refuses unsupported currency codes rather than defaulting them', () => {
    expect(
      parseExactMoney(
        { amount: '1.00', currency: 'XYZ9' },
        'NON_NEGATIVE',
        'c',
      ),
    ).toMatchObject({
      ok: false,
      issue: { reason: 'UNSUPPORTED_CURRENCY' },
    });
  });
});
