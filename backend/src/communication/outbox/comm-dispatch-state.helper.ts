import type {
  CommDispatchOutcome,
  CommDispatchRecipientStateDto,
} from '../dto/comm-outbox.dto';
import type { Prisma } from '@prisma/client';
import type { PrismaService } from '../../prisma/prisma.service';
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
 * The body, address, provider reference and account never leave this function.
 * Verified recipient-operation cost leaves only as exact minor-unit text and currency.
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
  recipient_operation_id?: string | null;
}

/** Legacy and reference queues share the same scoped, bounded state read. */
export function readDispatchStateRows(
  prisma: Pick<PrismaService, 'comm_outbox'>,
  tenantId: string,
  organizationId: string,
  dispatchRef: string,
  limit: number,
  offset: number,
) {
  return prisma.comm_outbox.findMany({
    where: {
      tenant_id: tenantId,
      organization_id: organizationId,
      batch_intent_id: dispatchRef,
    },
    select: {
      id: true,
      recipient_relationship_id: true,
      recipient_operation_id: true,
      channel: true,
      state: true,
      delivery_state: true,
      suppression_reason: true,
      not_before: true,
      updated_at: true,
    },
    orderBy: [{ created_at: 'asc' }, { id: 'asc' }],
    skip: offset,
    take: limit + 1,
  });
}

interface OperationCost {
  cost_minor: Prisma.Decimal | null;
  currency: string | null;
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
  cost: OperationCost | null = null,
): CommDispatchRecipientStateDto {
  const accepted = row.state === OUTBOX_ACCEPTED;
  const minor = cost?.cost_minor ?? null;
  const currency = cost?.currency ?? null;
  const verified = minor !== null && currency !== null;
  if (verified && (!minor.isInteger() || minor.isNegative())) {
    throw new Error('COMM_OPERATION_COST_NOT_EXACT_MINOR_UNITS');
  }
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
    cost_minor: verified ? minor.toFixed(0) : null,
    currency: verified ? currency : null,
  };
}
