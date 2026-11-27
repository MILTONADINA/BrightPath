/**
 * Feature 26 FR-029 (BP-PUSH-WAKE-001).
 *
 * Provider accepted, device woke and authenticated read are three independent
 * facts. Each is recorded only from its own evidence; callbacks may arrive in
 * any order or repeat, and none implies another. Catch-up is never skipped.
 */

export type PushDeliveryEvent =
  | { kind: 'PROVIDER_ACCEPTED'; at: Date }
  | { kind: 'PROVIDER_REJECTED'; at: Date }
  | { kind: 'DEVICE_WOKE'; at: Date }
  | { kind: 'AUTHENTICATED_READ'; at: Date; principalEligible: boolean };

export interface PushDeliveryState {
  providerAcceptedAt: Date | null;
  providerRejectedAt: Date | null;
  wokeAt: Date | null;
  readAt: Date | null;
}

export const EMPTY_PUSH_DELIVERY_STATE: PushDeliveryState = Object.freeze({
  providerAcceptedAt: null,
  providerRejectedAt: null,
  wokeAt: null,
  readAt: null,
});

function earliest(current: Date | null, next: Date): Date {
  return current && current.getTime() <= next.getTime() ? current : next;
}

/**
 * Apply one callback. Duplicates are idempotent (earliest timestamp wins);
 * reordering never fills another state; an ineligible read is ignored so a
 * late callback cannot invent acknowledgement after revocation.
 */
export function applyPushDeliveryEvent(
  state: PushDeliveryState,
  event: PushDeliveryEvent,
): PushDeliveryState {
  switch (event.kind) {
    case 'PROVIDER_ACCEPTED':
      return {
        ...state,
        providerAcceptedAt: earliest(state.providerAcceptedAt, event.at),
      };
    case 'PROVIDER_REJECTED':
      return {
        ...state,
        providerRejectedAt: earliest(state.providerRejectedAt, event.at),
      };
    case 'DEVICE_WOKE':
      return { ...state, wokeAt: earliest(state.wokeAt, event.at) };
    case 'AUTHENTICATED_READ':
      if (!event.principalEligible) return state;
      return { ...state, readAt: earliest(state.readAt, event.at) };
  }
}

export type PushDeliveryLabel =
  'NOT_ACCEPTED' | 'PROVIDER_ACCEPTED' | 'WOKE' | 'READ';

/** Three distinct observable states; READ requires an authenticated read. */
export function describePushDelivery(state: PushDeliveryState): {
  providerAccepted: boolean;
  woke: boolean;
  read: boolean;
  label: PushDeliveryLabel;
} {
  const providerAccepted = state.providerAcceptedAt !== null;
  const woke = state.wokeAt !== null;
  const read = state.readAt !== null;
  const label: PushDeliveryLabel = read
    ? 'READ'
    : woke
      ? 'WOKE'
      : providerAccepted
        ? 'PROVIDER_ACCEPTED'
        : 'NOT_ACCEPTED';
  return { providerAccepted, woke, read, label };
}
