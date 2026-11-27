import { Prisma } from '@prisma/client';
import { isMoneyReceived } from './receipt-status-write';

/** Shared actor/target context for a receipt-verification audit row. */
export interface ReceiptAuditCtx {
  /** The money transaction client: the audit commits or rolls back with it. */
  tx: Prisma.TransactionClient;
  t: string;
  userId: string;
  receiptId: string;
}

/**
 * Write the audit row for a sensitive payment-receipt verification transition —
 * the money-received completion (payment → 'completed', credits the invoice) or
 * a credit-reversing chargeback/fraud downgrade (money-received → non-money,
 * backs the credit out). The row is written with `tx.audit_logs.create` inside
 * the surrounding money transaction, not via the fire-and-forget
 * AuditService.log: a receipt flip must never commit without its audit row, and
 * an audit write failure must roll the flip back. The shape mirrors
 * PaymentsWriteService.reconcile (action:'UPDATE', resource_type:'Payment').
 */
export async function emitReceiptAudit(
  ctx: ReceiptAuditCtx,
  priorStatus: string | null,
  newStatus: string,
): Promise<void> {
  await ctx.tx.audit_logs.create({
    data: {
      tenant_id: ctx.t,
      user_id: ctx.userId,
      action: 'UPDATE',
      resource_type: 'Payment',
      resource_id: ctx.receiptId,
      changes: {
        action: 'verify-receipt',
        newStatus,
        // A completed/paid → non-money flip backs out a prior invoice credit;
        // flag it so the trail distinguishes chargeback/fraud reversals.
        creditReversed:
          isMoneyReceived(priorStatus) && !isMoneyReceived(newStatus),
      },
      status: 'success',
    },
  });
}
