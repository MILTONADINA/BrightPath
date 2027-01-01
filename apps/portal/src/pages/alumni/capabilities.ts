import { useMemo } from 'react';
import { useCapabilityProjection } from '@/components/navigation/capability-projection/useCapabilityProjection';

/**
 * Feature 48 onboarding and fund-allocation capabilities as the portal sees
 * them. Names mirror backend/src/common/capabilities/
 * alumni-onboarding-events-contribution.capabilities.ts; each gates its own
 * action and none implies another. No role label creates one.
 *
 * Feature 48 SL-7: held only when GET /me/capabilities answers the id. A read
 * that is loading, failed or stale holds nothing. A held UI capability is only
 * a presentation hint; the server re-checks every read and write.
 */
export const ALUMNI_ONBOARDING_CAPABILITIES = [
  'alumni.invite',
  'finance.fund.allocate',
  'finance.fund.correct',
] as const;

export type AlumniOnboardingCapability = (typeof ALUMNI_ONBOARDING_CAPABILITIES)[number];

export type AlumniOnboardingCapabilitySet = ReadonlySet<AlumniOnboardingCapability>;

/** Deny-by-default: only what the server's capability answer names. */
export function useAlumniOnboardingCapabilities(): AlumniOnboardingCapabilitySet {
  const projection = useCapabilityProjection();
  return useMemo(() => {
    const held = new Set<AlumniOnboardingCapability>();
    if (projection.status !== 'ready') return held;
    // Each id is asked by name so the capability id census can read it.
    if (projection.admitted.has('alumni.invite')) held.add('alumni.invite');
    if (projection.admitted.has('finance.fund.allocate')) held.add('finance.fund.allocate');
    if (projection.admitted.has('finance.fund.correct')) held.add('finance.fund.correct');
    return held;
  }, [projection]);
}
