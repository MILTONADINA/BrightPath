/**
 * ADR-012 O3: offline capture lease length per enabled native journey.
 *
 * Derivation and quoted bounds: docs/evidence/adr012-lease-push-20261130.md.
 * Every journey takes the access-token lifetime, the only numeric bound the
 * documents give for it (ADR-012 O2: "Provider default 1 h access token";
 * supabase/config.toml `jwt_expiry = 3600`). Changing a value here is a
 * profile change: it must carry new evidence and the owner's decision.
 */

/** ADR-012 O2 provider access-token lifetime (one hour), in milliseconds. */
export const ACCESS_TOKEN_LIFETIME_MS = 60 * 60 * 1000;

/** The native journeys an offline lease can be named for (ADR-012 O3). */
export const NATIVE_CAPTURE_LEASE_JOURNEYS = [
  'attendance',
  'grades',
  'messaging',
  'timetable',
] as const;

export type NativeCaptureLeaseJourney =
  (typeof NATIVE_CAPTURE_LEASE_JOURNEYS)[number];

/** Lease length per journey. Typed and carried by the profile, not inlined. */
export const NATIVE_CAPTURE_LEASE_PROFILE: Readonly<
  Record<NativeCaptureLeaseJourney, number>
> = {
  attendance: ACCESS_TOKEN_LIFETIME_MS,
  grades: ACCESS_TOKEN_LIFETIME_MS,
  messaging: ACCESS_TOKEN_LIFETIME_MS,
  timetable: ACCESS_TOKEN_LIFETIME_MS,
};

/**
 * The single lease a bind issues covers every journey it enables, so it takes
 * the shortest journey length (the most conservative value).
 */
export function nativeCaptureLeaseMs(
  journeys: readonly NativeCaptureLeaseJourney[] = NATIVE_CAPTURE_LEASE_JOURNEYS,
): number {
  return Math.min(...journeys.map((j) => NATIVE_CAPTURE_LEASE_PROFILE[j]));
}
