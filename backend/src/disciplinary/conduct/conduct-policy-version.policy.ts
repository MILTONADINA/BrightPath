import { ConductGateError } from './conduct-errors';

/**
 * FR-015 / US-60.7 (BP-BLUEPRINT-0744-001): conduct policy is versioned by
 * competent jurisdiction and school authority. A decision denies when the exact
 * applicable version is missing, expired or lacks a required element. Only the
 * dependent decision refuses; the missing element is named; no default rule is
 * invented.
 */
export interface ConductPolicyVersion {
  id: string;
  jurisdiction: string;
  schoolAuthorityId: string;
  effectiveFrom: string;
  effectiveUntil: string | null;
  approvedAt: string | null;
  violationVocabulary: readonly string[];
  proofStandard: string | null;
  decisionAuthority: string | null;
  outcomeRule: string | null;
  durationRule: string | null;
  repeatTreatment: string | null;
  academicIntegrityTreatment: string | null;
  /** Explicitly decided: true or false, never null. */
  restorativeOptionAvailable: boolean | null;
  appealWindowDays: number | null;
  allowedOutcomeTypes: readonly string[];
}

/** Elements a decision needs. Each is checked by name so a refusal can name it. */
const REQUIRED_ELEMENTS = [
  'violationVocabulary',
  'proofStandard',
  'decisionAuthority',
  'outcomeRule',
  'durationRule',
  'repeatTreatment',
  'academicIntegrityTreatment',
  'restorativeOptionAvailable',
  'appealWindowDays',
] as const;

export type RequiredPolicyElement = (typeof REQUIRED_ELEMENTS)[number];

function isPresent(policy: ConductPolicyVersion, key: RequiredPolicyElement) {
  const value = policy[key];
  if (key === 'violationVocabulary') {
    return Array.isArray(value) && value.length > 0;
  }
  if (key === 'restorativeOptionAvailable') {
    return typeof value === 'boolean';
  }
  if (key === 'appealWindowDays') {
    return typeof value === 'number' && Number.isInteger(value) && value > 0;
  }
  return typeof value === 'string' && value.trim() !== '';
}

/** Names of required elements the policy does not decide. */
export function missingPolicyElements(
  policy: ConductPolicyVersion,
): RequiredPolicyElement[] {
  return REQUIRED_ELEMENTS.filter((key) => !isPresent(policy, key));
}

/**
 * Select the one competent version for a jurisdiction and school authority at
 * an instant: approved, effective, not expired, latest effectiveFrom wins.
 */
export function selectCompetentPolicy(
  versions: readonly ConductPolicyVersion[],
  jurisdiction: string,
  schoolAuthorityId: string,
  at: Date,
): ConductPolicyVersion {
  const candidates = versions
    .filter(
      (v) =>
        v.jurisdiction === jurisdiction &&
        v.schoolAuthorityId === schoolAuthorityId &&
        v.approvedAt !== null,
    )
    .filter((v) => Date.parse(v.effectiveFrom) <= at.getTime())
    .sort((a, b) => Date.parse(b.effectiveFrom) - Date.parse(a.effectiveFrom));
  const selected = candidates[0];
  if (!selected) {
    throw new ConductGateError(
      'POLICY_MISSING',
      'No approved conduct policy applies to this school and jurisdiction',
    );
  }
  if (
    selected.effectiveUntil !== null &&
    Date.parse(selected.effectiveUntil) <= at.getTime()
  ) {
    throw new ConductGateError(
      'POLICY_EXPIRED',
      'The applicable conduct policy has expired',
    );
  }
  return selected;
}

/**
 * Gate one dependent decision on its policy. Throws a coded refusal naming the
 * missing element, and never returns a default.
 */
export function assertPolicyCoversDecision(
  policy: ConductPolicyVersion,
  at: Date,
): ConductPolicyVersion {
  if (
    policy.effectiveUntil !== null &&
    Date.parse(policy.effectiveUntil) <= at.getTime()
  ) {
    throw new ConductGateError(
      'POLICY_EXPIRED',
      'The applicable conduct policy has expired',
    );
  }
  const missing = missingPolicyElements(policy);
  if (missing.length > 0) {
    throw new ConductGateError(
      'POLICY_MISSING',
      `Conduct policy does not decide: ${missing.join(', ')}`,
    );
  }
  return policy;
}
