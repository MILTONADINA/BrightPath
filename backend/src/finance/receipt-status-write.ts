import { NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { applyPaymentUpdate } from './payment-recredit';
import { assertReceiptVerificationMethod } from './payment-provenance-guard';

type Tx = Prisma.TransactionClient;

/**
 * A payment/receipt credits its invoice only in a "money received" state. This
 * mirrors payment-recredit.ts' contributesToInvoice so a verify-receipt
 * downgrade reverses the same contribution the create/verify path applied.
 */
export function isMoneyReceived(status: string | null | undefined): boolean {
  return status === 'completed' || status === 'paid';
}

/**
 * Apply a NON-money receipt verification status (verified / rejected / flagged /
 * pending / failed) while keeping the linked invoice ledger correct.
 *
 * Going IN, none of these statuses credit, so the simple case is a plain scoped
 * update. But a receipt that WAS money-received ('completed'/'paid' — it had
 * already incremented invoices.amount_paid via creditInvoice) can be downgraded
 * here (chargeback / bounced cheque / fraud). Flipping it without reversing the
 * prior credit leaves the invoice over-credited and falsely paid. The canonical
 * payment-update primitive therefore locks and re-reads the receipt, rejects
 * stale state, refuses ambiguous refund history, and reverses each persisted
 * invoice allocation before it commits the non-money status. Concurrent
 * downgrades cannot both pass the locked expected-state check.
 *
 * `receipt` is the prior (pre-write) state already read tenant + soft-delete
 * scoped by the caller. Returns the persisted status for the response.
 */
export async function writeNonMoneyReceiptStatus(
  tx: Tx,
  tenantId: string,
  receiptId: string,
  newStatus: string,
  receipt: {
    status: string | null;
    invoice_id: string | null;
    amount: Prisma.Decimal | number | string | null;
  },
  notesPatch: { notes?: string },
): Promise<string> {
  // verifyReceipt already holds the exact payment relation lock and school
  // proof for this transaction. Read the persisted method, not the caller's
  // partial receipt projection, before any status write or invoice debit.
  const stored = await tx.payments.findFirst({
    where: { id: receiptId, tenant_id: tenantId, deleted_at: null },
    select: { payment_method: true },
  });
  if (!stored) throw new NotFoundException('Receipt not found');
  assertReceiptVerificationMethod(stored.payment_method);

  // Reuse the canonical payment-correction primitive. It locks and re-reads
  // the payment, rejects stale expected status, refuses every ledger mutation
  // after refund activity, reverses strict multi-invoice allocations, and
  // requires every invoice debit to land. Any failure rolls this status write
  // back with the surrounding transaction instead of leaving a false receipt
  // state or double-reversing a partially refunded payment.
  await applyPaymentUpdate(
    tx,
    tenantId,
    receiptId,
    { status: newStatus, ...notesPatch, updated_at: new Date() },
    receipt.status,
  );
  return newStatus;
}
