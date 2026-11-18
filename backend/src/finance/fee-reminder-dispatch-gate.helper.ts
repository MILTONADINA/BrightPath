import { Logger } from '@nestjs/common';
import {
  collectionActionPermitted,
  FINANCE_DEFAULT_DISABLED_ACTIONS,
  type CollectionPolicyEvidence,
} from '../finance-adjustments/finance-controls.contract';
import { disabledOperation } from '../finance-adjustments/legacy/legacy-finance-writer.guard';

type FinanceControlAction = (typeof FINANCE_DEFAULT_DISABLED_ACTIONS)[number];

/** The FR-013 control this gate enforces (type-bound to the contract list). */
export const FEE_REMINDER_ACTION: FinanceControlAction = 'reminder';

const logger = new Logger('FinanceAdjustmentsDenial');

/**
 * Approved reminder policy evidence bound to the legacy fee-reminder rules.
 *
 * FR-013 / FR-025: each reminder needs its own approved basis, notice,
 * hardship, dispute and cost policy. No activation operation exists in
 * feature 18 and no legacy `fee_reminder_rules` row is linked to an approved
 * `finance_collection_policies` version, so there is no evidence to offer:
 * this returns null and the gate stays closed (OQ-S18-LEGACY-003).
 */
export function legacyFeeReminderPolicyEvidence(): CollectionPolicyEvidence | null {
  return null;
}

/** True only when the reminder control is admitted by an approved policy. */
export function feeReminderDispatchPermitted(
  policy: CollectionPolicyEvidence | null = legacyFeeReminderPolicyEvidence(),
): boolean {
  if (!FINANCE_DEFAULT_DISABLED_ACTIONS.includes(FEE_REMINDER_ACTION)) {
    return false;
  }
  return collectionActionPermitted(policy);
}

/**
 * Called first by every legacy reminder dispatch path, before any tenant,
 * rule, invoice or contact read. Without an approved policy it answers the
 * single registered disabled-operation response (404
 * RELEASE.OPERATION.DISABLED) and logs only an operation id and reason code.
 */
export function assertFeeReminderDispatchPermitted(
  operationId: string,
  policy: CollectionPolicyEvidence | null = legacyFeeReminderPolicyEvidence(),
): void {
  if (feeReminderDispatchPermitted(policy)) return;
  logger.warn(
    JSON.stringify({
      event: 'finance.access.denied',
      operationId,
      reason: 'collection_policy_missing',
    }),
  );
  throw disabledOperation();
}
