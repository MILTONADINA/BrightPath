/**
 * Feature 18 control prerequisites that are never operations by themselves.
 *
 * FR-013 / FR-025 (BP-FINANCE-DEBT-ACTION-001, BP-CAND-0277): penalties,
 * restrictions, automatic allocation, debt collection, write-off, reminders
 * and payment plans are disabled by default. Each needs its own APPROVED
 * policy (basis, notice, hardship, dispute and cost); no activation operation
 * exists in this feature, so `collectionActionPermitted` is false for every
 * input today. No education, health or safeguarding access is ever denied by a
 * payment state, and non-response or late payment never creates a risk score.
 *
 * FR-023 (BP-FINANCE-ACCOUNTING-EXPORT-001): an accounting or tax export needs
 * its own versioned jurisdiction/accounting contract with debit/credit meaning
 * and target-system acknowledgement. None exists; BrightPath computes no tax
 * (LB-08-MATRIX-QUESTIONS), so the export is refused for every input.
 */
export const FINANCE_DEFAULT_DISABLED_ACTIONS = Object.freeze([
  'penalty',
  'restriction',
  'automatic_allocation',
  'collection',
  'write_off',
  'reminder',
  'payment_plan',
] as const);

export interface CollectionPolicyEvidence {
  approved: boolean;
  basis_ref?: string | null;
  notice_ref?: string | null;
  hardship_ref?: string | null;
  dispute_ref?: string | null;
  cost_ref?: string | null;
}

/** There is no activation operation; the activation flag is compiled false. */
export const COLLECTION_ACTIVATION_AVAILABLE = false as const;

export function collectionActionPermitted(
  policy: CollectionPolicyEvidence | null | undefined,
): boolean {
  if (!COLLECTION_ACTIVATION_AVAILABLE) return false;
  if (!policy || !policy.approved) return false;
  return [
    policy.basis_ref,
    policy.notice_ref,
    policy.hardship_ref,
    policy.dispute_ref,
    policy.cost_ref,
  ].every((v) => typeof v === 'string' && v.length > 0);
}

/**
 * Education-access safeguard: a payment state is never an input to an access
 * decision. The function signature deliberately accepts the payment state and
 * ignores it, so a caller cannot obtain a denial from it.
 */
export function educationAccessAffectedByPaymentState(
  _paymentState: string,
): false {
  return false;
}

export interface AccountingExportContract {
  jurisdiction: string;
  version: string;
  debit_credit_mapping_ref: string;
  target_acknowledgement_ref: string;
  approved: boolean;
}

/** No contract is admitted; tax is never computed by BrightPath. */
export const ACCOUNTING_EXPORT_CONTRACTS: readonly AccountingExportContract[] =
  Object.freeze([]);

export function accountingExportAdmissible(
  contracts: readonly AccountingExportContract[] = ACCOUNTING_EXPORT_CONTRACTS,
): boolean {
  return contracts.some(
    (c) =>
      c.approved &&
      c.jurisdiction.length > 0 &&
      c.version.length > 0 &&
      c.debit_credit_mapping_ref.length > 0 &&
      c.target_acknowledgement_ref.length > 0,
  );
}
