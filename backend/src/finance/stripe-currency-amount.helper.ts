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
export function stripeCurrencyExponent(
  currency: string,
): StripeCurrencyExponent {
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

/**
 * Money reaches this helper in three shapes and only one of them is a string:
 * a JSON-decoded `@db.Decimal` (string), a Prisma `Decimal` instance (object
 * with an exact toString), and a plain `number` from DTO bodies — which is how
 * `PaymentsGatewayService.stripeRefund` calls it via `dto.amount`. The
 * parameter was typed `string`, so a number reached `.trim()` and threw
 * `TypeError: amount.trim is not a function` inside the refund path, failing 28
 * tests across the finance suites.
 *
 * Normalising rather than widening the crash keeps the guarantee that matters:
 * anything that is not an EXACT major-unit representation still returns null.
 * A float that cannot represent its decimal exactly (0.30000000000000004)
 * stringifies to more fraction digits than the currency accepts and is
 * rejected here, so this stays fail-closed rather than silently rounding money.
 */
function normalizeAmountText(amount: unknown): string | null {
  if (typeof amount === 'string') return amount.trim();
  if (typeof amount === 'number') {
    return Number.isFinite(amount) ? String(amount) : null;
  }
  if (amount !== null && typeof amount === 'object') {
    // A Prisma Decimal carries its OWN toString that renders the exact value.
    // A plain object inherits Object.prototype.toString and would stringify to
    // '[object Object]', so exclude it by identity BEFORE calling rather than
    // by inspecting the result afterwards.
    const candidate = amount as { toString?: () => string };
    if (
      typeof candidate.toString === 'function' &&
      candidate.toString !== Object.prototype.toString
    ) {
      const text = candidate.toString().trim();
      return text.length > 0 ? text : null;
    }
  }
  return null;
}

function exactMajorUnitParts(
  amount: unknown,
  currency: string,
): { whole: string; fraction: string; majorUnit: string } | null {
  const text = normalizeAmountText(amount);
  if (text === null) return null;
  const match = /^(\d+)(?:\.(\d+))?$/.exec(text);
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
  amount: string | number | { toString(): string },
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
  const providerMinorUnits = BigInt(integerText || '0');
  if (providerMinorUnits > BigInt(Number.MAX_SAFE_INTEGER)) return null;
  return Number(providerMinorUnits); // justified: exact bounded integer in Stripe's provider-native minor unit.
}

/**
 * Build one lossless Stripe/local amount pair. The ledger side remains an exact
 * Decimal string; the provider side is an integer in Stripe's API exponent.
 */
export function exactStripeChargeAmount(
  amount: string | number | { toString(): string },
  currency: string,
): { minorUnit: number; majorUnit: string } | null {
  const parts = exactMajorUnitParts(amount, currency);
  if (!parts || (BigInt(parts.whole || '0') === 0n && !parts.fraction))
    return null;
  const minorUnit = toStripeMinorUnit(amount, currency);
  if (minorUnit === null || minorUnit <= 0) return null;
  return { minorUnit, majorUnit: parts.majorUnit };
}

/** Convert an authenticated Stripe integer back into exact 2dp ledger money. */
export function fromStripeMinorUnit(
  amount: unknown,
  currency: string,
): string | null {
  if (
    typeof amount !== 'number' ||
    !Number.isSafeInteger(amount) ||
    amount <= 0
  ) {
    return null;
  }
  const code = currency.toLowerCase();
  const exponent = stripeCurrencyExponent(code);
  let cents: bigint;
  if (exponent === 0) {
    cents = BigInt(amount) * 100n;
  } else if (exponent === 2) {
    if (
      STRIPE_WHOLE_ONLY_TWO_PLACE_CURRENCIES.has(code) &&
      amount % 100 !== 0
    ) {
      return null;
    }
    cents = BigInt(amount);
  } else {
    if (amount % 10 !== 0) return null;
    cents = BigInt(amount / 10);
  }
  const digits = cents.toString().padStart(3, '0');
  return `${digits.slice(0, -2)}.${digits.slice(-2)}`;
}
