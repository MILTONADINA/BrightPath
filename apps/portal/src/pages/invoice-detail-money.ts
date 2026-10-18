import { deriveStoredFeeBalance } from "@/lib/fee-currency";
import { toExactMoneyString } from '@/lib/exact-money';

/** The money fields as GET /finance/invoices/:id puts them on the wire. */
export interface InvoiceMoneyWireRow {
  total_amount?: string | null;
  amount_paid?: string | null;
}

/**
 * Money view-model for the invoice detail screen.
 *
 * INV-TRUTH-002: `GET /finance/invoices/:id` resolves to
 * `InvoicesQueryService.findOne`, a raw `findUnique` that never applies the
 * backend's `withRecomputedBalance` (only the `/financial` twins do). The
 * `invoices.balance` column has no DEFAULT and no generated expression, so
 * every row that has not crossed an application write since it was created
 * holds NULL. Reading that column and coalescing to 0 rendered a *genuine
 * zero* for a debt the very same screen printed correctly under "Balance Due":
 * Send Reminder disappeared, and both payment dialogs prefilled and capped the
 * amount at 0, so no payment could be recorded at all.
 *
 * `balance` is therefore derived from the ledger and is `null`, never 0, when
 * the wire amounts are unusable — an unknown balance must render as unknown,
 * not as a settled invoice.
 */
export function resolveInvoiceDetailMoney<T extends InvoiceMoneyWireRow>(invoice: T) {
  return {
    balance: deriveStoredFeeBalance(invoice.total_amount, invoice.amount_paid),
    /** Exact decimal strings consumed by the payment dialogs. */
    paymentInvoice: {
      ...invoice,
      total_amount: toExactMoneyString(invoice.total_amount ?? '0.00', 'invoice total'),
      paid_amount: toExactMoneyString(invoice.amount_paid ?? '0.00', 'invoice paid amount'),
    },
  };
}
