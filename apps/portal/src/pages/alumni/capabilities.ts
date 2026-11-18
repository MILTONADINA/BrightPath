/**
 * Feature 48 onboarding and fund-allocation capabilities as the portal sees
 * them. Names mirror backend/src/common/capabilities/
 * alumni-onboarding-events-contribution.capabilities.ts; each gates its own
 * action and none implies another. No role label creates one.
 *
 * TODO(OQ-48-PORTAL-CAPABILITIES): the backend publishes no read of the
 * caller's effective feature-48 capabilities and the spec defines none.
 * Grants are deny-by-default (OWNER-GRANT-001 undecided), so the portal
 * resolves the empty set and every gated section stays absent. A held UI
 * capability is only a presentation hint; the server re-checks every mutation.
 */
export const ALUMNI_ONBOARDING_CAPABILITIES = [
  'alumni.invite',
  'finance.fund.allocate',
  'finance.fund.correct',
] as const;

export type AlumniOnboardingCapability = (typeof ALUMNI_ONBOARDING_CAPABILITIES)[number];

export type AlumniOnboardingCapabilitySet = ReadonlySet<AlumniOnboardingCapability>;

const NONE: AlumniOnboardingCapabilitySet = new Set<AlumniOnboardingCapability>();

/** Deny-by-default resolver; see TODO(OQ-48-PORTAL-CAPABILITIES). */
export function useAlumniOnboardingCapabilities(): AlumniOnboardingCapabilitySet {
  return NONE;
}
