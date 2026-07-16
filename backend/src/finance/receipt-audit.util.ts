import { AuditService } from '../audit/audit.service';
import { isMoneyReceived } from './receipt-status-write';

/** Shared actor/target context for a receipt-verification audit row. */
export interface ReceiptAuditCtx {
  audit: AuditService;
  t: string;
  userId: string;
  receiptId: string;
}

/**
 * Emit a best-effort audit row for a sensitive payment-receipt verification
 * transition — the money-received completion (payment → 'completed', credits the
 * invoice) or a credit-reversing chargeback/fraud downgrade (money-received →
 * non-money, backs the credit out). These are the same class of money-moving
 * transition PaymentsWriteService.reconcile/create already audit, so we MIRROR
 * that log shape (action:'UPDATE', resourceType:'Payment', resourceId, tenantId,
 * userId, changes) to keep the audit_logs stream consistent. AuditService.log is
 * fire-and-forget (own connection, `.catch`ed) so this never blocks or breaks
 * the money path even when invoked inside the surrounding transaction callback.
 */
export function emitReceiptAudit(
  ctx: ReceiptAuditCtx,
  priorStatus: string | null,
  newStatus: string,
): void {
  ctx.audit.log({
    tenantId: ctx.t,
    userId: ctx.userId,
    action: 'UPDATE',
    resourceType: 'Payment',
    resourceId: ctx.receiptId,
    changes: {
      action: 'verify-receipt',
      newStatus,
      // A completed/paid → non-money flip backs out a prior invoice credit;
      // flag it so the trail distinguishes chargeback/fraud reversals.
      creditReversed:
        isMoneyReceived(priorStatus) && !isMoneyReceived(newStatus),
    },
  });
}
