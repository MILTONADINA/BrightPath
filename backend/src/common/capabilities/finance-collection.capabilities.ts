/**
 * Closed vocabulary of the finance-collection capabilities
 * (features/feature-19, Data Ownership & Isolation, "Capabilities" row).
 * A capability is an explicit grant, never a role label. OWNER-GRANT-001 is
 * OPEN: no grant source exists, so every operation that needs one is refused
 * until it is decided. This file only names the ids; it grants nothing.
 */
export const FINANCE_COLLECTION_CAPABILITIES = [
  'finance.fee.draft',
  'finance.fee.publish',
  'finance.invoice.issue',
  'finance.settlement.allocate',
  'finance.credit.apply',
  'finance.waiver.apply',
  'finance.waiver.approve',
  'finance.provider.initiate',
  'finance.provider.reconcile',
  'finance.refund.request',
  'finance.refund.approve',
  'finance.reversal.record',
  'finance.dispute.manage',
  'finance.dispute.resolve',
  'finance.due_policy.manage',
  'finance.adjustment.read',
] as const;

export type FinanceCollectionCapabilityId =
  (typeof FINANCE_COLLECTION_CAPABILITIES)[number];
