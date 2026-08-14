const STRIPE_ZERO_DECIMAL_CHARGE_CURRENCIES = new Set([
  'bif',
  'clp',
  'djf',
  'gnf',
  'jpy',
  'kmf',
  'krw',
  'mga',
  'pyg',
  'rwf',
  'vnd',
  'vuv',
  'xaf',
  'xof',
  'xpf',
]);

const STRIPE_THREE_DECIMAL_CHARGE_CURRENCIES = new Set([
  'bhd',
  'jod',
  'kwd',
  'omr',
  'tnd',
]);

// Stripe retained two represented decimal places for these currencies after
// their ISO transition to zero-decimal. Charges/refunds must be x100, but the
// major-unit ledger amount must still be whole (the final two digits are 00).
const STRIPE_WHOLE_ONLY_TWO_PLACE_CURRENCIES = new Set(['isk', 'ugx']);

export type StripeCurrencyExponent = 0 | 2 | 3;

/** Stripe charge/refund API exponent, which intentionally differs from ISO. */
export function stripeCurrencyExponent(currency: string): StripeCurrencyExponent {
  const code = (currency || '').toLowerCase();
  if (STRIPE_ZERO_DECIMAL_CHARGE_CURRENCIES.has(code)) return 0;
  if (STRIPE_THREE_DECIMAL_CHARGE_CURRENCIES.has(code)) return 3;
  return 2;
}

function acceptedLedgerFractionDigits(currency: string): 0 | 2 {
  const code = (currency || '').toLowerCase();
  return stripeCurrencyExponent(code) === 0 ||
      STRIPE_WHOLE_ONLY_TWO_PLACE_CURRENCIES.has(code)
    ? 0
    : 2;
}

function exactMajorUnitParts(
  amount: number | string,
  currency: string,
): { whole: string; fraction: string; majorUnit: string } | null {
  if (typeof amount === 'number' && !Number.isFinite(amount)) return null;
  const match = /^(\d+)(?:\.(\d+))?$/.exec(String(amount).trim());
  if (!match) return null;
  const whole = match[1].replace(/^0+(?=\d)/, '');
  const fraction = (match[2] ?? '').replace(/0+$/, '');
  if (fraction.length > acceptedLedgerFractionDigits(currency)) return null;
  return {
    whole,
    fraction,
    majorUnit: fraction ? `${whole}.${fraction}` : whole,
  };
}

/** Convert an exact major-unit Decimal to Stripe's integer API representation. */
export function toStripeMinorUnit(
  amount: number | string,
  currency: string,
): number | null {
  const parts = exactMajorUnitParts(amount, currency);
  if (!parts) return null;
  const exponent = stripeCurrencyExponent(currency);
  const providerFraction = parts.fraction.padEnd(exponent, '0');
  const integerText = `${parts.whole}${providerFraction}`.replace(
    /^0+(?=\d)/,
    '',
  );
  const providerAmount = Number(BigInt(integerText || '0'));
  return Number.isSafeInteger(providerAmount) ? providerAmount : null;
}

/**
 * Build one lossless Stripe/local amount pair. The ledger side remains an exact
 * Decimal string; the provider side is an integer in Stripe's API exponent.
 */
export function exactStripeChargeAmount(
  amount: number | string,
  currency: string,
): { minorUnit: number; majorUnit: string } | null {
  const parts = exactMajorUnitParts(amount, currency);
  if (!parts || BigInt(parts.whole || '0') === 0n && !parts.fraction) return null;
  const minorUnit = toStripeMinorUnit(amount, currency);
  if (minorUnit === null || minorUnit <= 0) return null;
  return { minorUnit, majorUnit: parts.majorUnit };
}
