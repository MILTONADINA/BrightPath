/**
 * Feature 30 FR-102 (PROVISIONAL): the closed list of operations a person holds
 * by a live relationship, never by a role label or a school grant. Both ids are
 * pending registration and on no release list.
 *
 * String literals only: scripts/generate-portal-capability-ids.mjs reads them.
 */
export const RELATIONSHIP_HELD_OPERATION_IDS = [
  'BP-LEARNER-OWN-FEES-READ-001',
  'BP-GUARDIAN-CHILD-FEES-READ-001',
] as const;
