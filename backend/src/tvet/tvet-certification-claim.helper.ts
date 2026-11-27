/**
 * Feature 62 FR-007 (BP-BLUEPRINT-0499-001): the per-unit certification claim
 * shown in student competency progress. A claim exists ONLY when the latest
 * assessment carries a decision recorded under an exact certification rule
 * version (regulator authority + accreditor vocabulary + composition rule,
 * all data). The legacy assessor label `overall_result` is returned as-is on
 * the assessment row but never becomes a certification claim; with no bound
 * rule version the unit is `uncertified` (deny by default, no fallback).
 */

export type UnitCertificationStatus =
  'not_assessed' | 'uncertified' | 'competent' | 'not_yet_competent';

export interface BoundCertificationColumns {
  certification_rule_version_id?: string | null;
  certification_organization_id?: string | null;
  certification_outcome?: string | null;
  certification_result_term?: string | null;
}

export interface UnitCertificationClaim {
  status: UnitCertificationStatus;
  certification: {
    certification_rule_version_id: string;
    outcome: 'awarded' | 'not_awarded' | 'evidence_missing';
    result_term: string | null;
  } | null;
}

const OUTCOMES = new Set(['awarded', 'not_awarded', 'evidence_missing']);

/** Status bucket of one unit from its latest assessment (or none). */
export function unitCertificationClaim(
  latest: BoundCertificationColumns | null | undefined,
): UnitCertificationClaim {
  if (!latest) return { status: 'not_assessed', certification: null };
  const ruleId = latest.certification_rule_version_id;
  const outcome = latest.certification_outcome;
  if (
    typeof ruleId !== 'string' ||
    ruleId === '' ||
    typeof latest.certification_organization_id !== 'string' ||
    typeof outcome !== 'string' ||
    !OUTCOMES.has(outcome)
  ) {
    return { status: 'uncertified', certification: null };
  }
  const certification = {
    certification_rule_version_id: ruleId,
    outcome: outcome as 'awarded' | 'not_awarded' | 'evidence_missing',
    result_term:
      outcome === 'evidence_missing'
        ? null
        : (latest.certification_result_term ?? null),
  };
  if (outcome === 'awarded') return { status: 'competent', certification };
  if (outcome === 'not_awarded')
    return { status: 'not_yet_competent', certification };
  return { status: 'uncertified', certification };
}
