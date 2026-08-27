/** Shared exact-decimal/date helpers for the platform revenue services. */

import { Prisma } from '@prisma/client';

/** First day of the month `offset` months from `base` (offset may be negative). */
export function monthStart(base: Date, offset: number): Date {
  return new Date(base.getFullYear(), base.getMonth() + offset, 1);
}

/** `YYYY-MM` bucket key for a date. */
export function monthKey(d: Date): string {
  const date = d instanceof Date ? d : new Date(d);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
}

/** ISO-8601 string for a date, or `''` for null/undefined. */
export function toIso(d: Date | null | undefined): string {
  if (!d) return '';
  return d instanceof Date ? d.toISOString() : new Date(d).toISOString();
}

/** Decode a database/API decimal without routing it through IEEE-754. */
export function exactDecimal(value: unknown): Prisma.Decimal {
  if (value === null || value === undefined) return new Prisma.Decimal(0);
  if (
    !(value instanceof Prisma.Decimal) &&
    typeof value !== 'string' &&
    typeof value !== 'number' &&
    typeof value !== 'bigint'
  ) {
    throw new Error('Platform revenue contains malformed decimal data');
  }
  // Integer Numbers are exact up to MAX_SAFE_INTEGER (catalog counts/test
  // fixtures may legitimately arrive that way). Fractional Numbers are never
  // accepted: their decimal intent may already have been rounded by IEEE-754.
  if (
    typeof value === 'number' &&
    (!Number.isSafeInteger(value) || !Number.isFinite(value))
  ) {
    throw new Error('Platform revenue contains malformed decimal data');
  }
  if (typeof value === 'string' && value.trim() === '') {
    throw new Error('Platform revenue contains malformed decimal data');
  }
  try {
    const decimal =
      value instanceof Prisma.Decimal
        ? value
        : new Prisma.Decimal(
            typeof value === 'bigint' ? value.toString() : value,
          );
    if (!decimal.isFinite()) throw new Error();
    return decimal;
  } catch {
    throw new Error('Platform revenue contains malformed decimal data');
  }
}

/** Canonical fixed-scale money representation at a JSON boundary. */
export function fixedMoney(value: unknown): string {
  return exactDecimal(value)
    .toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP)
    .toFixed(2);
}

/** Exact sum retained as Decimal for downstream money arithmetic. */
export function sumExact(values: readonly unknown[]): Prisma.Decimal {
  return values.reduce<Prisma.Decimal>(
    (sum, value) => sum.plus(exactDecimal(value)),
    new Prisma.Decimal(0),
  );
}

/** `value` as a 2-decimal dimensionless percentage (0 when total ≤ 0). */
export function pct(value: unknown, total: unknown): number {
  const denominator = exactDecimal(total);
  if (denominator.lte(0)) return 0;
  return exactDecimal(value)
    .div(denominator)
    .times(100)
    .toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP)
    .toNumber(); // justified: dimensionless bounded percentage, not money.
}
