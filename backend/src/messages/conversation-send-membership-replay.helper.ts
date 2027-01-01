import type { Prisma } from '@prisma/client';
import type { PrismaService } from '../prisma/prisma.service';
import type { MessagesConversationsService } from './messages-conversations.service';
import type { ConversationSendPolicyService } from './conversation-send-policy.service';
import type { MessageResponseDto } from './dto/message-response.dto';
import { projectMessagesForViewer } from './message-visibility.helper';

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
  });
}

/** The row without its file id, so that no download capability is signed. */
function withoutFile<T extends Record<string, unknown>>(row: T) {
  const attachments = row['attachments'] as Record<string, unknown> | null;
  return {
    ...row,
    attachments: { clientMessageId: attachments?.['clientMessageId'] },
  };
}

/**
 * The response for a stored send. A retracted or deleted message is answered
 * with no body and no file, as history hides it. Every other replay is the
 * message as history would show it now (features/feature-09 FR-006 moderation
 * and restored versions). Only a current participant gets a new attachment
 * download capability, and none for a moderated message.
 */
export async function replayedSendResponse(
  prisma: PrismaService,
  conversations: Pick<MessagesConversationsService, 'toMessageResponse'>,
  stored: Record<string, unknown> & { id: string },
  { conversationId, senderId, tenantId }: ReplayScope,
  policy: Pick<ConversationSendPolicyService, 'requireSender'>,
): Promise<MessageResponseDto> {
  // FR-024.f: a stored answer passes the same live question.
  await policy.requireSender(senderId, tenantId);
  if (stored['is_deleted'] === true) {
    return conversations.toMessageResponse(
      withoutFile({ ...stored, content: '' }),
      tenantId,
    );
  }
  const current = await prisma.conversation_participants.findFirst({
    where: {
      conversation_id: conversationId,
      user_id: senderId,
      tenant_id: tenantId,
      left_at: null,
    },
    select: { id: true },
  });
  const [response] = await projectMessagesForViewer(
    prisma,
    tenantId,
    [stored],
    (row, moderated) =>
      conversations.toMessageResponse(
        current && !moderated ? row : withoutFile(row),
        tenantId,
        moderated,
      ),
  );
  return response;
}
