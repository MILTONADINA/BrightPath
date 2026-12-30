import { assertMaterializationWithinLimit } from '../common/materialization-limit.helper';
import { PrismaService } from '../prisma/prisma.service';

/** Complete active conversation audience for push fan-out. */
export async function loadConversationRecipientIds(
  prisma: PrismaService,
  conversationId: string,
  senderId: string,
  tenantId: string,
  /** FR-029: only members who had joined before this instant. */
  joinedBefore?: Date,
): Promise<string[]> {
  const recipientIds: string[] = [];
  let scannedParticipants = 0;
  let cursor: string | undefined;

  for (;;) {
    const batch = await prisma.conversation_participants.findMany({
      where: {
        conversation_id: conversationId,
        tenant_id: tenantId,
        left_at: null,
        ...(joinedBefore ? { joined_at: { lt: joinedBefore } } : {}),
        ...(cursor ? { id: { gt: cursor } } : {}),
      },
      select: { id: true, user_id: true },
      orderBy: { id: 'asc' },
      take: 500,
    });
    if (!batch.length) break;
    // INV-TRUTH-006 / INV-VERIFY-013: a 500-row query page did not bound the
    // old stitched recipient array or its later Promise.allSettled fan-out.
    assertMaterializationWithinLimit(
      scannedParticipants,
      batch.length,
      'conversation notification audience',
    );
    scannedParticipants += batch.length;
    for (const participant of batch) {
      if (participant.user_id !== senderId) {
        recipientIds.push(participant.user_id);
      }
    }
    if (batch.length < 500) break;
    cursor = batch[batch.length - 1].id;
  }
  return recipientIds;
}
