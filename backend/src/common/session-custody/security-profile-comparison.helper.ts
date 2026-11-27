/**
 * BPA-SESSION-CUSTODY - activation comparison of the effective configuration
 * against the exact approved profile version (FR-005, US-34.2). Pure.
 *
 * Spec: features/feature-34-session-custody.md (FR-005, Edge Cases,
 * Observability "evidence_max_age_seconds").
 */
import type {
  EffectiveSecurityConfig,
  ParameterValue,
  ProfileEntryRule,
  SecurityParameterKey,
  SecurityProfileVersion,
} from './security-profile.helper';
import { SECURITY_PARAMETER_KEYS } from './security-profile.helper';

/** A provider feature the hosted project has been shown to support. */
export interface ProviderFeatureEvidence {
  readonly feature: string;
  readonly evidenceId: string;
}

export interface ProfileComparisonInput {
  readonly effective: EffectiveSecurityConfig;
  /** null = no approved profile version is bound (activation refused). */
  readonly profile: SecurityProfileVersion | null;
  readonly providerEvidence: readonly ProviderFeatureEvidence[];
  /** Creation time of the newest receipt backing activation, if any. */
  readonly evidenceCreatedAt?: Date | null;
  /** Caller-supplied clock; this module never reads time itself. */
  readonly now: Date;
}

export interface ProfileComparisonVerdict {
  readonly ok: boolean;
  readonly profileId: string | null;
  readonly profileVersion: number | null;
  /** Configured or compiled parameters without an approved entry. */
  readonly unbound: readonly SecurityParameterKey[];
  /** Approved entries whose configured value is missing. */
  readonly unconfigured: readonly SecurityParameterKey[];
  /** Configured values outside the approved set or range. */
  readonly outOfSet: readonly SecurityParameterKey[];
  readonly unsupportedFeatures: readonly string[];
  readonly profileMissing: boolean;
  readonly evidenceStale: boolean;
}

export function valueSatisfiesRule(
  value: ParameterValue,
  rule: ProfileEntryRule,
): boolean {
  if ('allowed' in rule) return rule.allowed.includes(value);
  return typeof value === 'number' && value >= rule.min && value <= rule.max;
}

export function compareWithApprovedProfile(
  input: ProfileComparisonInput,
): ProfileComparisonVerdict {
  const { profile, effective } = input;
  const unbound: SecurityParameterKey[] = [];
  const unconfigured: SecurityParameterKey[] = [];
  const outOfSet: SecurityParameterKey[] = [];
  const entries = profile?.parameters.entries ?? {};
  for (const key of SECURITY_PARAMETER_KEYS) {
    const eff = effective[key];
    const rule = entries[key];
    const configured = eff !== undefined && eff.value !== null;
    if (eff?.origin === 'compiled') {
      unbound.push(key);
    } else if (configured && rule === undefined) {
      unbound.push(key);
    } else if (!configured && rule !== undefined) {
      unconfigured.push(key);
    } else if (configured && rule && !valueSatisfiesRule(eff.value!, rule)) {
      outOfSet.push(key);
    }
  }
  const supported = new Set(
    input.providerEvidence
      .filter((e) => e.evidenceId.length > 0)
      .map((e) => e.feature),
  );
  const unsupportedFeatures = (
    profile?.parameters.required_provider_features ?? []
  ).filter((f) => !supported.has(f));
  const evidenceStale = isEvidenceStale(
    profile,
    input.evidenceCreatedAt,
    input.now,
  );
  const profileMissing = profile === null;
  return {
    ok:
      !profileMissing &&
      !evidenceStale &&
      unbound.length === 0 &&
      unconfigured.length === 0 &&
      outOfSet.length === 0 &&
      unsupportedFeatures.length === 0,
    profileId: profile?.profileId ?? null,
    profileVersion: profile?.version ?? null,
    unbound,
    unconfigured,
    outOfSet,
    unsupportedFeatures,
    profileMissing,
    evidenceStale,
  };
}

/**
 * A profile without a positive evidence_max_age_seconds refuses activation;
 * absent evidence is not stale here (the receipt check owns that).
 */
function isEvidenceStale(
  profile: SecurityProfileVersion | null,
  createdAt: Date | null | undefined,
  now: Date,
): boolean {
  if (profile === null) return false;
  if (!(profile.evidenceMaxAgeSeconds > 0)) return true;
  if (!createdAt) return false;
  const ageSeconds = (now.getTime() - createdAt.getTime()) / 1000;
  return ageSeconds > profile.evidenceMaxAgeSeconds;
}

/** Counts only: the readiness block never carries a value (API Requirements). */
export function summariseComparison(v: ProfileComparisonVerdict) {
  return {
    profileVersion: v.profileVersion,
    unboundConstants: v.unbound.length,
    outOfSet: v.outOfSet.length,
    unconfigured: v.unconfigured.length,
    unsupportedFeatures: v.unsupportedFeatures.length,
    activationAllowed: v.ok,
  };
}
