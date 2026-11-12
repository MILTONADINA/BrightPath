import { explicitCurrencyOrNull } from './currency-default';
import { Prisma } from '@prisma/client';

/**
 * Folds the by-term invoice groupBy into display totals AND the ledger currency.
 *
 * The report used to return amounts with no currency at all, so the portal's
 * FinancialReportCard formatted every figure as `Intl.NumberFormat("en-US",
 * {currency:"USD"})` — a KES 250,000 term bill rendered as "$250,000.00" to a
 * Kenyan bursar. `invoices.currency` is `String? @default("KES")`
 * (schema.prisma model invoices) — the SCHOOL ledger default, distinct from
 * `subscription_invoices.currency`/`credit_notes.currency`, which default USD
 * because platform billing really is USD. Sending the currency with the numbers
 * is what makes the portal's formatting correct rather than coincidental.
 *
 * FR-009: a NULL or unsupported currency is UNRESOLVED. It forms its own
 * bucket (`currency: null`) and is never folded into KES or any other unit, so
 * it can never be summed with money in a real currency. A report whose only
 * bucket is unresolved returns null scalar totals rather than a unit-less sum.
 *
 * Money remains Decimal during the fold and crosses the API boundary only as
 * fixed-decimal strings. The currency is derived in the same pass so no caller
 * can pair an exact scalar with the wrong unit.
 */
export interface LedgerGroup {
  status: string | null;
  currency?: string | null;
  _sum: { total_amount: unknown; amount_paid: unknown };
  _count: { _all: number };
}

export interface LedgerFold {
  totalExpected: string | null;
  totalCollected: string | null;
  totalOutstanding: string | null;
  paidCount: number;
  pendingCount: number;
  overdueCount: number;
  /** The ledger currency these totals are denominated in. */
  currency: string | null;
  /**
   * True when the term's invoices span MORE than one currency. The totals are a
   * plain sum, so mixing currencies makes them meaningless (KES 1000 + USD 10
   * is not 1010 of anything). The portal must not present a single-currency
   * total when this is set — surfacing the condition beats silently emitting a
   * wrong number, and the alternative (returning per-currency buckets) changes
   * a contract every caller of this report already depends on.
   */
  mixedCurrency: boolean;
  /**
   * Percentage collected, as a fixed-2 STRING (the portal renders
   * `{collectionRate}% collection rate` and exports it verbatim). The endpoint
   * never sent this field at all, so both the card and the Excel export
   * rendered the literal text "undefined%".
   */
  collectionRate: string | null;
  currencyTotals: Array<{
    /** null = rows with no recorded currency (unresolved; never merged). */
    currency: string | null;
    totalExpected: string;
    totalCollected: string;
    totalOutstanding: string;
    collectionRate: string;
  }>;
}

/** One invoice row as the by-term report presents it. */
export interface ReportInvoiceRow {
  id: string;
  invoice_number: string | null;
  total_amount: unknown;
  amount_paid: unknown;
  currency?: string | null;
  status: string | null;
  due_date: Date;
  students: {
    first_name: string | null;
    last_name: string | null;
    admission_number: string | null;
  } | null;
}

/**
 * Projects an invoice into the report's display row.
 *
 * `due_date` is `DateTime @db.Date` on model invoices — a CALENDAR DAY, not an
 * instant. It is emitted as YYYY-MM-DD so the client compares days; handing a
 * client a UTC-midnight Date and letting it run `new Date(due) < new Date()`
 * marks an invoice overdue for the whole of its own due date. The field was
 * not selected or sent at all before, so the portal's overdue fallback was
 * dead code and its export printed "N/A" in every Due Date cell.
 */
export function toReportRow(inv: ReportInvoiceRow) {
  return {
    id: inv.id,
    invoice_number: inv.invoice_number,
    total_amount: new Prisma.Decimal(
      (inv.total_amount ?? 0) as Prisma.Decimal.Value,
    ).toFixed(2),
    amount_paid: new Prisma.Decimal(
      (inv.amount_paid ?? 0) as Prisma.Decimal.Value,
    ).toFixed(2),
    currency: explicitCurrencyOrNull(inv.currency),
    status: inv.status,
    due_date: inv.due_date.toISOString().slice(0, 10),
    student_name: inv.students
      ? `${inv.students.first_name} ${inv.students.last_name}`
      : '',
    admission_number: inv.students?.admission_number ?? '',
  };
}

export function foldLedgerGroups(
  groups: LedgerGroup[],
  emptyCurrency: string | null = null,
): LedgerFold {
  const totals = new Map<
    string | null,
    { expected: Prisma.Decimal; collected: Prisma.Decimal }
  >();
  let paidCount = 0;
  let pendingCount = 0;
  let overdueCount = 0;

  for (const g of groups) {
    const currency = explicitCurrencyOrNull(g.currency);
    const current = totals.get(currency) ?? {
      expected: new Prisma.Decimal(0),
      collected: new Prisma.Decimal(0),
    };
    current.expected = current.expected.plus(
      new Prisma.Decimal((g._sum.total_amount ?? 0) as Prisma.Decimal.Value),
    );
    current.collected = current.collected.plus(
      new Prisma.Decimal((g._sum.amount_paid ?? 0) as Prisma.Decimal.Value),
    );
    if (g._count._all > 0) totals.set(currency, current);
    if (g.status === 'paid') paidCount += g._count._all;
    else if (g.status === 'overdue') overdueCount += g._count._all;
    else pendingCount += g._count._all;
    // Only count a currency that actually carries rows — a groupBy bucket with
    // _count 0 cannot occur, but a defensive skip keeps an empty term from
    // reporting a currency it has no invoices in.
  }

  const currencyTotals = [...totals.entries()]
    .sort(([a], [b]) =>
      a === b ? 0 : a === null ? 1 : b === null ? -1 : a.localeCompare(b),
    )
    .map(([currency, value]) => ({
      currency,
      totalExpected: value.expected.toFixed(2),
      totalCollected: value.collected.toFixed(2),
      totalOutstanding: value.expected.minus(value.collected).toFixed(2),
      collectionRate: value.expected.greaterThan(0)
        ? value.collected.dividedBy(value.expected).times(100).toFixed(1)
        : '0.0',
    }));
  const single =
    currencyTotals.length === 1 && currencyTotals[0].currency !== null
      ? currencyTotals[0]
      : null;
  const isEmpty = currencyTotals.length === 0;

  return {
    totalExpected: isEmpty ? '0.00' : (single?.totalExpected ?? null),
    totalCollected: isEmpty ? '0.00' : (single?.totalCollected ?? null),
    totalOutstanding: isEmpty ? '0.00' : (single?.totalOutstanding ?? null),
    paidCount,
    pendingCount,
    overdueCount,
    // An empty term has no invoices and therefore no currency of its own; the
    // configured scope currency is reported when one exists, else null.
    currency: isEmpty ? emptyCurrency : (single?.currency ?? null),
    mixedCurrency: currencyTotals.length > 1,
    // Guard the zero denominator explicitly: a term with nothing billed has
    // collected 0 of 0, which is "0.0%" collected, not NaN%.
    collectionRate: isEmpty ? '0.0' : (single?.collectionRate ?? null),
    currencyTotals,
  };
}
