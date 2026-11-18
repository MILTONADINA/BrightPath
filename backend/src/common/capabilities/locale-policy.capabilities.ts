/**
 * Closed vocabulary of the locale-policy capabilities (features/feature-24, API
 * Requirements; FR-001, FR-008). A capability is an explicit grant, never a role
 * label. OWNER-GRANT-001 is OPEN: no grant source exists, so every operation that
 * needs one is refused until it is decided. This file only names the ids.
 *
 * Safeguarding domains each have their own capability; there is deliberately no
 * capability that reads across domains (FR-016).
 */
export const LOCALE_POLICY_CAPABILITIES = [
  'academic.level.read',
  'academic.level.write',
  'academic.subject.read',
  'academic.subject.write',
  'locale.policy.read',
  'privacy.case.read',
  'privacy.erasure.approve',
  'privacy.erasure.execute',
  'privacy.hold.write',
  'safeguarding.transport_location.read',
  'safeguarding.counselling.read',
  'safeguarding.conduct.read',
  'safeguarding.health.read',
  'safeguarding.boarding.read',
] as const;

export type LocalePolicyCapabilityId =
  (typeof LOCALE_POLICY_CAPABILITIES)[number];
