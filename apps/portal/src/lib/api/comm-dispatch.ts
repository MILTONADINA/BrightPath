/**
 * features/feature-09 US-09.4 (FR-013, FR-014). Delivery status client and the
 * pure mapping from the backend projection to the five plain-language labels.
 * Route: backend/src/communication/outbox/comm-dispatch-state.controller.ts.
 */

import { backendApi } from './backendApi';

export type DispatchOutcome =
  | 'pending'
  | 'suppressed'
  | 'accepted'
  | 'delivered'
  | 'undelivered'
  | 'failed'
  | 'indeterminate';

export interface DispatchRecipientState {
  operation_ref: string;
  recipient_relationship_id: string;
  channel: string;
  outcome: DispatchOutcome | string;
  /** Provider acceptance only. Never delivery, never read. */
  provider_accepted: boolean;
  pushed: boolean | null;
  /** True only from an authenticated delivery report; null when unsupported. */
  delivered: boolean | null;
  /** True only from the recipient's own acknowledgement. */
  read_acknowledged: boolean | null;
  reason: string | null;
  not_before: string | null;
  updated_at: string;
}

export interface DispatchStatePage {
  dispatch_ref: string;
  items: DispatchRecipientState[];
  limit: number;
  offset: number;
  has_more: boolean;
}

export const DISPATCH_PAGE_SIZE = 50;

export async function fetchDispatchState(
  dispatchId: string,
  organizationId: string,
  offset = 0,
): Promise<DispatchStatePage> {
  const { data } = await backendApi.get<DispatchStatePage>(
    `/communication/dispatches/${dispatchId}`,
    { params: { organization_id: organizationId, limit: DISPATCH_PAGE_SIZE, offset } },
  );
  return data;
}

export type DeliveryLabel =
  | 'Read'
  | 'Delivered'
  | 'Sent'
  | 'Failed'
  | 'Being confirmed'
  | 'Not sent yet'
  | 'Not sent';

export interface DeliveryStatusView {
  label: DeliveryLabel;
  tone: 'success' | 'info' | 'error' | 'warning' | 'neutral';
  explanation: string;
}

/**
 * The truthful label for one recipient and channel:
 * - Read only when read_acknowledged is exactly true (recipient acknowledgement);
 *   pushed and provider_accepted never produce Read.
 * - Delivered only when delivered is exactly true, which only an authenticated
 *   delivery report from a provider that supports reports can set.
 * - Sent when the provider accepted the operation and nothing more is known.
 * - Failed for failed, or for a provider report that it was not delivered.
 * - Being confirmed for an indeterminate outcome.
 */
export function deliveryStatus(item: DispatchRecipientState): DeliveryStatusView {
  if (item.read_acknowledged === true) {
    return { label: 'Read', tone: 'success', explanation: 'The recipient acknowledged this message.' };
  }
  if (item.outcome === 'indeterminate') {
    return {
      label: 'Being confirmed',
      tone: 'warning',
      explanation: 'Being confirmed. We will not send it again unless it is safe to do so.',
    };
  }
  if (item.outcome === 'failed') {
    return { label: 'Failed', tone: 'error', explanation: 'This could not be sent.' };
  }
  if (item.outcome === 'undelivered' || (item.provider_accepted && item.delivered === false)) {
    return { label: 'Failed', tone: 'error', explanation: 'The provider reported that it was not delivered.' };
  }
  if (item.outcome === 'delivered' && item.delivered === true) {
    return { label: 'Delivered', tone: 'success', explanation: 'The provider confirmed delivery.' };
  }
  if (item.outcome === 'accepted' || item.outcome === 'delivered') {
    return {
      label: 'Sent',
      tone: 'info',
      explanation:
        item.delivered === null
          ? 'Sent. This channel does not report delivery.'
          : 'Sent. Waiting for a delivery report.',
    };
  }
  if (item.outcome === 'suppressed') {
    return {
      label: 'Not sent',
      tone: 'neutral',
      explanation: item.reason ? `Not sent: ${humanReason(item.reason)}.` : 'Not sent.',
    };
  }
  return { label: 'Not sent yet', tone: 'neutral', explanation: 'Waiting to be sent.' };
}

function humanReason(reason: string): string {
  return reason.replace(/[_.]+/g, ' ').toLowerCase();
}
