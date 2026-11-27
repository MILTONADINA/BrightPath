/**
 * Closed vocabulary of the LMS offline-experience capabilities
 * (features/feature-69-lms-offline-experience.md). A capability is an explicit
 * grant, never a role label. OWNER-GRANT-001 is OPEN: no grant source exists,
 * so every operation that needs one is refused until it is decided. This file
 * only names the ids; it grants nothing.
 */
export const LMS_OFFLINE_CAPABILITIES = [
  'lms.offline.preload.authorize',
  'lms.offline.lease.renew',
  'lms.offline.lease.revoke',
  'lms.offline.quiz.package',
  'lms.media.representations.read',
  'lms.material.print',
  'lms.offline.transfer.reserve',
  'release.lms.claims.read',
] as const;

export type LmsOfflineCapabilityId = (typeof LMS_OFFLINE_CAPABILITIES)[number];
