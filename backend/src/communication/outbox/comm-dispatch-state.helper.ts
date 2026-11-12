import type {
  CommDispatchOutcome,
  CommDispatchRecipientStateDto,
} from '../dto/comm-outbox.dto';
import {
  OUTBOX_ACCEPTED,
  OUTBOX_FAILED,
  OUTBOX_INDETERMINATE,
  OUTBOX_SUPPRESSED,
} from './comm-outbox-rules.helper';

/**
 * features/feature-09 FR-013 + FR-014 (BP-BLUEPRINT-0287-R01, BP-BLUEPRINT-0060-R01).
 * Projects one outbox row into its truthful per-recipient, per-channel state:
 * - provider_accepted is true only for an accepted row (provider acceptance)
 * - delivered is set only from delivery_state, which only an authenticated delivery
 *   report from a provider that supports them can set; otherwise null
 * - pushed and read_acknowledged are null for SMS: the channel has no push wake and no
 *   acknowledgement source, and neither is ever derived from provider state
 * The body, address, provider reference, account and cost never leave this function.
 */

export const DELIVERY_DELIVERED = 'delivered';
export const DELIVERY_UNDELIVERED = 'undelivered';

export interface DispatchStateRow {
  id: string;
  recipient_relationship_id: string;
  channel: string;
  state: string;
  delivery_state: string | null;
  suppression_reason: string | null;
  not_before: Date | null;
  updated_at: Date;
}

export function dispatchOutcome(row: {
  state: string;
  delivery_state: string | null;
}): CommDispatchOutcome {
  switch (row.state) {
    case OUTBOX_ACCEPTED:
      if (row.delivery_state === DELIVERY_DELIVERED) return 'delivered';
      if (row.delivery_state === DELIVERY_UNDELIVERED) return 'undelivered';
      return 'accepted';
    case OUTBOX_FAILED:
      return 'failed';
    case OUTBOX_INDETERMINATE:
      return 'indeterminate';
    case OUTBOX_SUPPRESSED:
      return 'suppressed';
    default:
      // queued, leased and dispatching: no outcome is known yet.
      return 'pending';
  }
}

export function toDispatchRecipientState(
  row: DispatchStateRow,
): CommDispatchRecipientStateDto {
  const accepted = row.state === OUTBOX_ACCEPTED;
  return {
    operation_ref: row.id,
    recipient_relationship_id: row.recipient_relationship_id,
    channel: row.channel,
    outcome: dispatchOutcome(row),
    provider_accepted: accepted,
    pushed: null,
    delivered:
      accepted && row.delivery_state === DELIVERY_DELIVERED
        ? true
        : accepted && row.delivery_state === DELIVERY_UNDELIVERED
          ? false
          : null,
    read_acknowledged: null,
    reason: row.suppression_reason,
    not_before: row.not_before,
    updated_at: row.updated_at,
  };
}
