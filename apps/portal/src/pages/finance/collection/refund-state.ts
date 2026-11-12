/**
 * FR-027 / FR-007: the refund panel's display state. A refund is never shown
 * as "paid" or "succeeded": approval is not payout, a provider answer is not
 * a ledger fact, and only a recorded ledger outcome reads as reconciled.
 */
import type { RefundServerStatus } from './collection-types';

export type RefundDisplayState =
  | 'pending'
  | 'approved'
  | 'indeterminate'
  | 'reconciled'
  | 'rejected';

export const REFUND_STATE_TEXT: Record<RefundDisplayState, string> = {
  pending: 'Waiting for approval',
  approved: 'Approved, not yet paid out',
  indeterminate: 'Not confirmed yet',
  reconciled: 'Recorded in the ledger',
  rejected: 'Rejected',
};

/** Unknown or provider-side states stay indeterminate (deny by default). */
export function refundDisplayState(
  status: RefundServerStatus | string | null | undefined,
): RefundDisplayState {
  switch (status) {
    case 'pending':
      return 'pending';
    case 'approved':
      return 'approved';
    case 'processed':
      return 'reconciled';
    case 'rejected':
      return 'rejected';
    default:
      return 'indeterminate';
  }
}
