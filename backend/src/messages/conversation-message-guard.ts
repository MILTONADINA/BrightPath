import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';

/**
 * Loads a conversation message and asserts the caller owns it (sender), scoped
 * to the caller's tenant and excluding soft-deleted rows. Throws RESOURCE_NOT_FOUND
 * if it doesn't exist (no existence oracle) and OPERATION_NOT_PERMITTED if it
 * belongs to someone else. Returns the row for edit/delete operations.
 */
export async function assertOwnConversationMessage(
  prisma: PrismaService,
  messageId: string,
  userId: string,
  tenantId: string,
) {
  const msg = await prisma.conversation_messages.findFirst({
    where: { id: messageId, tenant_id: tenantId, is_deleted: false },
  });
  if (!msg) {
    throw new DomainException(
      ErrorCode.RESOURCE_NOT_FOUND,
      'Message not found',
      {
        messageId,
      },
    );
  }
  if (msg.sender_id !== userId) {
    throw new DomainException(
      ErrorCode.OPERATION_NOT_PERMITTED,
      'You can only modify your own messages',
      { messageId },
    );
  }
  return msg;
}
