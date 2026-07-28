import { Prisma } from '@prisma/client';
import { reverseInvoiceCreditForRefund } from './refund-invoice-reversal.helper';
import { readInvoiceAllocations } from './payment-recredit';

type Tx = Prisma.TransactionClient;

const round2 = (n: unknown): number => Math.round((Number(n) || 0) * 100) / 100;

/**
 * Reverse a refund against the invoice(s) the payment was ACTUALLY credited to.
 *
 * R79 (HIGH — refunded cash stayed booked as collected revenue): the refund
 * workflow reversed against the single scalar `payments.invoice_id`. But a
 * payment auto-matched across several invoices does not record its credit
 * there: `applyPaymentAcrossInvoices` claims the payment with only the FIRST
 * invoice id and stores the true per-invoice split in
 * `payments.metadata.invoice_allocations`. So refunding such a payment either
 * reversed NOTHING (the full refund amount failed the `amount_paid >= amount`
 * guard on invoice #1 → 0 rows → silent false) or over-reversed invoice #1
 * while invoices #2..N kept credit for money that had left the school. Both
 * outcomes leave invoices showing "paid" and overstate collected revenue.
 *
 * Reversal rules:
 *  - No recorded split → single-invoice behaviour (unchanged).
 *  - Split present → distribute the refund across the allocations. A FULL
 *    refund reverses each allocation exactly; a PARTIAL refund is applied
 *    pro-rata in allocation order, with the rounding remainder placed on the
 *    last touched invoice so the parts always sum to the refund total.
 *
 * Return value distinguishes the two cases the shared primitive conflates —
 * `reverseInvoiceCreditForRefund` returns false BOTH when there was nothing to
 * reverse and when a reversal failed:
 *  - `true`  → every intended reversal landed, OR there was genuinely nothing
 *              to reverse (an advance/standalone payment linked to no invoice).
 *              Blocking that would break a legitimate refund.
 *  - `false` → a reversal WAS attempted against a real invoice and did not
 *              land, so the caller must refuse to record the refund.
 */
export async function reverseRefundAcrossAllocations(
  tx: Tx,
  tenantId: string,
  payment:
    { invoice_id?: string | null; metadata?: unknown } | null | undefined,
  refundAmount: number,
): Promise<boolean> {
  const amount = round2(refundAmount);
  if (amount <= 0) return true; // nothing to reverse

  const allocations = readInvoiceAllocations(payment?.metadata);
  const total = round2(allocations.reduce((s, a) => s + a.amount, 0));

  if (allocations.length === 0 || total <= 0) {
    // No recorded split → single-invoice behaviour. A payment linked to NO
    // invoice has nothing to reverse and must still be refundable.
    if (!payment?.invoice_id) return true;
    return reverseInvoiceCreditForRefund(
      tx,
      tenantId,
      payment.invoice_id,
      amount,
    );
  }

  // Pro-rata split (exact when the refund equals the credited total), with the
  // remainder on the final share so the parts sum to `amount` to the cent.
  const shares: Array<{ invoice_id: string; amount: number }> = [];
  let assigned = 0;
  allocations.forEach((a, i) => {
    const last = i === allocations.length - 1;
    const share = last
      ? round2(amount - assigned)
      : round2((amount * a.amount) / total);
    assigned = round2(assigned + share);
    if (share > 0) shares.push({ invoice_id: a.invoice_id, amount: share });
  });

  let allReversed = true;
  for (const s of shares) {
    const ok = await reverseInvoiceCreditForRefund(
      tx,
      tenantId,
      s.invoice_id,
      s.amount,
    );
    if (!ok) allReversed = false;
  }
  return allReversed;
}
