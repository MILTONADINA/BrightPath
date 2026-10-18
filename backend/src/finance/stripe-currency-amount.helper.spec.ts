import {
  exactStripeChargeAmount,
  fromStripeMinorUnit,
  stripeCurrencyExponent,
  toStripeMinorUnit,
} from './stripe-currency-amount.helper';

/**
 * Money reaches this helper in three shapes and only one is a string: a
 * JSON-decoded @db.Decimal (string), a Prisma Decimal instance (object with an
 * exact toString), and a plain number from a DTO body — which is how
 * PaymentsGatewayService.stripeRefund calls it. The parameter was typed
 * `string`, so a number reached `.trim()` and threw, breaking 28 tests across
 * the finance suites.
 *
 * Normalising must not become rounding: anything that cannot be represented
 * exactly in the currency's accepted precision still has to be REFUSED, so a
 * float that lost precision upstream can never be silently charged.
 */
describe('stripe amount normalisation', () => {
  it('accepts an exact decimal string', () => {
    expect(toStripeMinorUnit('1500.50', 'kes')).toBe(150050);
  });

  it('accepts a plain number, which is how the refund DTO supplies it', () => {
    expect(toStripeMinorUnit(1500.5, 'kes')).toBe(150050);
    expect(toStripeMinorUnit(100, 'usd')).toBe(10000);
  });

  it('accepts a Decimal-like object via its own exact toString', () => {
    const decimal = { toString: () => '9.99' };
    expect(toStripeMinorUnit(decimal, 'eur')).toBe(999);
  });

  it('REFUSES a plain object rather than charging "[object Object]"', () => {
    // Object.prototype.toString would stringify to '[object Object]'; the guard
    // excludes it by identity before calling, not by inspecting the result.
    expect(toStripeMinorUnit({} as { toString(): string }, 'usd')).toBeNull();
  });

  it('REFUSES a float that cannot be represented exactly, instead of rounding it', () => {
    // 0.1 + 0.2 === 0.30000000000000004 — more fraction digits than USD accepts.
    expect(toStripeMinorUnit(0.1 + 0.2, 'usd')).toBeNull();
  });

  it.each([Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY])(
    'REFUSES the non-finite number %p',
    (value) => {
      expect(toStripeMinorUnit(value, 'usd')).toBeNull();
    },
  );

  it('REFUSES a negative amount', () => {
    expect(toStripeMinorUnit(-5, 'usd')).toBeNull();
    expect(toStripeMinorUnit('-5.00', 'usd')).toBeNull();
  });

  it('REFUSES an object whose toString yields nothing usable', () => {
    expect(toStripeMinorUnit({ toString: () => '   ' }, 'usd')).toBeNull();
  });

  it('tolerates surrounding whitespace on a string', () => {
    expect(toStripeMinorUnit('  25.00  ', 'usd')).toBe(2500);
  });

  it('refuses more fraction digits than the currency accepts', () => {
    expect(toStripeMinorUnit('1.234', 'usd')).toBeNull();
    // JPY is zero-decimal for Stripe charges: any fraction is inexact.
    expect(toStripeMinorUnit('100.5', 'jpy')).toBeNull();
    expect(toStripeMinorUnit('100', 'jpy')).toBe(100);
  });

  it('exposes the Stripe charge exponent, which is not always the ISO one', () => {
    expect(stripeCurrencyExponent('jpy')).toBe(0);
    expect(stripeCurrencyExponent('kes')).toBe(2);
    expect(stripeCurrencyExponent('KES')).toBe(2);
  });

  it('rejects a zero charge through exactStripeChargeAmount', () => {
    expect(exactStripeChargeAmount('0', 'usd')).toBeNull();
    expect(exactStripeChargeAmount(0, 'usd')).toBeNull();
  });

  it('returns both representations for a valid charge', () => {
    expect(exactStripeChargeAmount('12.34', 'usd')).toEqual({
      minorUnit: 1234,
      majorUnit: '12.34',
    });
  });

  it('decodes authenticated provider integers at every Stripe exponent', () => {
    expect(fromStripeMinorUnit(1234, 'usd')).toBe('12.34');
    expect(fromStripeMinorUnit(1234, 'jpy')).toBe('1234.00');
    expect(fromStripeMinorUnit(12340, 'bhd')).toBe('12.34');
  });

  it('rejects provider values that cannot be represented exactly in the ledger', () => {
    expect(fromStripeMinorUnit(0, 'usd')).toBeNull();
    expect(fromStripeMinorUnit(Number.MAX_SAFE_INTEGER + 1, 'usd')).toBeNull();
    expect(fromStripeMinorUnit(101, 'ugx')).toBeNull();
    expect(fromStripeMinorUnit(12341, 'bhd')).toBeNull();
  });
});
