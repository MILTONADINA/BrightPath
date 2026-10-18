import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { setLockedInvoiceStatusFromCurrentPaid } from './credit-invoice';
import { lockAndAssertInvoiceRelations } from './finance-exact-relation-guard.helper';
import {
  fixedMoneyFromMinorUnits,
  minorUnitsFromMoney,
} from './exact-decimal.helper';

type Tx = Prisma.TransactionClient;

/**
 * Reverse a refunded amount from an invoice's paid total — the canonical
 * primitive used by the manual RefundsWorkflowService.process path. Live
 * Stripe refunds are booked by the signed charge.refunded webhook, whose
 * cumulative-delta logic is required for partial and repeated refunds.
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
  refundAmount: Prisma.Decimal.Value,
): Promise<boolean> {
  const refundMinorUnits = minorUnitsFromMoney(refundAmount);
  if (!invoiceId || refundMinorUnits === null || refundMinorUnits <= 0n) {
    return false;
  }
  await lockAndAssertInvoiceRelations(tx, {
    tenantId,
    invoiceId,
    context: 'Refund invoice reversal',
  });
  return reverseLockedInvoiceCreditForRefund(
    tx,
    tenantId,
    invoiceId,
    refundAmount,
  );
}

/** Apply a refund debit after the caller locked/proved the whole invoice graph. */
export async function reverseLockedInvoiceCreditForRefund(
  tx: Tx,
  tenantId: string,
  invoiceId: string,
  refundAmount: Prisma.Decimal.Value,
): Promise<boolean> {
  const refundMinorUnits = minorUnitsFromMoney(refundAmount);
  if (refundMinorUnits === null || refundMinorUnits <= 0n) return false;
  const amount = fixedMoneyFromMinorUnits(refundMinorUnits);
  const decremented = await tx.invoices.updateMany({
    where: { id: invoiceId, tenant_id: tenantId, amount_paid: { gte: amount } },
    data: { amount_paid: { decrement: amount } },
  });
  if (decremented.count === 0) return false;
  await setLockedInvoiceStatusFromCurrentPaid(tx, tenantId, invoiceId);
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
 *
 * @deprecated Live Stripe refunds must use the cumulative charge.refunded
 * webhook. This primitive is retained only for compatibility; calling it for a
 * partial refund would terminalize the payment before the webhook can match it.
 */
export async function applyRefundToLedger(
  prisma: PrismaService,
  tenantId: string,
  paymentId: string,
  invoiceId: string | null | undefined,
  refundAmount: Prisma.Decimal.Value,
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
