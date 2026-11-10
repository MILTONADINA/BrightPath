/**
 * FR-028 legacy school-fee money writer inventory.
 *
 * Every route below creates, edits, deletes, reconciles or redeems school-fee
 * money outside the feature-18 ledger contract. Before any list-A ledger
 * operation is admitted, each must be DELEGATED (re-pointed to the ledger
 * service, DTO, idempotency contract, capability and audit write) or DISABLED
 * (answers the standard disabled response at the server). Today every writer is
 * still LIVE, so `legacyFinanceWritersDisposed()` is false and the ledger stays
 * unadmitted by `isFinanceAdjustmentsOperationAdmitted`.
 *
 * The route-inventory spec enumerates finance controllers and fails on any
 * money-writing handler that is absent from this list.
 */
export type LegacyWriterDisposition = 'LIVE' | 'DELEGATED' | 'DISABLED';

export interface LegacyFinanceWriter {
  readonly method: 'POST' | 'PATCH' | 'DELETE';
  readonly path: string;
  readonly controller: string;
  readonly disposition: LegacyWriterDisposition;
}

const live = (
  method: LegacyFinanceWriter['method'],
  path: string,
  controller: string,
): LegacyFinanceWriter =>
  Object.freeze({ method, path, controller, disposition: 'LIVE' as const });

export const LEGACY_FINANCE_WRITERS: readonly LegacyFinanceWriter[] =
  Object.freeze([
    live('POST', '/finance/payments', 'finance-payments.controller.ts'),
    live('POST', '/financial/payments', 'financial.controller.ts'),
    live('POST', '/finance/payments/pending', 'finance-payments-extra.controller.ts'),
    live('PATCH', '/finance/payments/:id', 'finance-payments-extra.controller.ts'),
    live('POST', '/finance/payments/:id/reconcile', 'finance-payments.controller.ts'),
    live('POST', '/finance/reconciliation', 'finance-reconciliation.controller.ts'),
    live('POST', '/finance/reconciliation/auto-match', 'finance-reconciliation.controller.ts'),
    live('POST', '/finance/reconciliation/match', 'finance-reconciliation.controller.ts'),
    live('POST', '/finance/credit-notes/:creditNoteId/apply', 'finance-reconciliation.controller.ts'),
    live('POST', '/finance/refunds', 'finance-refunds.controller.ts'),
    live('POST', '/finance/refunds/full', 'finance-refunds.controller.ts'),
    live('POST', '/finance/refunds/:id/approve', 'finance-refunds-workflow.controller.ts'),
    live('POST', '/finance/refunds/:id/reject', 'finance-refunds-workflow.controller.ts'),
    live('POST', '/finance/refunds/:id/process', 'finance-refunds-workflow.controller.ts'),
    live('DELETE', '/finance/refunds/:id', 'finance-refunds-workflow.controller.ts'),
    live('POST', '/finance/payment-plans', 'finance-student-finance.controller.ts'),
    live('PATCH', '/finance/payment-plans/:planId/installments/:installmentId', 'finance-dashboard.controller.ts'),
    // Provider initiation stays disabled with Feature 19 regardless of ledger state.
    live('POST', '/finance/payments/mtn/initiate', 'finance-gateway-payments.controller.ts'),
    live('POST', '/finance/payments/airtel/initiate', 'finance-gateway-payments.controller.ts'),
  ]);

export function legacyFinanceWritersDisposed(
  writers: readonly LegacyFinanceWriter[] = LEGACY_FINANCE_WRITERS,
): boolean {
  return writers.every((w) => w.disposition !== 'LIVE');
}
