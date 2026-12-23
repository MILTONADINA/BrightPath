import type { Prisma } from '@prisma/client';
import type { PrismaService } from '../prisma/prisma.service';
import type { MessagesConversationsService } from './messages-conversations.service';
import type { MessageResponseDto } from './dto/message-response.dto';

/**
 * Idempotent replay of a send (FR-029 with the replay rule of FR-028): an intent
 * that was already stored is answered with that message, even when the sender
 * has since left. The lookup is keyed on the sender and tenant, so a caller can
 * only ever get back a message they wrote themselves.
 */

interface ReplayScope {
  conversationId: string;
  senderId: string;
  tenantId: string;
}

export function findStoredSend(
  prisma: PrismaService,
  { conversationId, senderId, tenantId }: ReplayScope,
  match: Prisma.conversation_messagesWhereInput,
) {
  return prisma.conversation_messages.findFirst({
    where: {
      ...match,
      conversation_id: conversationId,
      sender_id: senderId,
      tenant_id: tenantId,
    },
    include: { users: true },
  });
}

/**
 * The response for a stored send. Someone who is no longer a participant gets
 * the message they wrote but no new attachment download capability: the file id
 * is withheld before the response is built, so nothing is signed.
 */
export async function replayedSendResponse(
  prisma: PrismaService,
  conversations: Pick<MessagesConversationsService, 'toMessageResponse'>,
  stored: Record<string, unknown>,
  { conversationId, senderId, tenantId }: ReplayScope,
): Promise<MessageResponseDto> {
  const current = await prisma.conversation_participants.findFirst({
    where: {
      conversation_id: conversationId,
      user_id: senderId,
      tenant_id: tenantId,
      left_at: null,
    },
    select: { id: true },
  });
  if (current) return conversations.toMessageResponse(stored, tenantId);
  const attachments = stored['attachments'] as Record<string, unknown> | null;
  return conversations.toMessageResponse(
    {
      ...stored,
      attachments: { clientMessageId: attachments?.['clientMessageId'] },
    },
    tenantId,
  );
}
