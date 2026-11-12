import {
  addSameCurrency,
  decideAccessForRight,
  MoneyError,
  parseFeeObligation,
} from './transcript-fee-obligation.helper';

const errorOf = (fn: () => unknown): MoneyError => {
  try {
    fn();
  } catch (error) {
    if (error instanceof MoneyError) return error;
    throw error;
  }
  throw new Error('expected a MoneyError');
};

const obligation = (overrides: Record<string, unknown> = {}): unknown => ({
  amount: '500.00',
  currency: 'KES',
  minor_unit_exponent: 2,
  schedule_version: 1,
  ...overrides,
});

/**
 * FR-020 (BP-BLUEPRINT-0588-001): a fee is an exact-money obligation, never a
 * Boolean; a fee never denies a protected access right.
 */
describe('FR-020 exact-money transcript fee obligation', () => {
  it('FR-020 accepts an exact decimal string with the approved currency and minor unit', () => {
    expect(parseFeeObligation(obligation())).toEqual({
      amount: '500.00',
      currency: 'KES',
      minor_unit_exponent: 2,
      schedule_version: 1,
    });
  });

  it('FR-020 refuses a Boolean fee_paid shape instead of an obligation', () => {
    expect(errorOf(() => parseFeeObligation(true)).code).toBe(
      'MONEY.AMOUNT.INVALID',
    );
    expect(errorOf(() => parseFeeObligation({ fee_paid: true })).code).toBe(
      'MONEY.CURRENCY.INVALID',
    );
  });

  it('FR-020 refuses a JS number amount and exponent notation', () => {
    expect(
      errorOf(() => parseFeeObligation(obligation({ amount: 500 }))).code,
    ).toBe('MONEY.AMOUNT.INVALID');
    expect(
      errorOf(() => parseFeeObligation(obligation({ amount: '5e2' }))).code,
    ).toBe('MONEY.AMOUNT.INVALID');
  });

  it('FR-020 refuses more decimal places than the currency minor unit', () => {
    expect(
      errorOf(() => parseFeeObligation(obligation({ amount: '500.001' }))).code,
    ).toBe('MONEY.AMOUNT.INVALID');
    expect(
      errorOf(() =>
        parseFeeObligation(
          obligation({ amount: '500.5', minor_unit_exponent: 0 }),
        ),
      ).code,
    ).toBe('MONEY.AMOUNT.INVALID');
  });

  it('FR-020 refuses a non-ISO currency code', () => {
    expect(
      errorOf(() => parseFeeObligation(obligation({ currency: 'kes' }))).code,
    ).toBe('MONEY.CURRENCY.INVALID');
  });

  it('FR-020 refuses to sum amounts in different currencies', () => {
    const kes = { amount: '500.00', currency: 'KES' };
    const usd = { amount: '4.00', currency: 'USD' };
    expect(errorOf(() => addSameCurrency(kes, usd)).code).toBe(
      'MONEY.CURRENCY.MISMATCH',
    );
  });

  it('FR-020 adds same-currency amounts exactly, with no floating-point drift', () => {
    expect(
      addSameCurrency(
        { amount: '0.10', currency: 'KES' },
        { amount: '0.20', currency: 'KES' },
      ),
    ).toEqual({ amount: '0.30', currency: 'KES' });
  });

  it('FR-020 never denies a protected right for an unpaid fee', () => {
    expect(
      decideAccessForRight({
        protected_right: true,
        fee_status: 'outstanding',
      }),
    ).toEqual({ access: 'granted', fee_status: 'outstanding' });
  });

  it('FR-020 may hold an unprotected service for an outstanding fee', () => {
    expect(
      decideAccessForRight({
        protected_right: false,
        fee_status: 'outstanding',
      }).access,
    ).toBe('held');
  });
});
