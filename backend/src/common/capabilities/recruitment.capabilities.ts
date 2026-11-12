/**
 * BPA-RECRUITMENT capability vocabulary (features/feature-32-recruitment.md,
 * Data Ownership & Isolation > Capabilities). The ONE place this feature names
 * its capabilities. There is no central backend catalogue on dev yet; the
 * barrel that re-exports this file is added when the catalogue lands.
 *
 * Grants stay deny-by-default under OWNER-GRANT-001: a capability-gated
 * operation refuses until a grant source exists. A role label creates no
 * authority.
 */
export const RECRUITMENT_CAPABILITIES = [
  'recruitment.policy.manage',
  'recruitment.requisition.publish',
  'recruitment.application.review',
  'recruitment.interview.score',
  'recruitment.check.manage',
  'recruitment.decision.record',
  'recruitment.offer.issue',
  'recruitment.offer.withdraw',
  'recruitment.conversion.complete',
  'recruitment.protected-evidence.read',
] as const;

export type RecruitmentCapability = (typeof RECRUITMENT_CAPABILITIES)[number];
