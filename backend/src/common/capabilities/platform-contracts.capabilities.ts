/**
 * Platform contract capabilities (feature 93 FR-016, PROVISIONAL). Held only
 * through a verified operator roster entry; no role contains one.
 */
export type PlatformContractCapability =
  | 'platform.subscription_policy.read'
  | 'platform.subscription_policy.draft'
  | 'platform.subscription_policy.publish';
