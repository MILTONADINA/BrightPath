import { Prisma } from '@prisma/client';
import type { PageConsistency } from './page-consistency.helper';

/**
 * Feature 37 FR-010 (BP-PAGE-COMPLETENESS-001): a total states its full
 * authoritative cohort, its currency and its as-of version. Amounts are summed
 * with Decimal per ISO currency and are never converted or added across
 * currencies. A page sum is never presented as a global total.
 */
export interface MoneyRow {
  currency: string;
  amount: Prisma.Decimal | string | number;
}

export interface CurrencyTotal {
  currency: string;
  /** Decimal serialised as a string (never a float). */
  amount: string;
  row_count: number;
}

export interface CohortStatement {
  /** What the total describes, in words a reader can check. */
  cohort: string;
  as_of: string;
  /** Version of the source/rule the total was computed from, when known. */
  version: string | null;
  consistency: PageConsistency;
  /** O-52-3: only a SNAPSHOT total may claim completeness. */
  complete: boolean;
  totals: CurrencyTotal[];
  /** True when the authorized cohort has no rows ("no authorized records"). */
  empty: boolean;
}

const CURRENCY = /^[A-Z]{3}$/;

/** Sum per currency. A row without a valid ISO 4217 code is refused. */
export function totalsByCurrency(rows: MoneyRow[]): CurrencyTotal[] {
  const sums = new Map<string, { amount: Prisma.Decimal; count: number }>();
  for (const row of rows) {
    if (!CURRENCY.test(row.currency)) {
      throw new Error('Cannot total a row without an ISO 4217 currency code');
    }
    const prior = sums.get(row.currency) ?? {
      amount: new Prisma.Decimal(0),
      count: 0,
    };
    sums.set(row.currency, {
      amount: prior.amount.plus(new Prisma.Decimal(row.amount)),
      count: prior.count + 1,
    });
  }
  return [...sums.entries()]
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    .map(([currency, s]) => ({
      currency,
      amount: s.amount.toFixed(),
      row_count: s.count,
    }));
}

/**
 * State a total with its cohort, as-of and consistency. A LIVE_KEYSET or
 * STATIC_BOUNDED total never claims completeness (O-52-3), and an empty
 * cohort is reported as empty instead of as zero-valued totals.
 */
export function stateCohortTotals(params: {
  cohort: string;
  asOf: Date;
  version: string | null;
  consistency: PageConsistency;
  rows: MoneyRow[];
}): CohortStatement {
  const totals = totalsByCurrency(params.rows);
  return {
    cohort: params.cohort,
    as_of: params.asOf.toISOString(),
    version: params.version,
    consistency: params.consistency,
    complete: params.consistency === 'SNAPSHOT',
    totals,
    empty: totals.length === 0,
  };
}

/**
 * FR-010 parity: a filtered paginated view and its export for the same as-of
 * cohort must agree exactly per currency. Returns the currencies that differ
 * (empty when they agree); a currency present in one side only is a mismatch.
 */
export function currencyParityMismatches(
  view: CurrencyTotal[],
  exported: CurrencyTotal[],
): string[] {
  const index = (list: CurrencyTotal[]) =>
    new Map(list.map((t) => [t.currency, t]));
  const a = index(view);
  const b = index(exported);
  const currencies = new Set([...a.keys(), ...b.keys()]);
  const mismatched: string[] = [];
  for (const currency of currencies) {
    const left = a.get(currency);
    const right = b.get(currency);
    if (
      !left ||
      !right ||
      !new Prisma.Decimal(left.amount).equals(right.amount) ||
      left.row_count !== right.row_count
    ) {
      mismatched.push(currency);
    }
  }
  return mismatched.sort();
}
