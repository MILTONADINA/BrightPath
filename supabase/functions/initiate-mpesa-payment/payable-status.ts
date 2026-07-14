// Guard: reject STK pushes against invoices in a terminal (non-payable) state.
//
// Bug class: the initiator derived the charge amount from the invoice but never
// inspected `invoice.status`. Once an invoice was `paid` (or `cancelled`/`void`)
// no PENDING subscription_payments row existed, so the 2-minute double-tap guard
// let a stale portal 'Pay' button — or a direct API call — fire a fresh live
// Daraja STK push for the full amount and insert a second payment row, collecting
// money against an already-settled invoice with no open balance to reconcile it.
//
// Only TERMINAL states are blocked. 'partial' (top-ups), 'draft', 'sent',
// 'pending', 'overdue', etc. remain payable — see finance-platform-writes.service
// which computes the 'partial' state for partial-payment top-ups.

// 'refunded' is terminal too: stripe-webhook sets subscription_invoices.status
// ='refunded' (paid_at=null) on a full refund, and the prior-payments aggregation
// filters status='completed' — so the refunded row is excluded and the balance
// resolves to the FULL total again. Without 'refunded' here, a re-initiate would
// double-charge a refunded subscription and silently flip it back to 'paid'.
// Kept in lockstep with the backend resolveChargeContext terminal set.
/** Terminal, non-payable subscription-invoice statuses. */
export const TERMINAL_INVOICE_STATUSES = [
  "paid",
  "cancelled",
  "void",
  "refunded",
] as const;

/**
 * True when the invoice status is terminal and must NOT accept a new charge.
 * Case-insensitive; null/undefined is treated as payable (legacy/unset rows).
 */
export function isTerminalInvoiceStatus(
  status: string | null | undefined,
): boolean {
  if (!status) return false;
  return (TERMINAL_INVOICE_STATUSES as readonly string[]).includes(
    status.toLowerCase(),
  );
}
