import {
  feeLedgerMatchesSummary,
  resolveFeeAggregateCurrency,
  type FeeCurrencyResolution,
} from "@/lib/fee-currency";

/**
 * The unit a student statement's SUMMARY totals are in.
 *
 * `GET /finance/students/:id/statement` returns
 * `summary: { totalInvoiced, totalPaid, totalOutstanding }` with no currency
 * and no currency predicate — the aggregate spans whatever denominations the
 * student's invoices hold. So the unit has to be derived from the ledger rows,
 * and it is only safe to name one when the rows agree AND they add up to the
 * summary the server sent.
 *
 * This lived only inside buildStatementHTML. The on-screen StatementDialog,
 * built from the SAME payload on the same page, printed a literal `KES` over
 * all three totals — so the dialog and the document it generates stated
 * different units for identical numbers, and the dialog stated a unit the
 * downloadable version deliberately refuses to state.
 */
export const NON_OWING_STATUSES = new Set(["draft", "cancelled", "refunded"]);

interface LedgerRow {
  status: string;
  currency?: unknown;
  total_amount?: unknown;
  amount_paid?: unknown;
  paid_amount?: unknown;
}

interface StatementSummary {
  totalInvoiced: unknown;
  totalPaid: unknown;
  totalOutstanding: unknown;
}

export function resolveStatementSummaryCurrency(
  invoices: LedgerRow[],
  summary: StatementSummary,
): FeeCurrencyResolution {
  // Only the invoices that represent a real obligation feed the summary:
  // draft/cancelled/refunded rows keep a total_amount the server excluded.
  const owing = invoices.filter((invoice) => !NON_OWING_STATUSES.has(invoice.status));
  const hasCompleteLedger = feeLedgerMatchesSummary(owing, summary);
  return resolveFeeAggregateCurrency(owing, hasCompleteLedger);
}
