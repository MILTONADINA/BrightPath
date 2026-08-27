import { Prisma } from '@prisma/client';
import type { ReconciliationResult } from './reconciliation-matching.types';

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

/** No eligible debt is a clean no-match, not an internal failure. */
export function noCandidateResult(paymentId: string): ReconciliationResult {
  return {
    payment_id: paymentId,
    matched_invoices: [],
    status: 'no_match',
    confidence: 0,
    notes: 'No matching invoices found for this student',
  };
}

/** Describe the exact invoice/credit split produced by an overpayment. */
export function overpaymentResult(args: {
  paymentId: string;
  invoiceId: string;
  currency: string;
  remainingAmount: Prisma.Decimal.Value;
  creditNoteId: string | null;
}): ReconciliationResult {
  const remainingAmount = new Prisma.Decimal(args.remainingAmount);
  return {
    payment_id: args.paymentId,
    matched_invoices: [args.invoiceId],
    status: 'overpayment',
    confidence: 80,
    notes:
      `Overpayment of ${args.currency} ${remainingAmount.toFixed(2)}. ` +
      (args.creditNoteId
        ? `Credit note ${args.creditNoteId} created automatically.`
        : `No student linked — manual credit note required.`),
  };
}

/** Stable fail-closed result when every automatic match is ambiguous. */
export function manualReviewResult(paymentId: string): ReconciliationResult {
  return {
    payment_id: paymentId,
    matched_invoices: [],
    status: 'flagged',
    confidence: 0,
    notes: 'Requires manual review - ambiguous match',
  };
}
