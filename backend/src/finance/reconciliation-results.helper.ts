import type { ReconciliationResult } from './reconciliation-matching.service';

/** A lost atomic payment claim must never be reported as a successful match. */
export function alreadyReconciledResult(
  paymentId: string,
): ReconciliationResult {
  return {
    payment_id: paymentId,
    matched_invoices: [],
    status: 'flagged',
    confidence: 0,
    notes: 'Payment already reconciled — no action taken',
  };
}
