/** Legal basis a tenant relies on to process a minor's personal data. */
export type ConsentBasis =
  | 'school_authorization' // school acts under a data-processing agreement
  | 'verifiable_parental_consent'; // COPPA-style verifiable parental consent

/**
 * Per-tenant child-data-protection policy (COPPA / GDPR-K aligned). Stored in
 * `tenant_settings` under the `child_consent_policy` category. Enforcement is
 * OPT-IN: when no row exists the policy is disabled, so existing tenants keep
 * their current behaviour until they deliberately turn it on.
 */
export interface ChildConsentPolicy {
  enabled: boolean;
  /** A student younger than this (in years) is treated as a minor. */
  minorAgeThreshold: number;
  consentBasis: ConsentBasis;
  /** A minor may not be enrolled without a named guardian + contact channel. */
  requireGuardianForMinor: boolean;
}

export const CHILD_CONSENT_SETTING_CATEGORY = 'child_consent_policy';

export const DEFAULT_CHILD_CONSENT_POLICY: ChildConsentPolicy = {
  enabled: false,
  minorAgeThreshold: 13, // COPPA: a "child" is under 13
  consentBasis: 'school_authorization',
  requireGuardianForMinor: true,
};

export function clampInt(
  v: unknown,
  min: number,
  max: number,
  fallback: number,
): number {
  const n = Math.trunc(Number(v));
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}
