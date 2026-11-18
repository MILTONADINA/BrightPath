import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import { classifyTvetOutcomeValue } from './tvet-competency-derivation';
import type {
  TvetAwaitedEvidence,
  TvetComponentOutcome,
} from './tvet-competency-derivation';
import type { TvetCompetencyRuleVersion } from './tvet-competency-rule';

/** A qualification/grant row; external grants serve small institutions. */
export interface TvetAssessorQualification {
  ruleVersionId: string | null;
  unitKey: string | null;
  validFrom: Date;
  validUntil: Date | null;
  external: boolean;
}

export interface TvetAssessorContext {
  staffId: string;
  qualifications: TvetAssessorQualification[];
  /** O-91-1: an assessor is never the trainer of the same learner for the unit. */
  trainerOfLearnerForUnit: boolean;
  declaredConflict: boolean;
}

function current(q: TvetAssessorQualification, now: Date): boolean {
  return (
    q.validFrom.getTime() <= now.getTime() &&
    (q.validUntil === null || q.validUntil.getTime() > now.getTime())
  );
}

/**
 * FR-007: qualification currency and independence come from the rule's
 * assessor authority, never from a role label.
 */
export function assertTvetAssessorAuthorized(
  rule: TvetCompetencyRuleVersion,
  ctx: TvetAssessorContext,
  target: { unitKey: string; now: Date },
): void {
  const authority = rule.assessorAuthority;
  if (authority.requireQualification) {
    const ok = ctx.qualifications.some(
      (q) =>
        current(q, target.now) &&
        (q.ruleVersionId === null || q.ruleVersionId === rule.id) &&
        (q.unitKey === null || q.unitKey === target.unitKey) &&
        (q.ruleVersionId !== null || q.unitKey !== null),
    );
    if (!ok) {
      throw new DomainException(
        ErrorCode.COMPETENCY_ASSESSOR_NOT_QUALIFIED,
        'The assessor holds no current qualification for this unit and rule',
      );
    }
  }
  if (authority.requireIndependence) {
    if (ctx.trainerOfLearnerForUnit || ctx.declaredConflict) {
      throw new DomainException(
        ErrorCode.COMPETENCY_ASSESSOR_NOT_INDEPENDENT,
        ctx.trainerOfLearnerForUnit
          ? 'The assessor trains this learner for this unit'
          : 'The assessor has a declared conflict of interest',
      );
    }
  }
}

/**
 * Outcomes are immutable: one assessor records one outcome per component per
 * attempt. A second record by the same assessor is refused, not overwritten.
 */
export function assertTvetOutcomeNotRecorded(
  existing: Pick<TvetComponentOutcome, 'componentKey' | 'assessorId'>[],
  componentKey: string,
  staffId: string,
): void {
  if (
    existing.some(
      (o) => o.componentKey === componentKey && o.assessorId === staffId,
    )
  ) {
    throw new DomainException(
      ErrorCode.COMPETENCY_OUTCOME_IMMUTABLE,
      'This assessor already recorded this component for the attempt',
    );
  }
}

/** The value must be exactly one of the rule's vocabulary values. */
export function assertTvetVocabularyValue(
  rule: TvetCompetencyRuleVersion,
  value: string,
): void {
  classifyTvetOutcomeValue(rule, value);
}

/**
 * When the rule requires a second assessor, a component with fewer than two
 * distinct valid assessors is still `pending` (never derived on one opinion).
 */
export function tvetSecondAssessorAwaited(
  rule: TvetCompetencyRuleVersion,
  outcomes: TvetComponentOutcome[],
): TvetAwaitedEvidence {
  const awaited: TvetAwaitedEvidence = {};
  if (!rule.assessorAuthority.requireSecondAssessor) return awaited;
  for (const key of rule.composition.components) {
    const assessors = new Set(
      outcomes
        .filter((o) => o.componentKey === key && !o.invalidated)
        .map((o) => o.assessorId),
    );
    if (assessors.size < 2) awaited[key] = 'pending';
  }
  return awaited;
}
