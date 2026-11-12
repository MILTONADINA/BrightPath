/**
 * Capability vocabulary for tertiary offering publication, lecturer workload,
 * section allocation, the learner browse/draft delegation and prerequisite
 * evaluation, waitlist management and late-transition permission approval
 * (feature 88, FR-006, FR-009, FR-015, FR-020, FR-016, FR-017, FR-018, FR-022, FR-023).
 *
 * A capability is deny-by-default (OWNER-GRANT-001): holding a role title,
 * rank or department title never grants it. A capability-gated operation
 * refuses until a grant source resolves the capability for the actor and the
 * exact school. The grant source is injected by the university module.
 */
export const TERTIARY_OFFERING_CAPABILITIES = [
  'CURRICULUM_EDIT',
  'TERTIARY_OFFERING_CREATE',
  'TERTIARY_WORKLOAD_ASSIGN',
  'TERTIARY_WORKLOAD_OVERRIDE',
  'TERTIARY_WORKLOAD_VIEW',
  'TERTIARY_SECTION_PLACE',
  'TERTIARY_BROWSE_DELEGATE',
  'TERTIARY_DRAFT_DELEGATE',
  'TERTIARY_PREREQUISITE_EVALUATE',
  'TERTIARY_WAITLIST_MANAGE',
  // FR-009: approve a late permission or accommodation for a post-deadline drop
  // or swap. No grant source exists (OWNER-GRANT-001); it is denied for everyone.
  'TERTIARY_LATE_PERMISSION_APPROVE',
] as const;

export type TertiaryOfferingCapability =
  (typeof TERTIARY_OFFERING_CAPABILITIES)[number];
