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

/** Render minor units back to the canonical two-decimal wire string. */
export function formatExactMoneyMinorUnits(minor: bigint): string {
  return `${minor / MINOR_SCALE}.${(minor % MINOR_SCALE).toString().padStart(2, '0')}`;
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
