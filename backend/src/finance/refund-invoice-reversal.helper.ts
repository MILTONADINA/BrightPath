import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { setInvoiceStatusFromCurrentPaid } from './credit-invoice';

type Tx = Prisma.TransactionClient;

/**
 * Reverse a refunded amount from an invoice's paid total — the canonical
 * primitive shared by BOTH refund paths (manual RefundsWorkflowService.process
 * and the live Stripe gateway refund) so they can never drift.
 *
 * Atomic + idempotent: a tenant-scoped conditional DECREMENT (`amount_paid`
 * `{ gte: refundAmount }`) prevents the paid total from underflowing below zero
 * if the same refund is reversed twice; only when a row is actually decremented
 * (count > 0) is the invoice status recomputed from the post-decrement balance.
 * Returns whether the invoice balance was reversed. Must run inside the caller's
 * transaction.
 */
export async function reverseInvoiceCreditForRefund(
  tx: Tx,
  tenantId: string,
  invoiceId: string | null | undefined,
  refundAmount: number,
): Promise<boolean> {
  if (!invoiceId || !(refundAmount > 0)) return false;
  const amount = Math.round(refundAmount * 100) / 100;
  const decremented = await tx.invoices.updateMany({
    where: { id: invoiceId, tenant_id: tenantId, amount_paid: { gte: amount } },
    data: { amount_paid: { decrement: amount } },
  });
  if (decremented.count === 0) return false;
  await setInvoiceStatusFromCurrentPaid(tx, tenantId, invoiceId);
  return true;
}

/**
 * Atomically apply a gateway refund to the ledger: flip the payment to
 * 'refunded' (only from a still-crediting status, so a repeat call or Stripe's
 * async charge.refunded webhook — which matches only status='completed' — can't
 * double-fire) and reverse the invoice credit in the SAME transaction. Returns
 * whether the payment was flipped.
 *
 * Full refunds (the portal's refund button) are handled completely here. For a
 * PARTIAL refund the row is still marked terminally 'refunded'; the Stripe
 * webhook remains the authoritative path for cumulative multi-partial tracking
 * (metadata.refunded_amount). This under-reverses a 2nd partial rather than ever
 * double-debiting — the safe direction.
 */
export async function applyRefundToLedger(
  prisma: PrismaService,
  tenantId: string,
  paymentId: string,
  invoiceId: string | null | undefined,
  refundAmount: number,
): Promise<boolean> {
  return prisma.$transaction(async (tx) => {
    const flipped = await tx.payments.updateMany({
      where: {
        id: paymentId,
        tenant_id: tenantId,
        status: { in: ['completed', 'paid'] },
      },
      data: { status: 'refunded', updated_at: new Date() },
    });
    if (flipped.count === 0) return false;
    await reverseInvoiceCreditForRefund(tx, tenantId, invoiceId, refundAmount);
    return true;
  });
}
