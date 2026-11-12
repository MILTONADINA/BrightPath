/**
 * BPB-LMS-QUIZ-MODEL exact-decimal arithmetic (FR-002, FR-003, US-71.2).
 *
 * Points and maximum scores travel as decimal strings and are compared as
 * scaled BigInt integers. No `Number`, `parseFloat` or floating-point
 * comparison is used anywhere, so 0.5 + 0.25 + 0.25 reconciles exactly to 1
 * and a total off by 0.0001 is refused.
 */

/** Storage scale of `numeric(14,4)` points and maximum scores. */
export const LMS_QUIZ_DECIMAL_SCALE = 4;

const SCALE_FACTOR = 10n ** BigInt(LMS_QUIZ_DECIMAL_SCALE);
const DECIMAL_PATTERN = /^(0|[1-9]\d{0,9})(?:\.(\d{1,4}))?$/;

/** The canonical wire pattern for a non-negative exact decimal (≤ 4 places). */
export const LMS_QUIZ_DECIMAL_REGEX = DECIMAL_PATTERN;

/**
 * Parse a non-negative decimal string into a scaled integer, or null when it
 * is not an exact decimal of at most four fractional digits.
 */
export function parseExactDecimal(value: unknown): bigint | null {
  if (typeof value !== 'string') return null;
  const match = DECIMAL_PATTERN.exec(value);
  if (!match) return null;
  const fraction = (match[2] ?? '').padEnd(LMS_QUIZ_DECIMAL_SCALE, '0');
  return BigInt(match[1]) * SCALE_FACTOR + BigInt(fraction || '0');
}

/** Render a scaled integer back to its canonical decimal string. */
export function formatExactDecimal(scaled: bigint): string {
  const negative = scaled < 0n;
  const abs = negative ? -scaled : scaled;
  const whole = abs / SCALE_FACTOR;
  const fraction = (abs % SCALE_FACTOR)
    .toString()
    .padStart(LMS_QUIZ_DECIMAL_SCALE, '0')
    .replace(/0+$/, '');
  const text = fraction ? `${whole}.${fraction}` : `${whole}`;
  return negative ? `-${text}` : text;
}

/** Number of fractional digits a decimal string carries (null if invalid). */
export function decimalPlaces(value: string): number | null {
  const match = DECIMAL_PATTERN.exec(value);
  if (!match) return null;
  return (match[2] ?? '').length;
}

/** Exact sum of decimal strings; null when any component is not exact. */
export function sumExactDecimals(values: readonly string[]): bigint | null {
  let total = 0n;
  for (const value of values) {
    const parsed = parseExactDecimal(value);
    if (parsed === null) return null;
    total += parsed;
  }
  return total;
}

/** Convert a Prisma Decimal (or its string form) to a canonical string. */
export function decimalToWire(value: { toString(): string } | string): string {
  const text = typeof value === 'string' ? value : value.toString();
  const parsed = parseExactDecimal(normalizeStoredDecimal(text));
  return parsed === null ? text : formatExactDecimal(parsed);
}

/** Trim the trailing zeros Postgres numeric(14,4) renders ("10.0000"). */
function normalizeStoredDecimal(text: string): string {
  if (!text.includes('.')) return text;
  const trimmed = text.replace(/0+$/, '').replace(/\.$/, '');
  return trimmed === '' ? '0' : trimmed;
}
