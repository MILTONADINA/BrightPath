/**
 * Pure view rules for the correction approvals screen (FR-007, FR-019).
 * Money is compared in integer minor units of ONE currency; nothing here adds
 * amounts together or crosses currencies (FR-009).
 */
import type { CorrectionDetail } from '@/lib/api/financial/finance-adjustments/types';
import type { FinanceAdjustmentsFailure } from '@/lib/api/financial/finance-adjustments/errors';

export const APPROVALS_PAGE_SIZE = 25;

/** Words for each correction kind; an unknown kind is shown as sent. */
const KIND_LABEL: Readonly<Record<string, string>> = {
  reversal: 'Reversal',
  refund: 'Refund',
  credit: 'Credit',
  waiver: 'Waiver',
  write_off: 'Write-off',
};

export function kindLabel(kind: string): string {
  return KIND_LABEL[kind] ?? kind;
}

/** Another correction was approved on the source after this one was prepared. */
export function isStaleBase(detail: CorrectionDetail): boolean {
  return detail.source_version !== detail.base_version;
}

/** The amount is more than the source value still remaining (same currency). */
export function exceedsRemaining(detail: CorrectionDetail): boolean {
  if (detail.source_remaining.currency !== detail.money.currency) return true;
  return BigInt(detail.money.amount_minor) > BigInt(detail.source_remaining.amount_minor);
}

/**
 * The approver may send a decision only for a pending correction they did
 * not prepare. The server enforces the same rules; this only avoids a send
 * that is certain to be refused.
 */
export function canDecide(detail: CorrectionDetail): boolean {
  return detail.state === 'pending_approval' && !detail.caller_is_preparer;
}

/** A refused decision that the user can resolve by loading the record again. */
export function needsReload(failure: FinanceAdjustmentsFailure | null): boolean {
  if (!failure) return false;
  return failure.kind === 'conflict' || failure.code === 'FINANCE.BASE.STALE' || failure.code === 'FINANCE.STATE.INVALID';
}

/** Request key: one intent per (correction, decision, note) send. */
export function decisionRequestKey(id: string, decision: string, note: string | undefined): string {
  return JSON.stringify([id, decision, note ?? null]);
}
