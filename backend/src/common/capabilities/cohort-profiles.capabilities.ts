/**
 * Capability ids for the feature-08 cohort-profile operations
 * (features/feature-08-cohort-profiles.md, API Requirements).
 *
 * Grants are deny-by-default under OWNER-GRANT-001: no role label, role array or
 * hierarchy rank confers any of these. An operation gated by one refuses until a
 * grant source answers for the caller (see CohortProfilesCapabilityGrantPort in
 * backend/src/cohort-profiles). The `release.*` and `ops.*` capabilities are
 * control-plane (platform scope); `profile.claims.read` is tenant scope.
 */
export const COHORT_PROFILE_CAPABILITIES = [
  'profile.claims.read',
  'profile.claims.check',
  'profile.budget.record',
  'profile.locale.admit',
  'ops.signal_inventory.approve',
  'ops.signal.read',
  'release.manifest.admit',
  'release.manifest.transition',
  'release.manifest.read',
  'release.cohort.read',
] as const;

export type CohortProfileCapability =
  (typeof COHORT_PROFILE_CAPABILITIES)[number];

/** Capabilities that are platform (control-plane) scope, never tenant scope. */
export const COHORT_PROFILE_PLATFORM_CAPABILITIES: ReadonlySet<CohortProfileCapability> =
  new Set<CohortProfileCapability>([
    'profile.claims.check',
    'profile.budget.record',
    'profile.locale.admit',
    'ops.signal_inventory.approve',
    'ops.signal.read',
    'release.manifest.admit',
    'release.manifest.transition',
    'release.manifest.read',
    'release.cohort.read',
  ]);
