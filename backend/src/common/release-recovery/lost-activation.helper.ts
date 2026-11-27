/**
 * FR-007 / US-11.3 (`BP-RELEASE-AC-010`): lost activation response.
 *
 * ADR-007 s.5: a failed transition retains the last committed state, and a lost
 * response is looked up by the same intent/effect identity; it is never repeated
 * as a new decision. This pure function resolves to exactly the committed prior
 * or new state, or to INDETERMINATE when the durable record cannot be read or
 * does not match. It never returns an instruction to reapply a transition.
 */
import {
  isLegalReleaseProfileTransition,
  isNonEmptyString,
  isReleaseProfileRuntimeState,
  ReleaseProfileRuntimeState,
} from './release-recovery.types';

export interface LostActivationRequest {
  readonly intent_id: string;
  readonly profile_id: string;
  readonly prior_state: ReleaseProfileRuntimeState;
  readonly requested_state: ReleaseProfileRuntimeState;
}

/**
 * The durable record read back from the control plane. `null` means the record
 * could not be read (outage or unknown), which is never a healthy answer.
 */
export interface LostActivationObservation {
  readonly profile_id: string;
  readonly committed_state: ReleaseProfileRuntimeState;
  /** Intent that produced `committed_state`; null when none is recorded. */
  readonly last_transition_intent_id: string | null;
  /** Receipt/effect id of that transition; null when none is recorded. */
  readonly last_effect_id: string | null;
  /**
   * True when the store reports this intent as admitted but not yet settled.
   * Anything other than an explicit `false` is treated as possibly in flight.
   */
  readonly intent_in_flight: boolean;
}

export type LostActivationResolution =
  | {
      readonly outcome: 'RESOLVED_NEW_STATE';
      readonly committed_state: ReleaseProfileRuntimeState;
      readonly effect_id: string;
      readonly reapply_transition: false;
    }
  | {
      readonly outcome: 'RESOLVED_PRIOR_STATE';
      readonly committed_state: ReleaseProfileRuntimeState;
      readonly reapply_transition: false;
    }
  | {
      readonly outcome: 'INDETERMINATE';
      readonly reason:
        | 'REQUEST_MALFORMED'
        | 'ILLEGAL_TRANSITION_REQUESTED'
        | 'RECORD_UNAVAILABLE'
        | 'PROFILE_MISMATCH'
        | 'COMMITTED_BY_OTHER_INTENT'
        | 'RECEIPT_MISSING'
        | 'UNEXPECTED_COMMITTED_STATE'
        | 'TRANSITION_IN_FLIGHT';
      readonly reapply_transition: false;
    };

function indeterminate(
  reason: Extract<
    LostActivationResolution,
    { outcome: 'INDETERMINATE' }
  >['reason'],
): LostActivationResolution {
  return Object.freeze({
    outcome: 'INDETERMINATE' as const,
    reason,
    reapply_transition: false as const,
  });
}

export function reconcileLostActivationResponse(
  request: LostActivationRequest,
  observation: LostActivationObservation | null | undefined,
): LostActivationResolution {
  if (
    !request ||
    !isNonEmptyString(request.intent_id) ||
    !isNonEmptyString(request.profile_id) ||
    !isReleaseProfileRuntimeState(request.prior_state) ||
    !isReleaseProfileRuntimeState(request.requested_state)
  ) {
    return indeterminate('REQUEST_MALFORMED');
  }
  if (
    !isLegalReleaseProfileTransition(
      request.prior_state,
      request.requested_state,
    )
  ) {
    return indeterminate('ILLEGAL_TRANSITION_REQUESTED');
  }
  if (
    !observation ||
    !isReleaseProfileRuntimeState(observation.committed_state)
  ) {
    return indeterminate('RECORD_UNAVAILABLE');
  }
  if (observation.profile_id !== request.profile_id) {
    return indeterminate('PROFILE_MISMATCH');
  }
  if (observation.intent_in_flight !== false) {
    return indeterminate('TRANSITION_IN_FLIGHT');
  }

  const committedByThisIntent =
    observation.last_transition_intent_id === request.intent_id;

  if (observation.committed_state === request.requested_state) {
    if (!committedByThisIntent)
      return indeterminate('COMMITTED_BY_OTHER_INTENT');
    if (!isNonEmptyString(observation.last_effect_id)) {
      return indeterminate('RECEIPT_MISSING');
    }
    return Object.freeze({
      outcome: 'RESOLVED_NEW_STATE' as const,
      committed_state: observation.committed_state,
      effect_id: observation.last_effect_id,
      reapply_transition: false as const,
    });
  }

  if (observation.committed_state === request.prior_state) {
    // Our intent cannot be the last committed transition if state is unchanged.
    if (committedByThisIntent)
      return indeterminate('UNEXPECTED_COMMITTED_STATE');
    return Object.freeze({
      outcome: 'RESOLVED_PRIOR_STATE' as const,
      committed_state: observation.committed_state,
      reapply_transition: false as const,
    });
  }

  return indeterminate('UNEXPECTED_COMMITTED_STATE');
}
