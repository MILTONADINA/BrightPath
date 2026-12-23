import type { Prisma } from '@prisma/client';
import { recordBlockSuppressions } from './messages-send-suppression.helper';

/**
 * features/feature-09 FR-001 / US-09.1 ("new delivery stops"). The message
 * insert trigger writes one realtime event for every active member, before the
 * suppressions are known to it. This records the suppressions and takes back
 * the events of the suppressed recipients for this message, in the same
 * transaction, so those events are never visible to a reader.
 */
export async function recordSuppressedDelivery(
  tx: Pick<
    Prisma.TransactionClient,
    'comm_message_suppressions' | 'realtime_events'
  >,
  args: {
    tenantId: string;
    conversationId: string;
    messageId: string;
    recipientIds: ReadonlySet<string>;
  },
): Promise<void> {
  if (args.recipientIds.size === 0) return;
  await recordBlockSuppressions(tx, args);
  await tx.realtime_events.deleteMany({
    where: {
      tenant_id: args.tenantId,
      user_id: { in: [...args.recipientIds] },
      event_type: 'new_message',
      entity_type: 'conversation_message',
      entity_id: args.messageId,
    },
  });
}
