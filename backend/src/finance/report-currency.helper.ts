import { DEFAULT_CURRENCY } from './currency-default';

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
 * A NULL currency column means "the default" (the column is nullable and rows
 * predate the default), so it folds into DEFAULT_CURRENCY rather than forming
 * its own group.
 *
 * justified: the `number` totals below are NOT a new float-money representation
 * — they are this endpoint's existing response contract, moved verbatim out of
 * invoices-analytics.service.ts (which was at its 200-line cap) so the currency
 * could be derived in the same pass. Prisma returns `_sum` as Decimal; the
 * Number() conversion and round2 at the call site are unchanged from the code
 * this replaces. Money is still Decimal in the database and in every write
 * path; this is a read-only display projection at the API boundary.
 */
export interface LedgerGroup {
  status: string | null;
  currency?: string | null;
  _sum: { total_amount: unknown; amount_paid: unknown };
  _count: { _all: number };
}

export interface LedgerFold {
  totalExpected: number;
  totalCollected: number;
  paidCount: number;
  pendingCount: number;
  overdueCount: number;
  /** The ledger currency these totals are denominated in. */
  currency: string;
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
  collectionRate: string;
}

/** One invoice row as the by-term report presents it. */
export interface ReportInvoiceRow {
  id: string;
  invoice_number: string | null;
  total_amount: unknown;
  amount_paid: unknown;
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
    total_amount: Number(inv.total_amount ?? 0),
    amount_paid: Number(inv.amount_paid ?? 0),
    status: inv.status,
    due_date: inv.due_date.toISOString().slice(0, 10),
    student_name: inv.students
      ? `${inv.students.first_name} ${inv.students.last_name}`
      : '',
    admission_number: inv.students?.admission_number ?? '',
  };
}

export function foldLedgerGroups(groups: LedgerGroup[]): LedgerFold {
  const seen = new Set<string>();
  let totalExpected = 0;
  let totalCollected = 0;
  let paidCount = 0;
  let pendingCount = 0;
  let overdueCount = 0;

  for (const g of groups) {
    totalExpected += Number(g._sum.total_amount ?? 0);
    totalCollected += Number(g._sum.amount_paid ?? 0);
    if (g.status === 'paid') paidCount += g._count._all;
    else if (g.status === 'overdue') overdueCount += g._count._all;
    else pendingCount += g._count._all;
    // Only count a currency that actually carries rows — a groupBy bucket with
    // _count 0 cannot occur, but a defensive skip keeps an empty term from
    // reporting a currency it has no invoices in.
    if (g._count._all > 0) seen.add(g.currency || DEFAULT_CURRENCY);
  }

  return {
    totalExpected,
    totalCollected,
    paidCount,
    pendingCount,
    overdueCount,
    // An empty term has no invoices and therefore no currency of its own; the
    // school default is the honest answer, not "unknown".
    currency: seen.size === 0 ? DEFAULT_CURRENCY : [...seen].sort()[0],
    mixedCurrency: seen.size > 1,
    // Guard the zero denominator explicitly: a term with nothing billed has
    // collected 0 of 0, which is "0.0%" collected, not NaN%.
    collectionRate:
      totalExpected > 0
        ? ((totalCollected / totalExpected) * 100).toFixed(1)
        : '0.0',
  };
}
