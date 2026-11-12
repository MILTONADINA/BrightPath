import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import type { TvetCompetencyAttemptPolicy } from './tvet-competency-rule';

export interface TvetPriorAttempt {
  attemptNo: number;
  openedAt: Date;
}

export interface TvetAttemptConditions {
  /** Reference to a settled fee; evaluated only when the policy requires cost. */
  costSettlementRef: string | null;
  /** Safety precondition keys the opener attests are met. */
  safetyConfirmed: string[];
}

export interface TvetAttemptPolicySnapshot {
  maxAttempts: number | null;
  windowDays: number | null;
  minIntervalDays: number | null;
  costRequired: boolean;
  safetyPreconditions: string[];
  appealRoute: string | null;
  remedialSupport: string | null;
  costSettlementRef: string | null;
  safetyConfirmed: string[];
}

export interface TvetAttemptOpening {
  attemptNo: number;
  supportOffered: string | null;
  snapshot: TvetAttemptPolicySnapshot;
}

const DAY_MS = 24 * 60 * 60 * 1000;

function precondition(
  message: string,
  missing: unknown,
  extra: Record<string, unknown> = {},
): never {
  throw new DomainException(
    ErrorCode.COMPETENCY_POLICY_PRECONDITION_FAILED,
    message,
    { missing, ...extra },
  );
}

/**
 * FR-009/FR-010: opening attempt n+1 is decided from the approved policy
 * snapshot only (server clock, never a client time). Exhaustion returns the
 * appeal route and remedial support instead of creating another attempt.
 * A first attempt is not a reassessment; any later one needs a policy.
 */
export function evaluateTvetAttemptOpening(
  policy: TvetCompetencyAttemptPolicy | null,
  prior: TvetPriorAttempt[],
  now: Date,
  conditions: TvetAttemptConditions,
): TvetAttemptOpening {
  const attemptNo = prior.reduce((m, a) => Math.max(m, a.attemptNo), 0) + 1;
  if (attemptNo > 1 && !policy) {
    precondition(
      'No approved reassessment policy is in force',
      'reassessment_policy',
    );
  }
  if (policy) {
    const exhausted = (reason: string): never => {
      throw new DomainException(
        ErrorCode.COMPETENCY_ATTEMPTS_EXHAUSTED,
        reason,
        {
          appealRoute: policy.appealRoute,
          remedialSupport: policy.remedialSupport,
        },
      );
    };
    if (prior.length >= policy.maxAttempts)
      exhausted('The attempt limit is reached');
    const first = prior.reduce<Date | null>(
      (min, a) => (min === null || a.openedAt < min ? a.openedAt : min),
      null,
    );
    if (
      policy.windowDays !== null &&
      first !== null &&
      now.getTime() >= first.getTime() + policy.windowDays * DAY_MS
    ) {
      exhausted('The reassessment window has closed');
    }
    // US-91.5: every unmet condition under a policy offers support + appeal.
    const offer = {
      appealRoute: policy.appealRoute,
      remedialSupport: policy.remedialSupport,
    };
    const latest = prior.reduce<Date | null>(
      (max, a) => (max === null || a.openedAt > max ? a.openedAt : max),
      null,
    );
    if (policy.minIntervalDays !== null && latest !== null) {
      const earliest = latest.getTime() + policy.minIntervalDays * DAY_MS;
      if (now.getTime() < earliest) {
        precondition(
          'The minimum interval since the last attempt has not passed',
          'min_interval',
          { ...offer, earliestPermittedAt: new Date(earliest).toISOString() },
        );
      }
    }
    if (policy.costRequired && !conditions.costSettlementRef) {
      precondition(
        'The policy requires a settled reassessment cost',
        'cost_settlement',
        offer,
      );
    }
    const unmet = policy.safetyPreconditions.filter(
      (p) => !conditions.safetyConfirmed.includes(p),
    );
    if (unmet.length > 0)
      precondition('Safety preconditions are not met', unmet, offer);
  }
  return {
    attemptNo,
    supportOffered: attemptNo > 1 ? (policy?.remedialSupport ?? null) : null,
    snapshot: {
      maxAttempts: policy?.maxAttempts ?? null,
      windowDays: policy?.windowDays ?? null,
      minIntervalDays: policy?.minIntervalDays ?? null,
      costRequired: policy?.costRequired ?? false,
      safetyPreconditions: policy?.safetyPreconditions ?? [],
      appealRoute: policy?.appealRoute ?? null,
      remedialSupport: policy?.remedialSupport ?? null,
      costSettlementRef: conditions.costSettlementRef,
      safetyConfirmed: [...conditions.safetyConfirmed].sort(),
    },
  };
}
