import { formatFeeAggregate, resolveNamedFeeCurrency } from "@/lib/fee-currency";

/**
 * One totals row per currency, exactly as the server named it (FR-033).
 *
 * `GET /finance/students/:id/statement` returns `summary.byCurrency`, one row
 * per ISO code. Scalar totals are present only when exactly one currency
 * exists, so a mixed-currency statement is shown as per-currency rows and
 * never as a sum. Nothing here converts or merges denominations.
 */
export interface StatementCurrencyRow {
  currency: string;
  totalInvoiced: string;
  totalPaid: string;
  totalOutstanding: string;
}

export interface StatementCurrencyLine {
  currency: string;
  invoiced: string;
  paid: string;
  outstanding: string;
  outstandingIsOwed: boolean;
}

/** Format each currency's totals in that currency's own unit. */
export function statementCurrencyLines(
  rows: StatementCurrencyRow[] | null | undefined,
): StatementCurrencyLine[] {
  return (rows ?? []).map((row) => {
    const resolution = resolveNamedFeeCurrency(row.currency);
    return {
      currency: row.currency,
      invoiced: formatFeeAggregate(row.totalInvoiced, resolution),
      paid: formatFeeAggregate(row.totalPaid, resolution),
      outstanding: formatFeeAggregate(row.totalOutstanding, resolution),
      outstandingIsOwed: row.totalOutstanding !== "0.00",
    };
  });
}
