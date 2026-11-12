/**
 * Capability ids for the learner-membership transitions of feature 22
 * (features/feature-22-learner-membership.md, Data Ownership & Isolation).
 *
 * Grants are deny-by-default under OWNER-GRANT-001: no role label, role array or
 * hierarchy rank confers any of these. An operation gated by one refuses until a
 * grant source answers for the caller (see LearnerMembershipCapabilityGrantPort
 * in backend/src/learner-membership).
 */
export const LEARNER_MEMBERSHIP_CAPABILITIES = [
  'progression.promote',
  'progression.repeat',
  'progression.graduate',
  'progression.reenter',
  'progression.batch.apply',
  'progression.correct',
  'progression.appeal.review',
  'progression.reasons.read',
  'transfer.in.admit',
  'transfer.out.issue',
] as const;

export type LearnerMembershipCapability =
  (typeof LEARNER_MEMBERSHIP_CAPABILITIES)[number];

/** Capabilities any one of which lets a holder read the leaf's progression work queues. */
export const PROGRESSION_READ_CAPABILITIES: readonly LearnerMembershipCapability[] =
  [
    'progression.promote',
    'progression.repeat',
    'progression.graduate',
    'progression.reenter',
    'progression.batch.apply',
    'progression.correct',
    'progression.appeal.review',
    'progression.reasons.read',
  ];

/** Capabilities any one of which lets a holder read the leaf's transfer sagas. */
export const TRANSFER_READ_CAPABILITIES: readonly LearnerMembershipCapability[] =
  ['transfer.in.admit', 'transfer.out.issue'];
