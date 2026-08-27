/**
 * Exact decimal money on the wire (INV-MONEY-002).
 *
 * Every backend money field guarded by `@IsExactMoney`
 * (backend/src/common/exact-money.decorator.ts) accepts ONLY a string matching
 * /^(0|[1-9]\d*)(\.\d{1,2})?$/ — a JSON number is rejected outright. A float
 * also cannot represent every two-decimal value exactly, so a typed amount must
 * never round-trip through IEEE-754 on its way into a request body.
 *
 * The rules these helpers encode:
 *   - keep the user's typed text and validate it (never re-parse it to a float);
 *   - where a number is genuinely held, convert via `String(value)` — the
 *     shortest round-trip representation — and REFUSE anything not exactly
 *     representable with at most two decimals. `0.1 + 0.2` fails here instead of
 *     silently becoming "0.30";
 *   - sum in integer minor units, never with `+` over floats.
 */

/** The wire shape `@IsExactMoney` accepts. */
export const EXACT_MONEY_PATTERN = /^(?:0|[1-9]\d*)(?:\.\d{1,2})?$/;

const MINOR_SCALE = 100n;

/**
 * Minor units (cents) for a non-negative, exactly-representable money value,
 * or null when the value cannot be carried exactly.
 *
 * Numbers are inspected through their shortest round-trip string, so
 * `0.30000000000000004`, `1e-7`, `1e21`, NaN and Infinity all return null
 * rather than being silently rounded.
 */
export function exactMoneyMinorUnits(value: unknown): bigint | null {
  if (typeof value === 'number') {
    return Number.isFinite(value) ? exactMoneyMinorUnits(String(value)) : null;
  }
  if (typeof value !== 'string') return null;
  const match = /^(\d*)(?:\.(\d{0,2}))?$/.exec(value.trim());
  if (!match) return null;
  const whole = match[1] ?? '';
  const fraction = match[2] ?? '';
  if (whole === '' && fraction === '') return null;
  return (
    BigInt(whole || '0') * MINOR_SCALE + BigInt(fraction.padEnd(2, '0') || '0')
  );
}

/** Signed presentation money; write DTOs remain non-negative via `exactMoneyMinorUnits`. */
export function signedMoneyMinorUnits(value: unknown): bigint | null {
  if (typeof value === 'number') {
    return Number.isFinite(value) ? signedMoneyMinorUnits(String(value)) : null;
  }
  if (typeof value !== 'string') return null;
  const match = /^(-?)(\d*)(?:\.(\d{0,2}))?$/.exec(value.trim());
  if (!match) return null;
  const whole = match[2] ?? '';
  const fraction = match[3] ?? '';
  if (whole === '' && fraction === '') return null;
  const minor =
    BigInt(whole || '0') * MINOR_SCALE + BigInt(fraction.padEnd(2, '0') || '0');
  return match[1] === '-' ? -minor : minor;
}

/** Render minor units back to the canonical two-decimal wire string. */
export function formatExactMoneyMinorUnits(minor: bigint): string {
  const negative = minor < 0n;
  const absolute = negative ? -minor : minor;
  return `${negative ? '-' : ''}${absolute / MINOR_SCALE}.${(absolute % MINOR_SCALE)
    .toString()
    .padStart(2, '0')}`;
}

/** Exact subtraction for read-side balances; null means either operand is invalid. */
export function subtractExactMoney(left: unknown, right: unknown): string | null {
  const leftMinor = signedMoneyMinorUnits(left);
  const rightMinor = signedMoneyMinorUnits(right);
  return leftMinor === null || rightMinor === null
    ? null
    : formatExactMoneyMinorUnits(leftMinor - rightMinor);
}

/** Compare exact monetary values without an IEEE conversion. */
export function compareExactMoney(left: unknown, right: unknown): -1 | 0 | 1 | null {
  const leftMinor = signedMoneyMinorUnits(left);
  const rightMinor = signedMoneyMinorUnits(right);
  if (leftMinor === null || rightMinor === null) return null;
  return leftMinor < rightMinor ? -1 : leftMinor > rightMinor ? 1 : 0;
}

/** Negate an exact amount for display (for example, a discount line). */
export function negateExactMoney(value: unknown): string | null {
  const minor = signedMoneyMinorUnits(value);
  return minor === null ? null : formatExactMoneyMinorUnits(-minor);
}

/** Per-item average rounded to the nearest minor unit, never through a float. */
export function divideExactMoneyByInteger(value: unknown, divisor: number): string | null {
  const minor = signedMoneyMinorUnits(value);
  if (minor === null || !Number.isSafeInteger(divisor) || divisor <= 0) return null;
  const denominator = BigInt(divisor);
  const sign = minor < 0n ? -1n : 1n;
  const absolute = minor < 0n ? -minor : minor;
  const rounded = (absolute + denominator / 2n) / denominator;
  return formatExactMoneyMinorUnits(sign * rounded);
}

/** Multiply exact money by a safe integer without leaving minor units. */
export function multiplyExactMoneyByInteger(
  value: unknown,
  multiplier: number,
): string | null {
  const minor = signedMoneyMinorUnits(value);
  if (minor === null || !Number.isSafeInteger(multiplier)) return null;
  return formatExactMoneyMinorUnits(minor * BigInt(multiplier));
}

function exactDecimalRatio(value: unknown): { numerator: bigint; denominator: bigint } | null {
  if (typeof value === 'number') {
    return Number.isFinite(value) ? exactDecimalRatio(String(value)) : null;
  }
  if (typeof value !== 'string') return null;
  const match = /^(-?)(\d+)(?:\.(\d+))?$/.exec(value.trim());
  if (!match) return null;
  const fraction = match[3] ?? '';
  const denominator = 10n ** BigInt(fraction.length);
  const absolute = BigInt(`${match[2]}${fraction}`);
  return {
    numerator: match[1] === '-' ? -absolute : absolute,
    denominator,
  };
}

function scaledMinor(minor: bigint, numerator: bigint, denominator: bigint): string | null {
  if (denominator <= 0n) return null;
  const product = minor * numerator;
  const sign = product < 0n ? -1n : 1n;
  const absolute = product < 0n ? -product : product;
  return formatExactMoneyMinorUnits(sign * ((absolute + denominator / 2n) / denominator));
}

/** Multiply money by an exact decimal ratio and round once to the nearest minor unit. */
export function multiplyExactMoneyByDecimal(
  value: unknown,
  multiplier: unknown,
): string | null {
  const minor = signedMoneyMinorUnits(value);
  const ratio = exactDecimalRatio(multiplier);
  return minor === null || ratio === null
    ? null
    : scaledMinor(minor, ratio.numerator, ratio.denominator);
}

/** Convert money by an exact decimal numerator/denominator FX ratio. */
export function scaleExactMoneyByRatio(
  value: unknown,
  numerator: unknown,
  denominator: unknown,
): string | null {
  const minor = signedMoneyMinorUnits(value);
  const top = exactDecimalRatio(numerator);
  const bottom = exactDecimalRatio(denominator);
  if (minor === null || top === null || bottom === null || bottom.numerator <= 0n) return null;
  return scaledMinor(
    minor,
    top.numerator * bottom.denominator,
    top.denominator * bottom.numerator,
  );
}

/** Apply a percentage discount without constructing a binary-float money value. */
export function discountExactMoneyByPercent(
  value: unknown,
  percent: unknown,
): string | null {
  const ratio = exactDecimalRatio(percent);
  if (ratio === null) return null;
  const hundred = ratio.denominator * 100n;
  if (ratio.numerator < 0n || ratio.numerator > hundred) return null;
  const minor = signedMoneyMinorUnits(value);
  return minor === null
    ? null
    : scaledMinor(minor, hundred - ratio.numerator, hundred);
}

/**
 * Final presentation-only conversion for Intl/chart libraries.
 * Arithmetic and reconciliation must happen before this boundary in bigint.
 */
export function exactMoneyDisplayNumber(value: unknown): number | null {
  const minor = signedMoneyMinorUnits(value);
  if (minor === null || minor > BigInt(Number.MAX_SAFE_INTEGER) || minor < BigInt(Number.MIN_SAFE_INTEGER)) {
    return null;
  }
  return Number(minor) / Number(MINOR_SCALE); // justified: safe-integer presentation boundary only
}

/**
 * Read-only percentage derived from two exact money values.
 * The result is rounded to two percentage decimals; no monetary value leaves
 * bigint minor units, and the returned number is a dimensionless UI metric.
 */
export function exactMoneyRatioPercent(
  numerator: unknown,
  denominator: unknown,
): number | null {
  const numeratorMinor = signedMoneyMinorUnits(numerator);
  const denominatorMinor = signedMoneyMinorUnits(denominator);
  if (numeratorMinor === null || denominatorMinor === null || denominatorMinor === 0n) {
    return null;
  }
  const sign = numeratorMinor < 0n !== denominatorMinor < 0n ? -1n : 1n;
  const absoluteNumerator = numeratorMinor < 0n ? -numeratorMinor : numeratorMinor;
  const absoluteDenominator = denominatorMinor < 0n ? -denominatorMinor : denominatorMinor;
  const hundredthsOfPercent =
    (absoluteNumerator * 10_000n + absoluteDenominator / 2n) /
    absoluteDenominator;
  const signedHundredths = sign * hundredthsOfPercent;
  if (signedHundredths > BigInt(Number.MAX_SAFE_INTEGER) || signedHundredths < BigInt(Number.MIN_SAFE_INTEGER)) return null;
  return Number(signedHundredths) / 100; // justified: safe-integer dimensionless percentage is the final UI boundary
}

/** Canonical wire string, or null when the value is not exactly representable. */
export function normalizeExactMoney(value: unknown): string | null {
  const minor = exactMoneyMinorUnits(value);
  return minor === null ? null : formatExactMoneyMinorUnits(minor);
}

/** True when the value can be carried exactly as wire money. */
export function isExactMoney(value: unknown): boolean {
  return exactMoneyMinorUnits(value) !== null;
}

/** True when the value is exact AND at least `minimum` (an exact decimal). */
export function isExactMoneyAtLeast(value: unknown, minimum: string): boolean {
  const minor = exactMoneyMinorUnits(value);
  const floor = exactMoneyMinorUnits(minimum);
  return minor !== null && floor !== null && minor >= floor;
}

/** True when the value is exact and within [minimum, maximum] inclusive. */
export function isExactMoneyInRange(
  value: unknown,
  minimum: string,
  maximum: string,
): boolean {
  const minor = exactMoneyMinorUnits(value);
  const floor = exactMoneyMinorUnits(minimum);
  const ceiling = exactMoneyMinorUnits(maximum);
  return (
    minor !== null &&
    floor !== null &&
    ceiling !== null &&
    minor >= floor &&
    minor <= ceiling
  );
}

export class InexactMoneyError extends Error {
  constructor(readonly field: string) {
    super(
      `${field} must be an exact amount with at most 2 decimal places (received a value that cannot be sent exactly)`,
    );
    this.name = 'InexactMoneyError';
  }
}

/**
 * Convert to the wire string, THROWING rather than shipping a rounded amount.
 * Use at the API boundary so an inexact value fails loudly at the client
 * instead of arriving at the backend as a silently-rounded ledger entry.
 */
export function toExactMoneyString(value: unknown, field = 'amount'): string {
  const normalized = normalizeExactMoney(value);
  if (normalized === null) throw new InexactMoneyError(field);
  return normalized;
}

/** Same as `toExactMoneyString`, but passes `undefined`/`null` straight through. */
export function toOptionalExactMoneyString(
  value: unknown,
  field = 'amount',
): string | undefined {
  if (value === undefined || value === null || value === '') return undefined;
  return toExactMoneyString(value, field);
}

/** Exact total — never `values.reduce((sum, v) => sum + v, 0)` over floats. */
export function sumExactMoney(
  values: readonly unknown[],
  field = 'amount',
): string {
  let total = 0n;
  for (const value of values) {
    const minor = exactMoneyMinorUnits(value);
    if (minor === null) throw new InexactMoneyError(field);
    total += minor;
  }
  return formatExactMoneyMinorUnits(total);
}
