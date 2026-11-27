/**
 * Closed vocabulary of the counseling capabilities (features/feature-10, FR-007).
 * A capability is an explicit grant, never a role label. OWNER-GRANT-001 is OPEN:
 * no grant source exists, so every operation that needs one is refused until it
 * is decided. This file only names the ids; it grants nothing.
 */
export const COUNSELING_CAPABILITIES = [
  'counseling.referral.create',
  'counseling.disclose.request',
  'counseling.disclose.authorize',
  'counseling.disclose.receive',
  'counseling.safeguarding.read',
  'counseling.safeguarding.hold',
  'counseling.safeguarding.release',
  'counseling.case.read',
  'counseling.case.open',
  'counseling.case.reassign',
  'counseling.note.read',
  'counseling.note.write',
  'counseling.plan.write',
  'counseling.safety.act',
  'counseling.policy.draft',
  'counseling.policy.publish',
  'counseling.session.read',
  'counseling.session.write',
  'counseling.welfare.read',
  'counseling.welfare.write',
  'counseling.statistics.read',
] as const;

export type CounselingCapabilityId = (typeof COUNSELING_CAPABILITIES)[number];
