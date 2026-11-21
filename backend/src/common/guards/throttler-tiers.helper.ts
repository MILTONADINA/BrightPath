/**
 * The module-wide throttler tiers registered by `backend/src/app.module.ts`,
 * in one place so the production registration and the INV-SEC-080 tests read
 * the same list. A tier added, renamed or re-limited here re-throttles every
 * route whose `@SkipThrottle` names do not cover it, including the login
 * route, so the tests must import this list rather than a hand-copied stub.
 *
 * THROTTLE_SHORT / THROTTLE_MEDIUM / THROTTLE_LONG are the legacy per-request
 * throttle constants (separate from the feature-55 abuse budget). An unset,
 * non-numeric or zero value keeps the documented default, as before.
 */
export type ThrottlerTierName = 'short' | 'medium' | 'long';

export interface ThrottlerTier {
  name: ThrottlerTierName;
  ttl: number;
  limit: number;
}

export const THROTTLER_TIER_NAMES = Object.freeze([
  'short',
  'medium',
  'long',
] as const);

export const THROTTLER_TIER_DEFAULTS = Object.freeze({
  short: 5,
  medium: 30,
  long: 120,
});

export function throttlerTiers(
  env: Readonly<Record<string, string | undefined>>,
): ThrottlerTier[] {
  return [
    {
      name: 'short',
      ttl: 1_000,
      limit: Number(env.THROTTLE_SHORT) || THROTTLER_TIER_DEFAULTS.short,
    },
    {
      name: 'medium',
      ttl: 10_000,
      limit: Number(env.THROTTLE_MEDIUM) || THROTTLER_TIER_DEFAULTS.medium,
    },
    {
      name: 'long',
      ttl: 60_000,
      limit: Number(env.THROTTLE_LONG) || THROTTLER_TIER_DEFAULTS.long,
    },
  ];
}
