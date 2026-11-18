/**
 * Capability ids for feature 45 (features/feature-45-alumni-directory-mentorship.md).
 *
 * Grants are deny-by-default under OWNER-GRANT-001: no role label (ADMIN,
 * PRINCIPAL, "alumni"), graduation or hierarchy rank confers any of these
 * (Data Ownership & Isolation, "Role labels"). An operation gated by one refuses
 * until a grant source answers for the caller (AlumniDmCapabilityGrantPort).
 */
export const ALUMNI_DM_CAPABILITIES = [
  'alumni.directory.search',
  'alumni.directory.read',
  'alumni.directory.export',
  'mentorship.offer',
  'mentorship.request',
  'mentorship.review',
  'mentorship.participate',
  'mentorship.report',
  'mentorship.inventory.approve',
  'alumni.story.publish',
] as const;

export type AlumniDmCapability = (typeof ALUMNI_DM_CAPABILITIES)[number];
