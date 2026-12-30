import { PLATFORM_MIN_COHORT } from './alumni-metric-definition.helper';

/**
 * FR-011 / US-49.5. A marketing outcome claim ("90% of alumni are employed")
 * needs a statistically valid, sufficiently aggregated, authorized basis
 * with methodology and period, and carries no identifiable profile data.
 * Nonresponse is never counted as unemployment (nor as employment).
 */
export interface MarketingClaimInput {
  methodology_ref?: string | null;
  period_start?: Date | null;
  period_end?: Date | null;
  authorization_ref?: string | null;
  cohort_size?: number | null;
  denominator?: number | null;
  nonresponse_count?: number | null;
  nonresponse_treatment?:
    'SEPARATE' | 'AS_UNEMPLOYED' | 'AS_EMPLOYED' | 'EXCLUDED';
  includes_profile_data?: boolean;
  /** OWNER-OUTCOME-001: no value, efficacy or adoption claim in V1. */
  profile_allows_outcome_claims?: boolean;
}

export type MarketingClaimRejection =
  | 'OWNER_OUTCOME_001_NO_OUTCOME_CLAIM'
  | 'METHODOLOGY_MISSING'
  | 'PERIOD_MISSING'
  | 'AUTHORIZATION_MISSING'
  | 'INSUFFICIENT_AGGREGATION'
  | 'DENOMINATOR_MISSING'
  | 'NONRESPONSE_NOT_SEPARATE'
  | 'IDENTIFIABLE_PROFILE_DATA';

export function marketingClaimRejections(
  claim: MarketingClaimInput,
): MarketingClaimRejection[] {
  const reasons: MarketingClaimRejection[] = [];
  if (claim.profile_allows_outcome_claims !== true) {
    reasons.push('OWNER_OUTCOME_001_NO_OUTCOME_CLAIM');
  }
  if (!claim.methodology_ref) reasons.push('METHODOLOGY_MISSING');
  if (
    !claim.period_start ||
    !claim.period_end ||
    claim.period_start.getTime() > claim.period_end.getTime()
  ) {
    reasons.push('PERIOD_MISSING');
  }
  if (!claim.authorization_ref) reasons.push('AUTHORIZATION_MISSING');
  if (!claim.cohort_size || claim.cohort_size < PLATFORM_MIN_COHORT) {
    reasons.push('INSUFFICIENT_AGGREGATION');
  }
  if (!claim.denominator || claim.denominator < (claim.cohort_size ?? 0)) {
    // The approved denominator is the whole cohort, nonrespondents included.
    reasons.push('DENOMINATOR_MISSING');
  }
  if (
    claim.nonresponse_treatment !== 'SEPARATE' ||
    claim.nonresponse_count == null
  ) {
    reasons.push('NONRESPONSE_NOT_SEPARATE');
  }
  if (claim.includes_profile_data !== false)
    reasons.push('IDENTIFIABLE_PROFILE_DATA');
  return reasons;
}

export function marketingClaimValid(claim: MarketingClaimInput): boolean {
  return marketingClaimRejections(claim).length === 0;
}
