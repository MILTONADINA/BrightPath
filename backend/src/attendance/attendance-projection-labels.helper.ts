// BP-ATTENDANCE-PROJECTION-001 (FR-013, FR-014, US-31.3): every attendance
// projection names its period, tenant timezone, bound policy version, the
// treatment of UNMARKED and excused marks, its completeness, and the fact that
// no decision is derived from it.
//
// Treatments the specification and BLUEPRINT.md leave to school policy are
// labelled, not invented:
// - excused: the published policy configuration (sessions, statuses,
//   correction_window_days) names no excused rule, so excusedTreatment is
//   POLICY_UNDEFINED. The figures still state the basis actually applied
//   (excused marks counted in the denominator, not the numerator) so a reader
//   can recompute under another rule.
// - weighted-credit and accommodation rules have no approved source, so they
//   are UNAVAILABLE and never computed.
import type { AttendanceProjection } from './attendance-projection-counts.helper';

export interface AttendancePolicyVersionRef {
  id: string;
  versionNo: number;
}

/** BOUND: a published policy of the cohort's school is in force for the read. */
export type AttendancePolicyState =
  | 'BOUND'
  | 'POLICY_UNPUBLISHED'
  | 'POLICY_SCOPE_UNRESOLVED';

export type AttendanceIncompleteReason =
  | 'NO_DENOMINATOR'
  | 'POLICY_UNPUBLISHED'
  | 'POLICY_SCOPE_UNRESOLVED'
  | 'UNMARKED_EXCLUDED'
  | 'UNCOMMITTED_SESSIONS'
  | 'CHANGED_POLICY';

export interface AttendanceProjectionPeriod {
  /** Inclusive local date (YYYY-MM-DD) or null when the read has no lower bound. */
  from: string | null;
  /** Inclusive local date (YYYY-MM-DD) or null when the read has no upper bound. */
  to: string | null;
}

export interface AttendanceProjectionLabels {
  period: AttendanceProjectionPeriod;
  timezone: string;
  policyVersion: AttendancePolicyVersionRef | null;
  policyState: AttendancePolicyState;
  completeness: 'COMPLETE' | 'INCOMPLETE';
  incompleteReasons: AttendanceIncompleteReason[];
  /** Each counted unit is one learner mark in one session. */
  sessionAggregation: 'PER_LEARNER_SESSION_MARK';
  unmarkedTreatment: 'EXCLUDED_NOT_ABSENT';
  excusedTreatment: 'POLICY_UNDEFINED';
  excusedAppliedBasis: 'COUNTED_IN_DENOMINATOR_NOT_NUMERATOR';
  weightedCredit: 'UNAVAILABLE';
  accommodation: 'UNAVAILABLE';
  /** No truancy, conduct, risk or progression decision is derived. */
  decisionUse: 'NONE';
}

export interface LabelledAttendanceProjection
  extends AttendanceProjection,
    AttendanceProjectionLabels {
  /**
   * The rate a reader may rely on: null when there is no denominator or no
   * bound policy. `attendanceRate` stays numeric for existing consumers only.
   */
  labelledRate: number | null;
}

export interface AttendanceLabelContext {
  period: AttendanceProjectionPeriod;
  timezone: string;
  policy: AttendancePolicyVersionRef | null;
  /** False when the read spans no single school, so no one policy can bind it. */
  policyScopeResolved: boolean;
  /** Reasons only the caller can see (uncommitted sessions, changed policy). */
  extraIncompleteReasons?: AttendanceIncompleteReason[];
}

function policyStateOf(ctx: AttendanceLabelContext): AttendancePolicyState {
  if (!ctx.policyScopeResolved) return 'POLICY_SCOPE_UNRESOLVED';
  return ctx.policy ? 'BOUND' : 'POLICY_UNPUBLISHED';
}

/** YYYY-MM-DD of a date-only value, or null. */
export function projectionDate(value: Date | undefined | null): string | null {
  return value ? value.toISOString().slice(0, 10) : null;
}

export function labelAttendanceProjection(
  projection: AttendanceProjection,
  ctx: AttendanceLabelContext,
): LabelledAttendanceProjection {
  const policyState = policyStateOf(ctx);
  const reasons = new Set<AttendanceIncompleteReason>();
  if (projection.denominator === 0) reasons.add('NO_DENOMINATOR');
  if (policyState !== 'BOUND') reasons.add(policyState);
  if (projection.exclusions > 0) reasons.add('UNMARKED_EXCLUDED');
  for (const reason of ctx.extraIncompleteReasons ?? []) reasons.add(reason);

  const rateState =
    policyState !== 'BOUND'
      ? 'POLICY_UNPUBLISHED'
      : projection.denominator === 0
        ? 'NO_MARKED_ENTRIES'
        : 'COMPUTED';
  const incompleteReasons = [...reasons].sort();
  return {
    ...projection,
    rateState,
    labelledRate: rateState === 'COMPUTED' ? projection.attendanceRate : null,
    period: ctx.period,
    timezone: ctx.timezone,
    policyVersion: policyState === 'BOUND' ? ctx.policy : null,
    policyState,
    completeness: incompleteReasons.length === 0 ? 'COMPLETE' : 'INCOMPLETE',
    incompleteReasons,
    sessionAggregation: 'PER_LEARNER_SESSION_MARK',
    unmarkedTreatment: 'EXCLUDED_NOT_ABSENT',
    excusedTreatment: 'POLICY_UNDEFINED',
    excusedAppliedBasis: 'COUNTED_IN_DENOMINATOR_NOT_NUMERATOR',
    weightedCredit: 'UNAVAILABLE',
    accommodation: 'UNAVAILABLE',
    decisionUse: 'NONE',
  };
}
