/**
 * FR-007 (`BP-RELEASE-RECOVERY-001`): the nine release failures, each with a
 * named detection signal, authority, bounded containment, reconciliation,
 * rollback/forward-recovery decision, communication and immutable receipt kind.
 *
 * Sources: feature 11 "Failure Modes & Recovery", "Observability & Operations"
 * and ADR-007 s.5, s.9, s.10 and "Failure behavior". Authorities are named as
 * capabilities, not people or roles: ADR-007 still lists emergency-disable,
 * recovery and promotion authority as pending owner decisions. No record can
 * enable an operation; `enables_new_operations` is false by construction.
 */
import {
  PROFILE_INVALID_OR_EXPIRED_TOTAL,
  PROFILE_ROLLBACK_REFUSED_TOTAL,
  SERVICE_PAUSED_USER_STATE,
} from './release-recovery.types';

export const RELEASE_FAILURE_KINDS = [
  'SUSPENSION',
  'EMERGENCY_DISABLE',
  'MANIFEST_OR_KEY_COMPROMISE',
  'CORRUPT_CATALOGUE',
  'PARTIAL_DEPLOYMENT',
  'MIGRATION_FAILURE',
  'CONFIGURATION_DRIFT',
  'LOST_ACTIVATION_RESPONSE',
  'CONTROL_PLANE_OUTAGE',
] as const;
export type ReleaseFailureKind = (typeof RELEASE_FAILURE_KINDS)[number];

export type RecoveryAuthority =
  | 'EMERGENCY_SUSPENSION_AUTHORITY'
  | 'COMPROMISE_RECOVERY_ROOT_AUTHORITY'
  | 'ORDINARY_PROMOTION_AUTHORITY'
  | 'LEAST_PRIVILEGE_RECONCILIATION_AUTHORITY';

export type RecoveryDecisionKind =
  | 'RESTORE_ADMITTED_SUCCESSOR_PAIR'
  | 'ROLL_FORWARD_OR_BACK_PER_REHEARSED_PLAN'
  | 'RESOLVE_TO_COMMITTED_STATE'
  | 'HOLD_DENIED_UNTIL_AUTHORITY_RESTORED';

export type ReleaseReceiptKind =
  | 'PROFILE_TRANSITION_RECEIPT'
  | 'EMERGENCY_ACTION_RECEIPT'
  | 'COMPROMISE_RECOVERY_RECEIPT'
  | 'DEPLOYMENT_RECOVERY_RECEIPT'
  | 'LOST_RESPONSE_RECONCILIATION_RECEIPT'
  | 'CONTROL_PLANE_OUTAGE_RECEIPT';

export interface ReleaseFailureRecord {
  readonly failure: ReleaseFailureKind;
  readonly detection_signal: string;
  readonly metric: string | null;
  readonly authority: RecoveryAuthority;
  readonly bounded_containment: string;
  readonly reconciliation: string;
  readonly recovery_decision: RecoveryDecisionKind;
  readonly user_communication: string;
  readonly operator_communication: string;
  readonly receipt_kind: ReleaseReceiptKind;
  /** Receipts are append-only; history is never erased. */
  readonly receipt_immutable: true;
  readonly enables_new_operations: false;
  /** Control-plane unavailability is never treated as a healthy profile. */
  readonly treats_unavailability_as_healthy: false;
}

const PAUSED = `${SERVICE_PAUSED_USER_STATE}: "Service paused for this school"`;
const DENIED = 'Affected operations denied';

function record(
  fields: Omit<
    ReleaseFailureRecord,
    | 'receipt_immutable'
    | 'enables_new_operations'
    | 'treats_unavailability_as_healthy'
  >,
): ReleaseFailureRecord {
  return Object.freeze({
    ...fields,
    receipt_immutable: true as const,
    enables_new_operations: false as const,
    treats_unavailability_as_healthy: false as const,
  });
}

export const RELEASE_FAILURE_CATALOGUE: Readonly<
  Record<ReleaseFailureKind, ReleaseFailureRecord>
> = Object.freeze({
  SUSPENSION: record({
    failure: 'SUSPENSION',
    detection_signal: 'bad rollout signal for the exact manifest/scope',
    metric: PROFILE_INVALID_OR_EXPIRED_TOTAL,
    authority: 'EMERGENCY_SUSPENSION_AUTHORITY',
    bounded_containment:
      'ENABLED -> SUSPENDED for the exact manifest/scope only',
    reconciliation: 'in-flight effects resolved by existing intent/effect id',
    recovery_decision: 'ROLL_FORWARD_OR_BACK_PER_REHEARSED_PLAN',
    user_communication: PAUSED,
    operator_communication: 'page on profile_invalid_or_expired_total > 0',
    receipt_kind: 'PROFILE_TRANSITION_RECEIPT',
  }),
  EMERGENCY_DISABLE: record({
    failure: 'EMERGENCY_DISABLE',
    detection_signal: 'operator-declared incident on named operations',
    metric: null,
    authority: 'EMERGENCY_SUSPENSION_AUTHORITY',
    bounded_containment:
      'remove named operations only; never add; review-by instant',
    reconciliation:
      'least-privilege reconciliation of already-admitted effects',
    recovery_decision: 'RESTORE_ADMITTED_SUCCESSOR_PAIR',
    user_communication: DENIED,
    operator_communication: 'incident notice with review-by instant',
    receipt_kind: 'EMERGENCY_ACTION_RECEIPT',
  }),
  MANIFEST_OR_KEY_COMPROMISE: record({
    failure: 'MANIFEST_OR_KEY_COMPROMISE',
    detection_signal: 'verifier refusal or key-registry compromise signal',
    metric: PROFILE_INVALID_OR_EXPIRED_TOTAL,
    authority: 'COMPROMISE_RECOVERY_ROOT_AUTHORITY',
    bounded_containment:
      'emergency suspension; affected new admissions prevented',
    reconciliation: 'least-privilege reconciliation; evidence preserved',
    recovery_decision: 'RESTORE_ADMITTED_SUCCESSOR_PAIR',
    user_communication: PAUSED,
    operator_communication:
      'compromise incident; known-good trust root retained',
    receipt_kind: 'COMPROMISE_RECOVERY_RECEIPT',
  }),
  CORRUPT_CATALOGUE: record({
    failure: 'CORRUPT_CATALOGUE',
    detection_signal: 'catalogue digest mismatch at admission or readiness',
    metric: PROFILE_INVALID_OR_EXPIRED_TOTAL,
    authority: 'COMPROMISE_RECOVERY_ROOT_AUTHORITY',
    bounded_containment: 'no executable operation for the mismatched pair',
    reconciliation: 'catalogue repair from the reviewed build receipt',
    recovery_decision: 'RESTORE_ADMITTED_SUCCESSOR_PAIR',
    user_communication: PAUSED,
    operator_communication: 'readiness fails before traffic',
    receipt_kind: 'COMPROMISE_RECOVERY_RECEIPT',
  }),
  PARTIAL_DEPLOYMENT: record({
    failure: 'PARTIAL_DEPLOYMENT',
    detection_signal: 'deployment signal: mixed artifact digests in one scope',
    metric: null,
    authority: 'ORDINARY_PROMOTION_AUTHORITY',
    bounded_containment: 'operations on incompatible instances denied',
    reconciliation: 'converge every instance to one compatible pair',
    recovery_decision: 'ROLL_FORWARD_OR_BACK_PER_REHEARSED_PLAN',
    user_communication: DENIED,
    operator_communication: 'deployment incident notice',
    receipt_kind: 'DEPLOYMENT_RECOVERY_RECEIPT',
  }),
  MIGRATION_FAILURE: record({
    failure: 'MIGRATION_FAILURE',
    detection_signal:
      'deployment signal: migration step failed or incompatible',
    metric: null,
    authority: 'ORDINARY_PROMOTION_AUTHORITY',
    bounded_containment: 'operations depending on the migration denied',
    reconciliation: 'expand/contract step repaired; data never rewritten',
    recovery_decision: 'ROLL_FORWARD_OR_BACK_PER_REHEARSED_PLAN',
    user_communication: DENIED,
    operator_communication: 'deployment incident notice',
    receipt_kind: 'DEPLOYMENT_RECOVERY_RECEIPT',
  }),
  CONFIGURATION_DRIFT: record({
    failure: 'CONFIGURATION_DRIFT',
    detection_signal: 'deployment signal: runtime config differs from profile',
    metric: null,
    authority: 'ORDINARY_PROMOTION_AUTHORITY',
    bounded_containment: 'drifted operations denied; no cached allow reused',
    reconciliation: 'restore declared configuration',
    recovery_decision: 'ROLL_FORWARD_OR_BACK_PER_REHEARSED_PLAN',
    user_communication: DENIED,
    operator_communication: 'drift incident notice',
    receipt_kind: 'DEPLOYMENT_RECOVERY_RECEIPT',
  }),
  LOST_ACTIVATION_RESPONSE: record({
    failure: 'LOST_ACTIVATION_RESPONSE',
    detection_signal: 'transition request has no receipt',
    metric: null,
    authority: 'LEAST_PRIVILEGE_RECONCILIATION_AUTHORITY',
    bounded_containment: 'last committed state retained; no repeat decision',
    reconciliation: 'look up by the same intent/effect id',
    recovery_decision: 'RESOLVE_TO_COMMITTED_STATE',
    user_communication: 'None',
    operator_communication: 'indeterminate transitions listed for review',
    receipt_kind: 'LOST_RESPONSE_RECONCILIATION_RECEIPT',
  }),
  CONTROL_PLANE_OUTAGE: record({
    failure: 'CONTROL_PLANE_OUTAGE',
    detection_signal: 'state check: control plane UNREACHABLE or UNKNOWN',
    metric: PROFILE_INVALID_OR_EXPIRED_TOTAL,
    authority: 'LEAST_PRIVILEGE_RECONCILIATION_AUTHORITY',
    bounded_containment: 'new business effects denied',
    reconciliation: 'narrow reconciliation of existing initiated payments only',
    recovery_decision: 'HOLD_DENIED_UNTIL_AUTHORITY_RESTORED',
    user_communication: PAUSED,
    operator_communication: 'outage alert never suppressed by a healthy portal',
    receipt_kind: 'CONTROL_PLANE_OUTAGE_RECEIPT',
  }),
});

/** Rollback refusals are counted separately from invalid/expired profiles. */
export const ROLLBACK_REFUSAL_METRIC = PROFILE_ROLLBACK_REFUSED_TOTAL;

export function releaseFailureRecord(
  failure: ReleaseFailureKind,
): ReleaseFailureRecord {
  return RELEASE_FAILURE_CATALOGUE[failure];
}
