/**
 * Platform contract capabilities (feature 93 FR-016, PROVISIONAL). Held only
 * through a verified operator roster entry; no role contains one.
 */
export const PLATFORM_CONTRACT_CAPABILITIES = [
  'platform.subscription_policy.read',
  'platform.subscription_policy.draft',
  'platform.subscription_policy.publish',
] as const;

export type PlatformContractCapability =
  (typeof PLATFORM_CONTRACT_CAPABILITIES)[number];
