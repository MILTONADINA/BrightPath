import { createHash } from 'crypto';
import type { CommOutboxItemDto } from '../dto/comm-outbox.dto';

/**
 * features/feature-09 FR-023 (BP-COMMS-PROVIDER-CHANNEL-001). Constants and pure rules
 * shared by the outbox enqueue and the dispatch worker.
 */

export const OUTBOX_QUEUED = 'queued';
export const OUTBOX_LEASED = 'leased';
export const OUTBOX_DISPATCHING = 'dispatching';
export const OUTBOX_ACCEPTED = 'accepted';
export const OUTBOX_FAILED = 'failed';
export const OUTBOX_INDETERMINATE = 'indeterminate';
export const OUTBOX_SUPPRESSED = 'suppressed';

export type OutboxTerminalState =
  | typeof OUTBOX_ACCEPTED
  | typeof OUTBOX_FAILED
  | typeof OUTBOX_INDETERMINATE
  | typeof OUTBOX_SUPPRESSED;

/** Registered refusal and suppression codes. No other value is ever recorded. */
export const OUTBOX_INTENT_REUSED = 'COMM_OUTBOX_INTENT_REUSED';
export const OUTBOX_LEARNER_UNAVAILABLE = 'COMM_OUTBOX_LEARNER_UNAVAILABLE';
export const OUTBOX_NO_RECIPIENTS = 'COMM_OUTBOX_NO_RECIPIENTS';
export const OUTBOX_AUDIENCE_TOO_LARGE = 'COMM_OUTBOX_AUDIENCE_TOO_LARGE';
export const OUTBOX_AUDIENCE_LIMIT = 500;

export const SUPPRESS_RELATIONSHIP = 'RELATIONSHIP_NOT_CURRENT';
export const SUPPRESS_LEARNER_SCOPE = 'LEARNER_OUT_OF_SCOPE';
export const SUPPRESS_RECIPIENT = 'RECIPIENT_UNAVAILABLE';
export const SUPPRESS_OPTED_OUT = 'RECIPIENT_OPTED_OUT';
export const SUPPRESS_PREFERENCE = 'PREFERENCE_OPTED_OUT';
export const SUPPRESS_BLOCKED = 'RECIPIENT_BLOCKED';
export const SUPPRESS_BUDGET = 'BUDGET_NOT_CURRENT';
export const SUPPRESS_ENTITLEMENT = 'ENTITLEMENT_REFUSED';
export const BUDGET_IN_FLIGHT_DEFERRED = 'BUDGET_IN_FLIGHT_DEFERRED';
export const FAIL_PROVIDER_REFUSED = 'PROVIDER_REFUSED';
export const INDETERMINATE_UNKNOWN = 'PROVIDER_OUTCOME_UNKNOWN';
export const INDETERMINATE_UNRECORDED = 'ACCEPTANCE_NOT_RECORDED';
export const INDETERMINATE_LEASE = 'LEASE_EXPIRED_AFTER_EFFECT_MARKER';

export const OUTBOX_LEASE_MS = 60_000;

/** Idempotency digest of an enqueue request; a reused intent must match it. */
export function outboxDigest(args: {
  organizationId: string;
  purpose: string;
  body: string;
  learnerRefs: readonly string[];
}): string {
  return createHash('sha256')
    .update(
      JSON.stringify([
        args.organizationId,
        args.purpose,
        args.body,
        [...new Set(args.learnerRefs)].sort(),
      ]),
    )
    .digest('hex');
}

export interface OutboxItemRow {
  id: string;
  state: string;
  purpose: string;
  recipient_relationship_id: string;
  reserved_segments: number;
  suppression_reason: string | null;
  created_at: Date;
}

/** The caller-visible projection: never the body, address or provider reference. */
export function toOutboxItem(row: OutboxItemRow): CommOutboxItemDto {
  return {
    id: row.id,
    state: row.state,
    purpose: row.purpose,
    recipient_relationship_id: row.recipient_relationship_id,
    reserved_segments: row.reserved_segments,
    suppression_reason: row.suppression_reason,
    created_at: row.created_at,
  };
}
