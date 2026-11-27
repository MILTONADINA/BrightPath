/**
 * Exact database-money primitives for edge functions.
 *
 * PostgreSQL Decimal values cross PostgREST as strings. Keeping that spelling
 * in the type system prevents an edge function from accidentally doing IEEE
 * arithmetic before it has converted the value to integer minor units.
 */
export type DecimalMoneyString = string;

declare const providerIntegerBrand: unique symbol;

/** A provider-owned, validated non-negative integer (for example Stripe cents). */
export type ProviderInteger = number & {
  readonly [providerIntegerBrand]: "provider-integer";
};

/** Parse a Decimal(…,2) transport string to exact integer minor units. */
export function decimalMinorUnits(value: unknown): bigint | null {
  if (typeof value !== "string") return null;
  const match = /^([+-]?)(\d+)(?:\.(\d{1,2}))?$/.exec(value.trim());
  if (!match) return null;
  try {
    const absolute = BigInt(match[2]) * 100n +
      BigInt((match[3] ?? "").padEnd(2, "0"));
    return match[1] === "-" ? -absolute : absolute;
  } catch {
    return null;
  }
}

/** Render exact minor units as the canonical Decimal(…,2) wire spelling. */
export function decimalMoneyFromMinorUnits(
  value: bigint,
): DecimalMoneyString {
  const sign = value < 0n ? "-" : "";
  const absolute = value < 0n ? -value : value;
  return `${sign}${absolute / 100n}.${
    String(absolute % 100n).padStart(2, "0")
  }`;
}

/** Validate and canonicalize one Decimal(…,2) transport string. */
export function canonicalDecimalMoney(
  value: unknown,
): DecimalMoneyString | null {
  const minor = decimalMinorUnits(value);
  return minor === null ? null : decimalMoneyFromMinorUnits(minor);
}

/** Sum only exact Decimal transport strings; malformed input fails closed. */
export function sumDecimalMoney(
  values: ReadonlyArray<unknown>,
): DecimalMoneyString | null {
  let total = 0n;
  for (const value of values) {
    const minor = decimalMinorUnits(value);
    if (minor === null) return null;
    total += minor;
  }
  return decimalMoneyFromMinorUnits(total);
}

/** Subtract exact Decimal transport strings; malformed input fails closed. */
export function subtractDecimalMoney(
  minuend: unknown,
  subtrahends: ReadonlyArray<unknown>,
): DecimalMoneyString | null {
  const starting = decimalMinorUnits(minuend);
  if (starting === null) return null;
  let result = starting;
  for (const value of subtrahends) {
    const minor = decimalMinorUnits(value);
    if (minor === null) return null;
    result -= minor;
  }
  return decimalMoneyFromMinorUnits(result);
}

/** Validate a provider-native integer before it can enter provider arithmetic. */
export function providerInteger(value: unknown): ProviderInteger | null {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0
    ? value as ProviderInteger
    : null;
}

/** Convert an exact Decimal to a positive whole-unit provider number. */
export function positiveWholeProviderUnits(
  value: DecimalMoneyString,
): ProviderInteger | null {
  const minor = decimalMinorUnits(value);
  if (minor === null || minor <= 0n || minor % 100n !== 0n) return null;
  const units = minor / 100n;
  if (units > BigInt(Number.MAX_SAFE_INTEGER)) return null;
  return Number(units) as ProviderInteger; // justified: provider SDK boundary after the exact BigInt safe-integer guard above.
}

/** Negate an exact Decimal without passing through a JavaScript number. */
export function signedDecimalMoney(
  value: DecimalMoneyString,
  sign: 1 | -1,
): DecimalMoneyString | null {
  const minor = decimalMinorUnits(value);
  if (minor === null || minor <= 0n) return null;
  return decimalMoneyFromMinorUnits(sign === 1 ? minor : -minor);
}
