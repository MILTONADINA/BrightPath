import type { CommProviderStatusValue } from '../dto/comm-provider-callback.dto';
import {
  OUTBOX_ACCEPTED,
  OUTBOX_FAILED,
  OUTBOX_INDETERMINATE,
} from '../outbox/comm-outbox-rules.helper';
import {
  DELIVERY_DELIVERED,
  DELIVERY_UNDELIVERED,
} from '../outbox/comm-dispatch-state.helper';

/**
 * features/feature-09 FR-013 + FR-014 (BP-BLUEPRINT-0287-R01, -0288-R01, -0320-R03).
 * Pure decision for one verified provider status against the operation's current
 * state. The only transitions an authenticated status may make:
 *   indeterminate + accepted|delivered|undelivered -> accepted (same operation, no resend)
 *   indeterminate + rejected                       -> failed (releases the reservation)
 *   accepted (no delivery yet) + delivered|undelivered -> delivery_state, only when the
 *     provider supports delivery reports
 * Nothing ever sets a read state. Every other pair is recorded and changes nothing: a
 * callback cannot skip eligibility (queued, leased), race the worker (dispatching),
 * revive a suppressed or failed row, or reorder a later 'accepted' over a delivery.
 */

export const STATUS_NOT_RESOLVABLE_STATE = 'STATE_NOT_RESOLVABLE_BY_STATUS';
export const STATUS_UNKNOWN = 'PROVIDER_STATUS_UNKNOWN';
export const STATUS_DELIVERY_UNSUPPORTED = 'DELIVERY_REPORTS_UNSUPPORTED';
export const STATUS_ALREADY_FINAL = 'DELIVERY_ALREADY_RECORDED';
export const STATUS_CONTRADICTS_ACCEPTANCE = 'REJECTION_AFTER_ACCEPTANCE';
export const STATUS_NO_PROVIDER_REFERENCE = 'NO_PROVIDER_REFERENCE';
export const STATUS_DUPLICATE_ACCEPTANCE = 'ALREADY_ACCEPTED';
export const RESOLVED_BY_STATUS = 'RESOLVED_BY_AUTHENTICATED_STATUS';

export interface StatusTarget {
  state: string;
  delivery_state: string | null;
  provider_reference: string | null;
}

export type StatusDecision =
  | {
      kind: 'apply';
      toState: string;
      deliveryState: string | null;
      releases: boolean;
      recordsAcceptance: boolean;
    }
  | { kind: 'record'; reason: string };

function deliveryOf(status: CommProviderStatusValue): string | null {
  if (status === 'delivered') return DELIVERY_DELIVERED;
  if (status === 'undelivered') return DELIVERY_UNDELIVERED;
  return null;
}

export function decideProviderStatus(
  target: StatusTarget,
  status: CommProviderStatusValue,
  supportsDeliveryReports: boolean,
  providerReference: string | null,
): StatusDecision {
  if (status === 'unknown') return { kind: 'record', reason: STATUS_UNKNOWN };
  const delivery = supportsDeliveryReports ? deliveryOf(status) : null;

  if (target.state === OUTBOX_INDETERMINATE) {
    if (status === 'rejected') {
      return {
        kind: 'apply',
        toState: OUTBOX_FAILED,
        deliveryState: null,
        releases: true,
        recordsAcceptance: false,
      };
    }
    // Acceptance evidence needs the provider's own reference for this operation.
    if (!(providerReference ?? target.provider_reference)) {
      return { kind: 'record', reason: STATUS_NO_PROVIDER_REFERENCE };
    }
    return {
      kind: 'apply',
      toState: OUTBOX_ACCEPTED,
      deliveryState: delivery,
      releases: false,
      recordsAcceptance: true,
    };
  }

  if (target.state === OUTBOX_ACCEPTED) {
    if (status === 'rejected') {
      return { kind: 'record', reason: STATUS_CONTRADICTS_ACCEPTANCE };
    }
    if (status === 'accepted') {
      return { kind: 'record', reason: STATUS_DUPLICATE_ACCEPTANCE };
    }
    if (!supportsDeliveryReports) {
      return { kind: 'record', reason: STATUS_DELIVERY_UNSUPPORTED };
    }
    if (target.delivery_state !== null) {
      return { kind: 'record', reason: STATUS_ALREADY_FINAL };
    }
    return {
      kind: 'apply',
      toState: OUTBOX_ACCEPTED,
      deliveryState: delivery,
      releases: false,
      recordsAcceptance: false,
    };
  }

  return { kind: 'record', reason: STATUS_NOT_RESOLVABLE_STATE };
}
