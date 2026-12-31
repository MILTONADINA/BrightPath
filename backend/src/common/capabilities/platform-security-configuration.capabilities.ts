/**
 * INV-AUTHZ-596: the roster duties of the two platform security configurations
 * (feature 33 FR-031, FR-032). One duty drafts, another approves; the signed
 * operator roster names each on its own.
 */
export const SECURITY_CONFIGURATION_DUTIES = Object.freeze({
  'platform.security_profile': {
    draft: 'platform.security_profile.draft',
    approve: 'platform.security_profile.approve',
  },
  'platform.redirect_allowlist': {
    draft: 'platform.redirect_allowlist.draft',
    approve: 'platform.redirect_allowlist.approve',
  },
} as const);

export type SecurityConfigurationFamily =
  keyof typeof SECURITY_CONFIGURATION_DUTIES;

export type SecurityConfigurationDuty =
  (typeof SECURITY_CONFIGURATION_DUTIES)[SecurityConfigurationFamily][
    'draft' | 'approve'];
