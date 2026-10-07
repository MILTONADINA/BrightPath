/**
 * INV-AUTHZ-034 — profile-driven navigation is opt-in per build.
 *
 * With the flag off (the default) the portal never calls release discovery and
 * navigation and route guards behave exactly as they did before it existed.
 * Only the exact string "true" enables it; any other value, including an
 * absent variable, leaves today's behaviour untouched.
 */
export const RELEASE_DISCOVERY_FLAG = 'VITE_RELEASE_DISCOVERY';

export function isReleaseDiscoveryEnabled(
  value: unknown = import.meta.env.VITE_RELEASE_DISCOVERY,
): boolean {
  return value === 'true';
}
