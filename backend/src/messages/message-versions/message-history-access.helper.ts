import { PrismaService } from '../../prisma/prisma.service';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import { mayAccessGroupMessage } from '../conversation-group-window.helper';

/**
 * The message, for a caller who is a current participant and, in a group, was
 * a member when it was sent. Everyone else gets the same "not found".
 */
export async function requireHistoryReader(
  prisma: PrismaService,
  actor: { id: string; tenantId: string },
  messageId: string,
): Promise<{ conversation_id: string; sender_id: string }> {
  const message = await prisma.conversation_messages.findFirst({
    where: { id: messageId, tenant_id: actor.tenantId },
    select: { conversation_id: true, sender_id: true },
  });
  const participant = message
    ? await prisma.conversation_participants.findFirst({
        where: {
          conversation_id: message.conversation_id,
          tenant_id: actor.tenantId,
          user_id: actor.id,
          left_at: null,
        },
        select: { id: true },
      })
    : null;
  // FR-029: the version audience was snapshotted later than the send, so a
  // group member who joined in between is excluded here.
  if (
    !message ||
    !participant ||
    !(await mayAccessGroupMessage(prisma, actor.tenantId, actor.id, messageId))
  ) {
    throw new DomainException(
      ErrorCode.RESOURCE_NOT_FOUND,
      'Message not found',
    );
  }
  return message;
}
