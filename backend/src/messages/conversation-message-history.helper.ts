import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { assertOwnConversationMessage } from './conversation-message-guard';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  CONVERSATION_MESSAGE_SANITIZER_VERSION,
  sanitizeMessageForHistory,
} from './conversation-message-sanitizer.helper';
import { mayAccessGroupMessage } from './conversation-group-window.helper';

export type ConversationMessageVersionKind = 'edited' | 'retracted';

/**
 * Appends the message's current content to its sanitized history before a
 * sender edit or retraction. The row is locked first so two concurrent edits
 * of one message serialise and cannot reuse a version number.
 * BP-COMMS-MESSAGE-LIFECYCLE-AC-001.
 */
async function appendMessageVersion(
  tx: Prisma.TransactionClient,
  messageId: string,
  tenantId: string,
  kind: ConversationMessageVersionKind,
  actorId: string,
): Promise<void> {
  await tx.$queryRaw`SELECT id FROM public.conversation_messages WHERE id = ${messageId}::uuid AND tenant_id = ${tenantId}::uuid FOR UPDATE`;
  const current = await tx.conversation_messages.findFirst({
    where: { id: messageId, tenant_id: tenantId, is_deleted: false },
    select: { content: true },
  });
  if (!current) {
    throw new DomainException(
      ErrorCode.RESOURCE_NOT_FOUND,
      'Message not found',
      {
        messageId,
      },
    );
  }
  const last = await tx.conversation_message_versions.findFirst({
    where: { tenant_id: tenantId, message_id: messageId },
    orderBy: { version_no: 'desc' },
    select: { version_no: true },
  });
  await tx.conversation_message_versions.create({
    data: {
      tenant_id: tenantId,
      message_id: messageId,
      version_no: (last?.version_no ?? 0) + 1,
      kind,
      content_sanitized: sanitizeMessageForHistory(current.content),
      sanitizer_version: CONVERSATION_MESSAGE_SANITIZER_VERSION,
      actor_id: actorId,
    },
  });
}

/**
 * Applies a sender edit or retraction to a message and, in the same
 * transaction, retains the superseded content as a versioned sanitized row.
 * Ownership is verified first (assertOwnConversationMessage); `buildData`
 * receives that verified row so edits can keep its attachments.
 */
export async function updateOwnMessageWithHistory(
  prisma: PrismaService,
  messageId: string,
  userId: string,
  tenantId: string,
  kind: ConversationMessageVersionKind,
  buildData: (
    msg: Awaited<ReturnType<typeof assertOwnConversationMessage>>,
  ) => Prisma.conversation_messagesUpdateInput,
) {
  const msg = await assertOwnConversationMessage(
    prisma,
    messageId,
    userId,
    tenantId,
  );
  return prisma.$transaction(async (tx) => {
    await appendMessageVersion(tx, messageId, tenantId, kind, userId);
    // FR-029 rule 3, at effect time: a removed member changes nothing, so what
    // they sent stays for the remaining members. A refusal rolls the version back.
    if (!(await mayAccessGroupMessage(tx, tenantId, userId, messageId))) {
      throw new DomainException(
        ErrorCode.OPERATION_NOT_PERMITTED,
        'You are not a participant of this conversation',
        { messageId },
      );
    }
    return tx.conversation_messages.update({
      where: { id: messageId, tenant_id: tenantId },
      data: buildData(msg),
      include: { users: true },
    });
  });
}
