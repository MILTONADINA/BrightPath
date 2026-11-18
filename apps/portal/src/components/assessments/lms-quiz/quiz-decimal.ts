/**
 * Exact decimal arithmetic for quiz points (feature 71, FR-003). Values are the
 * backend's wire strings (at most 10 integer and 4 fractional digits); they
 * are scaled to BigInt units of 1/10^4, so no floating-point value is ever
 * produced or compared.
 */
export const QUIZ_DECIMAL_PATTERN = /^(0|[1-9]\d{0,9})(?:\.(\d{1,4}))?$/;
const SCALE = 4;
const FACTOR = BigInt(10) ** BigInt(SCALE);

export function isQuizDecimal(value: string): boolean {
  return QUIZ_DECIMAL_PATTERN.test(value);
}

/** Scaled units, or null when the string is not an exact decimal. */
export function toUnits(value: string): bigint | null {
  const match = QUIZ_DECIMAL_PATTERN.exec(value);
  if (!match) return null;
  const fraction = (match[2] ?? '').padEnd(SCALE, '0');
  return BigInt(match[1]) * FACTOR + BigInt(fraction || '0');
}

/** Canonical string without trailing fractional zeros. */
export function fromUnits(units: bigint): string {
  const whole = units / FACTOR;
  const fraction = (units % FACTOR).toString().padStart(SCALE, '0').replace(/0+$/, '');
  return fraction ? `${whole}.${fraction}` : whole.toString();
}

/** Sum of exact decimals; null when any part is not an exact decimal. */
export function sumDecimals(values: readonly string[]): string | null {
  let total = BigInt(0);
  for (const value of values) {
    const units = toUnits(value);
    if (units === null) return null;
    total += units;
  }
  return fromUnits(total);
}

/** -1, 0 or 1; null when either side is not an exact decimal. */
export function compareDecimals(a: string, b: string): -1 | 0 | 1 | null {
  const x = toUnits(a);
  const y = toUnits(b);
  if (x === null || y === null) return null;
  return x === y ? 0 : x < y ? -1 : 1;
}

/** Number of fractional digits written. */
export function fractionDigits(value: string): number {
  const match = QUIZ_DECIMAL_PATTERN.exec(value);
  return match?.[2]?.length ?? 0;
}
