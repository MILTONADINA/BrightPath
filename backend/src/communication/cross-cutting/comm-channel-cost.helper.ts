import { Prisma } from '@prisma/client';

/**
 * features/feature-09 FR-026 (BP-GLOBAL-AC-006) and FR-013: channel cost is held as an
 * exact integer count of the currency's minor units plus its ISO 4217 code, as a
 * Decimal, never a float. A cost whose precision is finer than the currency's minor
 * unit, or whose currency is not a resolvable ISO 4217 code, is not exact: it is
 * recorded as unverified (null) rather than rounded. Amounts in different currencies
 * are never added; totals are kept per currency.
 */

export interface ExactCost {
  minor: Prisma.Decimal;
  currency: string;
}

const CURRENCY_PATTERN = /^[A-Z]{3}$/;
const AMOUNT_PATTERN = /^-?\d{1,15}(\.\d{1,12})?$/;

export const COST_CURRENCY_MISMATCH = 'COMM_COST_CURRENCY_MISMATCH';

/** ISO 4217 minor-unit exponent for `currency`, or null when not resolvable. */
export function minorUnitExponent(currency: string): number | null {
  if (!CURRENCY_PATTERN.test(currency)) return null;
  const supported = (
    Intl as unknown as { supportedValuesOf?: (key: string) => string[] }
  ).supportedValuesOf;
  if (supported && !supported('currency').includes(currency)) return null;
  try {
    const digits = new Intl.NumberFormat('en', {
      style: 'currency',
      currency,
    }).resolvedOptions().maximumFractionDigits;
    return typeof digits === 'number' && digits >= 0 && digits <= 4
      ? digits
      : null;
  } catch {
    return null;
  }
}

/** Exact minor units for a major-unit decimal string, or null when not exact. */
export function toExactMinorUnits(
  amount: string,
  currency: string,
): ExactCost | null {
  const exponent = minorUnitExponent(currency);
  if (exponent === null || !AMOUNT_PATTERN.test(amount)) return null;
  const minor = new Prisma.Decimal(amount).mul(
    new Prisma.Decimal(10).pow(exponent),
  );
  if (!minor.isInteger() || minor.isNegative()) return null;
  return { minor, currency };
}

/**
 * Parses a provider cost report such as "KES 0.8000" or "0.80 KES". Returns null for
 * an absent, malformed, inexact or zero-currency report: the cost is then unverified,
 * never guessed.
 */
export function parseProviderCost(
  raw: string | undefined | null,
): ExactCost | null {
  if (typeof raw !== 'string') return null;
  const parts = raw.trim().split(/\s+/);
  if (parts.length !== 2) return null;
  const [first, second] = parts;
  if (CURRENCY_PATTERN.test(first)) return toExactMinorUnits(second, first);
  if (CURRENCY_PATTERN.test(second)) return toExactMinorUnits(first, second);
  return null;
}

/** Adds two exact costs; refuses (throws) when their currencies differ. */
export function addExactCost(a: ExactCost, b: ExactCost): ExactCost {
  if (a.currency !== b.currency) throw new Error(COST_CURRENCY_MISMATCH);
  return { minor: a.minor.add(b.minor), currency: a.currency };
}

/** Per-currency totals. Rows without a verified cost are counted separately. */
export function totalsByCurrency(
  rows: ReadonlyArray<{
    cost_minor: Prisma.Decimal | string | null;
    cost_currency: string | null;
  }>,
): { totals: Map<string, Prisma.Decimal>; unverified: number } {
  const totals = new Map<string, Prisma.Decimal>();
  let unverified = 0;
  for (const row of rows) {
    if (row.cost_minor === null || row.cost_currency === null) {
      unverified += 1;
      continue;
    }
    const current = totals.get(row.cost_currency) ?? new Prisma.Decimal(0);
    totals.set(
      row.cost_currency,
      current.add(new Prisma.Decimal(row.cost_minor)),
    );
  }
  return { totals, unverified };
}

/**
 * True when `cost` fits the remaining exact budget in the same currency. A budget in
 * another currency never admits the cost (no conversion is ever performed).
 */
export function costFitsBudget(
  cost: ExactCost,
  remaining: ExactCost | null,
): boolean {
  if (!remaining || remaining.currency !== cost.currency) return false;
  return cost.minor.lte(remaining.minor);
}
