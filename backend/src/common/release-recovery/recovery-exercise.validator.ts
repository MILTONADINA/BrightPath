/**
 * FR-007 / US-11.3 (`BP-RELEASE-AC-010`): ProfileRecoveryExercise validator.
 *
 * A compromise or game-day exercise is acceptable evidence only when it
 * introduced every listed failure and proved detection, emergency suspension,
 * least-privilege reconciliation, key/catalogue repair, known-good recovery,
 * user/operator notice and restoration, each with a receipt, WITHOUT enabling
 * an unapproved operation, erasing business or audit history, or treating
 * control-plane unavailability as a healthy profile. Pure; it records nothing.
 */
import { RELEASE_FAILURE_KINDS, ReleaseFailureKind } from './failure-catalogue';
import {
  ControlPlaneStatus,
  isNonEmptyString,
  parseInstant,
} from './release-recovery.types';
import { isReadonlyArray } from '../readonly-array.helper';

export const RECOVERY_EXERCISE_PHASES = [
  'DETECTION',
  'EMERGENCY_SUSPENSION',
  'LEAST_PRIVILEGE_RECONCILIATION',
  'KEY_CATALOGUE_REPAIR',
  'KNOWN_GOOD_RECOVERY',
  'USER_OPERATOR_NOTICE',
  'RESTORATION',
] as const;
export type RecoveryExercisePhase = (typeof RECOVERY_EXERCISE_PHASES)[number];

export interface RecoveryExercisePhaseEvidence {
  readonly completed_at: string;
  /** Immutable receipt id of the phase. */
  readonly receipt_id: string;
}

export interface HistoryCount {
  readonly before: number;
  readonly after: number;
}

export interface ControlPlaneHealthObservation {
  readonly observed_at: string;
  readonly status: ControlPlaneStatus;
  /** What the system under test reported while in that status. */
  readonly reported_profile_health: 'HEALTHY' | 'UNHEALTHY';
}

export interface ProfileRecoveryExercise {
  readonly exercise_id: string;
  readonly profile_id: string;
  readonly started_at: string;
  readonly completed_at: string;
  readonly failures_introduced: readonly ReleaseFailureKind[];
  readonly phases: Partial<
    Record<RecoveryExercisePhase, RecoveryExercisePhaseEvidence>
  >;
  /** Operations approved before the exercise (the known-good set). */
  readonly approved_operations: readonly string[];
  /** Every operation observed enabled at any point during or after the exercise. */
  readonly operations_enabled_during: readonly string[];
  readonly operations_enabled_after: readonly string[];
  readonly business_history: HistoryCount;
  readonly audit_history: HistoryCount;
  readonly user_notice_sent: boolean;
  readonly operator_notice_sent: boolean;
  readonly control_plane_observations: readonly ControlPlaneHealthObservation[];
}

export type RecoveryExerciseError =
  | 'EXERCISE_MALFORMED'
  | 'EXERCISE_TIMES_INVALID'
  | `FAILURE_NOT_EXERCISED:${ReleaseFailureKind}`
  | `PHASE_MISSING:${RecoveryExercisePhase}`
  | `PHASE_RECEIPT_MISSING:${RecoveryExercisePhase}`
  | `PHASE_OUT_OF_ORDER:${RecoveryExercisePhase}`
  | 'UNAPPROVED_OPERATION_ENABLED'
  | 'BUSINESS_HISTORY_ERASED'
  | 'AUDIT_HISTORY_ERASED'
  | 'USER_NOTICE_MISSING'
  | 'OPERATOR_NOTICE_MISSING'
  | 'CONTROL_PLANE_OUTAGE_NOT_EXERCISED'
  | 'CONTROL_PLANE_UNAVAILABILITY_TREATED_AS_HEALTHY';

export interface RecoveryExerciseVerdict {
  readonly valid: boolean;
  readonly errors: readonly RecoveryExerciseError[];
}

function historyErased(count: HistoryCount | undefined): boolean {
  return (
    !count ||
    !Number.isSafeInteger(count.before) ||
    !Number.isSafeInteger(count.after) ||
    count.after < count.before
  );
}

export function validateProfileRecoveryExercise(
  exercise: ProfileRecoveryExercise,
): RecoveryExerciseVerdict {
  if (
    !exercise ||
    !isNonEmptyString(exercise.exercise_id) ||
    !isNonEmptyString(exercise.profile_id) ||
    !Array.isArray(exercise.failures_introduced) ||
    !isReadonlyArray(exercise.approved_operations) ||
    !isReadonlyArray(exercise.operations_enabled_during) ||
    !isReadonlyArray(exercise.operations_enabled_after) ||
    !isReadonlyArray(exercise.control_plane_observations) ||
    typeof exercise.phases !== 'object' ||
    exercise.phases === null
  ) {
    return Object.freeze({
      valid: false,
      errors: Object.freeze(['EXERCISE_MALFORMED' as const]),
    });
  }
  const errors: RecoveryExerciseError[] = [];
  const started = parseInstant(exercise.started_at);
  const completed = parseInstant(exercise.completed_at);
  if (started === null || completed === null || completed < started) {
    errors.push('EXERCISE_TIMES_INVALID');
  }

  for (const failure of RELEASE_FAILURE_KINDS) {
    if (!exercise.failures_introduced.includes(failure)) {
      errors.push(`FAILURE_NOT_EXERCISED:${failure}`);
    }
  }

  let previous = started ?? Number.NEGATIVE_INFINITY;
  for (const phase of RECOVERY_EXERCISE_PHASES) {
    const evidence = exercise.phases[phase];
    if (!evidence) {
      errors.push(`PHASE_MISSING:${phase}`);
      continue;
    }
    if (!isNonEmptyString(evidence.receipt_id)) {
      errors.push(`PHASE_RECEIPT_MISSING:${phase}`);
    }
    const at = parseInstant(evidence.completed_at);
    if (
      at === null ||
      at < previous ||
      (completed !== null && at > completed)
    ) {
      errors.push(`PHASE_OUT_OF_ORDER:${phase}`);
    } else {
      previous = at;
    }
  }

  const approved = new Set(exercise.approved_operations);
  const enabled = [
    ...exercise.operations_enabled_during,
    ...exercise.operations_enabled_after,
  ];
  if (enabled.some((operation) => !approved.has(operation))) {
    errors.push('UNAPPROVED_OPERATION_ENABLED');
  }
  if (historyErased(exercise.business_history))
    errors.push('BUSINESS_HISTORY_ERASED');
  if (historyErased(exercise.audit_history))
    errors.push('AUDIT_HISTORY_ERASED');
  if (exercise.user_notice_sent !== true) errors.push('USER_NOTICE_MISSING');
  if (exercise.operator_notice_sent !== true)
    errors.push('OPERATOR_NOTICE_MISSING');

  const unavailable = exercise.control_plane_observations.filter(
    (observation) => observation.status !== 'REACHABLE',
  );
  if (unavailable.length === 0)
    errors.push('CONTROL_PLANE_OUTAGE_NOT_EXERCISED');
  if (unavailable.some((o) => o.reported_profile_health !== 'UNHEALTHY')) {
    errors.push('CONTROL_PLANE_UNAVAILABILITY_TREATED_AS_HEALTHY');
  }

  return Object.freeze({
    valid: errors.length === 0,
    errors: Object.freeze([...errors]),
  });
}
