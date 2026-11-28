/**
 * FR-007 / US-11.3 (`BP-RELEASE-AC-010`): emergency disable / suspension.
 *
 * The emergency path is strictly narrower than ordinary promotion: it can only
 * remove currently enabled operations, never add one, never change the
 * artifact, sequence or signer set, and it carries a review-by instant. When
 * that instant passes, the narrowing stays in force and a review is required;
 * expiry never restores an operation. Who holds this authority is an ADR-007
 * owner decision still pending, so nothing here names a role or a signer.
 * Pure and NON-ACTIVATING.
 */
import {
  freezeOperationSet,
  isNonEmptyString,
  parseInstant,
} from './release-recovery.types';
import { isReadonlyArray } from '../readonly-array.helper';

/** What each authority may do. The emergency scope is a strict subset. */
export interface ReleaseAuthorityScope {
  readonly may_remove_operations: boolean;
  readonly may_add_operations: boolean;
  readonly may_change_artifact: boolean;
  readonly may_advance_sequence: boolean;
  readonly may_change_signers: boolean;
}

export const ORDINARY_PROMOTION_AUTHORITY_SCOPE: ReleaseAuthorityScope =
  Object.freeze({
    may_remove_operations: true,
    may_add_operations: true,
    may_change_artifact: true,
    may_advance_sequence: true,
    may_change_signers: false,
  });

export const EMERGENCY_AUTHORITY_SCOPE: ReleaseAuthorityScope = Object.freeze({
  may_remove_operations: true,
  may_add_operations: false,
  may_change_artifact: false,
  may_advance_sequence: false,
  may_change_signers: false,
});

/** True when `narrow` grants nothing `broad` lacks and lacks something it grants. */
export function isStrictlyNarrowerScope(
  narrow: ReleaseAuthorityScope,
  broad: ReleaseAuthorityScope,
): boolean {
  const keys = Object.keys(broad) as (keyof ReleaseAuthorityScope)[];
  const noExtra = keys.every((key) => !narrow[key] || broad[key]);
  const someLess = keys.some((key) => broad[key] && !narrow[key]);
  return noExtra && someLess;
}

export type EmergencyActionKind = 'SUSPEND_PROFILE' | 'DISABLE_OPERATIONS';

export interface EmergencyActionRequest {
  readonly kind: EmergencyActionKind;
  readonly intent_id: string;
  readonly profile_id: string;
  /** Operations currently enabled for the profile/scope. */
  readonly current_operations: readonly string[];
  /** Required for DISABLE_OPERATIONS; ignored for SUSPEND_PROFILE (removes all). */
  readonly operations_to_disable?: readonly string[];
  /** Any attempt to add is refused outright; the field exists to be refused. */
  readonly operations_to_add?: readonly string[];
  readonly review_by: string;
  readonly reason_code: string;
}

export interface EmergencyPolicy {
  /** Owner-approved maximum review window; absent means no policy is approved. */
  readonly max_review_window_ms?: number;
}

export type EmergencyRefusal =
  | 'REQUEST_MALFORMED'
  | 'EMERGENCY_PATH_CANNOT_ADD_OPERATIONS'
  | 'OPERATION_NOT_CURRENTLY_ENABLED'
  | 'NOTHING_TO_REMOVE'
  | 'REVIEW_BY_NOT_IN_FUTURE'
  | 'REVIEW_BY_EXCEEDS_POLICY_WINDOW'
  | 'CLOCK_UNAVAILABLE';

export type EmergencyDecision =
  | { readonly accepted: false; readonly refusal: EmergencyRefusal }
  | {
      readonly accepted: true;
      readonly kind: EmergencyActionKind;
      readonly intent_id: string;
      readonly profile_id: string;
      readonly removed_operations: readonly string[];
      readonly remaining_operations: readonly string[];
      readonly review_by: string;
      readonly on_review_expiry: 'REMAINS_IN_FORCE_REVIEW_REQUIRED';
      /** False when no owner-approved review window exists yet. */
      readonly review_policy_approved: boolean;
      readonly authority_scope: ReleaseAuthorityScope;
      readonly adds_operations: false;
      readonly activates: false;
    };

function refuse(refusal: EmergencyRefusal): EmergencyDecision {
  return Object.freeze({ accepted: false as const, refusal });
}

export function decideEmergencyAction(
  request: EmergencyActionRequest,
  now: Date | number,
  policy: EmergencyPolicy = {},
): EmergencyDecision {
  if (
    !request ||
    (request.kind !== 'SUSPEND_PROFILE' &&
      request.kind !== 'DISABLE_OPERATIONS') ||
    !isNonEmptyString(request.intent_id) ||
    !isNonEmptyString(request.profile_id) ||
    !isNonEmptyString(request.reason_code) ||
    !isReadonlyArray(request.current_operations)
  ) {
    return refuse('REQUEST_MALFORMED');
  }
  if (request.operations_to_add && request.operations_to_add.length > 0) {
    return refuse('EMERGENCY_PATH_CANNOT_ADD_OPERATIONS');
  }

  const nowMs = now instanceof Date ? now.getTime() : now;
  if (!Number.isFinite(nowMs)) return refuse('CLOCK_UNAVAILABLE');
  const reviewBy = parseInstant(request.review_by);
  if (reviewBy === null || reviewBy <= nowMs) {
    return refuse('REVIEW_BY_NOT_IN_FUTURE');
  }
  const maxWindow = policy.max_review_window_ms;
  const policyApproved =
    Number.isFinite(maxWindow) && (maxWindow as number) > 0;
  if (policyApproved && reviewBy - nowMs > (maxWindow as number)) {
    return refuse('REVIEW_BY_EXCEEDS_POLICY_WINDOW');
  }

  const current = new Set(request.current_operations);
  let removed: string[];
  if (request.kind === 'SUSPEND_PROFILE') {
    removed = [...current];
  } else {
    const requested = request.operations_to_disable ?? [];
    if (!requested.every((operation) => current.has(operation))) {
      return refuse('OPERATION_NOT_CURRENTLY_ENABLED');
    }
    removed = [...new Set(requested)];
  }
  if (removed.length === 0) return refuse('NOTHING_TO_REMOVE');
  const removedSet = new Set(removed);

  return Object.freeze({
    accepted: true as const,
    kind: request.kind,
    intent_id: request.intent_id,
    profile_id: request.profile_id,
    removed_operations: freezeOperationSet(removed),
    remaining_operations: freezeOperationSet(
      [...current].filter((operation) => !removedSet.has(operation)),
    ),
    review_by: request.review_by,
    on_review_expiry: 'REMAINS_IN_FORCE_REVIEW_REQUIRED' as const,
    review_policy_approved: policyApproved,
    authority_scope: EMERGENCY_AUTHORITY_SCOPE,
    adds_operations: false as const,
    activates: false as const,
  });
}

export { reconcileLostActivationResponse } from './lost-activation.helper';
export type {
  LostActivationObservation,
  LostActivationResolution,
} from './lost-activation.helper';
