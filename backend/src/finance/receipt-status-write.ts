import { Prisma } from '@prisma/client';
import { creditInvoice } from './credit-invoice';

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
 * prior credit leaves the invoice over-credited and falsely paid — the
 * asymmetry the →completed branch's exactly-once credit guards against on the
 * way in. So when the current status credited the invoice and the new status
 * does not, this reverses the credit EXACTLY ONCE: it claims the downgrade with
 * a status-guarded compare-and-set updateMany (still tenant + soft-delete
 * scoped) and decrements only on the winning claim, mirroring
 * applyPaymentUpdate's reverse step (R6-20). Two concurrent downgrades cannot
 * double-reverse because only one claim flips the row away from its
 * money-received status.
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
  if (isMoneyReceived(receipt.status) && receipt.invoice_id) {
    const claimed = await tx.payments.updateMany({
      where: {
        id: receiptId,
        tenant_id: tenantId,
        deleted_at: null,
        // isMoneyReceived(receipt.status) above guarantees a non-null
        // 'completed'/'paid' here; `?? undefined` only satisfies the Prisma
        // where type (string | undefined, not null) and is a runtime no-op.
        status: receipt.status ?? undefined,
      },
      data: { status: newStatus, ...notesPatch, updated_at: new Date() },
    });
    if (claimed.count > 0) {
      await creditInvoice(
        tx,
        tenantId,
        receipt.invoice_id,
        -Number(receipt.amount),
      );
    }
    return newStatus;
  }

  // The current status never credited, so there is nothing to reverse — a plain
  // scoped update suffices (the caller already enforced tenant + soft-delete
  // scope on the read).
  await tx.payments.update({
    where: { id: receiptId },
    data: { status: newStatus, ...notesPatch, updated_at: new Date() },
  });
  return newStatus;
}
