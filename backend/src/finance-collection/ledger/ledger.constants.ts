import type { FinanceCollectionCapabilityId } from '../../common/capabilities/finance-collection.capabilities';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';

/** Ledger capability handles onto the closed feature-19 vocabulary. */
export const LEDGER_CAPABILITY = {
  SETTLEMENT_ALLOCATE: 'finance.settlement.allocate',
  CREDIT_APPLY: 'finance.credit.apply',
  REVERSAL_RECORD: 'finance.reversal.record',
  ADJUSTMENT_READ: 'finance.adjustment.read',
} as const satisfies Record<string, FinanceCollectionCapabilityId>;

/** Settlement states. Only CONCLUSIVE states are settled value (FR-010). */
export const LEDGER_SETTLEMENT_STATES = [
  'accepted',
  'indeterminate',
  'captured',
  'manual',
  'failed',
] as const;
export type LedgerSettlementState = (typeof LEDGER_SETTLEMENT_STATES)[number];
export const LEDGER_CONCLUSIVE_SETTLEMENT_STATES: readonly LedgerSettlementState[] =
  ['captured', 'manual'];

export const LEDGER_ADJUSTMENT_STATUSES = [
  'requested',
  'applied',
  'rejected',
] as const;
export type LedgerAdjustmentStatus =
  (typeof LEDGER_ADJUSTMENT_STATUSES)[number];

/** Statuses that hold headroom: applied facts and pending (reserved) ones. */
export const LEDGER_HEADROOM_HOLDING_STATUSES = ['requested', 'applied'];

/** Obligation states that can never receive settlement value or a credit. */
export const LEDGER_CLOSED_OBLIGATION_STATUSES = [
  'cancelled',
  'void',
  'voided',
  'draft',
];

/**
 * FR-022 / BP-BLUEPRINT-0268-R01-AC-001: no allocation policy is approved.
 * Without one, settled value stays visibly unallocated, nothing allocates
 * automatically and no implicit oldest-first rule exists. This is the single
 * gate every automatic allocation path (e.g. reconciliation auto-match) must
 * pass; it refuses until an approved policy source replaces `null`.
 */
export const LEDGER_APPROVED_ALLOCATION_POLICY: null = null;

// Declared void (not never) so callers keep their code after the gate reachable for the type checker.
export function assertAutomaticAllocationPolicy(): void {
  throw new DomainException(
    ErrorCode.FINANCE_ALLOCATION_POLICY_ABSENT,
    'No approved allocation policy exists; settled value stays unallocated until an explicit allocation is recorded',
  );
}

/** Bounded cursor page size (FR-002). */
export function ledgerPageLimit(limit: number | undefined): number {
  return Math.min(Math.max(limit ?? 50, 1), 100);
}
