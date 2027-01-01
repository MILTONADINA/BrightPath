/**
 * Feature 30 FR-098 (PROVISIONAL): a learner identity is live while the learner
 * row is active and not soft-deleted, the rule the guardian admission already
 * applies (auth/role-grants/guardian-route.ts).
 */
export const LIVE_LEARNER_WHERE = {
  deleted_at: null,
  current_status: 'active',
} as const;

export const isLiveLearner = (learner: {
  deleted_at?: Date | null;
  current_status?: string | null;
}): boolean => !learner.deleted_at && learner.current_status === 'active';
