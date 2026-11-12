import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import type { TvetCompetencyRuleVersion } from './tvet-competency-rule';
import type { TvetUnitProjectionRow } from './tvet-competency-progress-summary';

export type TvetAwardEligibility =
  | { result: 'no_rule' }
  | {
      result: 'eligible' | 'not_eligible';
      ruleVersionId: string;
      requiredUnitKeys: string[];
      unmetUnitKeys: string[];
      evidenceOutcomeIds: string[];
    };

/**
 * FR-012: read-only evaluation under the exact approved rule version. With
 * no award rule in force the answer is "no_rule"; nothing is ever issued.
 */
export function evaluateTvetAwardEligibility(
  rule: TvetCompetencyRuleVersion | null,
  rows: TvetUnitProjectionRow[],
): TvetAwardEligibility {
  if (!rule || !rule.awardRule) return { result: 'no_rule' };
  const required = [...rule.awardRule.requiredUnitKeys].sort();
  const unmet = required.filter((key) => {
    const row = rows.find((r) => r.unitKey === key);
    return !(
      row &&
      row.derivation.state === 'assessed' &&
      row.derivation.resultClass === 'competent'
    );
  });
  const evidence = rows
    .filter((r) => required.includes(r.unitKey))
    .flatMap((r) => r.derivation.componentOutcomeIds)
    .sort();
  return {
    result: unmet.length === 0 ? 'eligible' : 'not_eligible',
    ruleVersionId: rule.id,
    requiredUnitKeys: required,
    unmetUnitKeys: unmet,
    evidenceOutcomeIds: evidence,
  };
}

export const TVET_AWARD_DECISIONS = [
  'award',
  'refuse',
  'withdraw',
  'correct',
] as const;
export type TvetAwardDecisionKind = (typeof TVET_AWARD_DECISIONS)[number];

export interface TvetAwardDecisionInput {
  decision: TvetAwardDecisionKind;
  deciderStaffId: string;
  reason: string;
  ruleVersionId: string;
  baseDecisionId: string | null;
}

export interface TvetAwardDecisionPlan {
  decision: TvetAwardDecisionKind;
  ruleVersionId: string;
  evidenceOutcomeIds: string[];
  supersedes: string | null;
}

function forbidden(message: string): never {
  throw new DomainException(
    ErrorCode.COMPETENCY_AWARD_DECISION_FORBIDDEN,
    message,
  );
}

/**
 * FR-013: an award is a recorded human decision under the rule version and
 * evidence set; corrections/withdrawals append a superseding record. The
 * decider must be distinct from every assessor of record when the rule
 * requires independence.
 */
export function planTvetAwardDecision(
  rule: TvetCompetencyRuleVersion | null,
  eligibility: TvetAwardEligibility,
  input: TvetAwardDecisionInput,
  ctx: { latestDecisionId: string | null; assessorIdsOfRecord: string[] },
): TvetAwardDecisionPlan {
  if (!rule || eligibility.result === 'no_rule') {
    throw new DomainException(
      ErrorCode.COMPETENCY_AWARD_NO_RULE,
      'No award rule is in force',
    );
  }
  if (input.ruleVersionId !== rule.id) {
    throw new DomainException(
      ErrorCode.COMPETENCY_RULE_VERSION_STALE,
      'The decision names a rule version that is not in force',
    );
  }
  if (input.baseDecisionId !== ctx.latestDecisionId) {
    throw new DomainException(
      ErrorCode.COMPETENCY_DECISION_STALE_BASE,
      'Another decision was recorded since this one was prepared',
    );
  }
  if (input.reason.trim() === '') forbidden('A decision needs a reason');
  if (
    rule.assessorAuthority.requireIndependence &&
    ctx.assessorIdsOfRecord.includes(input.deciderStaffId)
  ) {
    forbidden('The award authority assessed this learner for a required unit');
  }
  if (input.decision === 'award' && eligibility.result !== 'eligible') {
    forbidden('The learner is not eligible under the rule');
  }
  if (
    (input.decision === 'withdraw' || input.decision === 'correct') &&
    !ctx.latestDecisionId
  ) {
    forbidden('There is no decision to withdraw or correct');
  }
  return {
    decision: input.decision,
    ruleVersionId: rule.id,
    evidenceOutcomeIds: eligibility.evidenceOutcomeIds,
    supersedes: ctx.latestDecisionId,
  };
}
