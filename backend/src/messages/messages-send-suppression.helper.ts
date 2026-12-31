import type { Prisma } from '@prisma/client';
import type { PrismaService } from '../prisma/prisma.service';
import type { NotificationService } from '../notifications/notification.service';
import { loadConversationRecipientIds } from './messages-participant-read.helper';
import { groupMembersOutsideSchool } from './conversation-group-school.helper';
import { groupAccess } from './conversation-group-window.helper';

/**
 * features/feature-09 FR-001 / US-09.1 ("new delivery stops"). A block stops delivery
 * to the blocking party without refusing a shared group's send: the message is stored
 * once, each suppressed recipient gets one suppression row (the recorded per-recipient
 * outcome), and the push fan-out skips them. Reads exclude suppressed messages for that
 * reader. Nobody gains a moderation right from a suppression.
 */
export async function recordBlockSuppressions(
  tx: Pick<Prisma.TransactionClient, 'comm_message_suppressions'>,
  args: {
    tenantId: string;
    conversationId: string;
    messageId: string;
    recipientIds: ReadonlySet<string>;
  },
): Promise<void> {
  if (args.recipientIds.size === 0) return;
  await tx.comm_message_suppressions.createMany({
    data: [...args.recipientIds].map((recipientId) => ({
      tenant_id: args.tenantId,
      conversation_id: args.conversationId,
      message_id: args.messageId,
      recipient_id: recipientId,
      reason: 'blocked',
    })),
  });
}

/**
 * Push fan-out to the conversation's active recipients, minus suppressed ones.
 * FR-029: a group notification is stored and pushed without message text, so a
 * member removed later keeps none of the history, and someone who joined after
 * the message was sent is not told of it.
 */
export async function notifyConversationRecipients(
  prisma: PrismaService,
  notifications: Pick<NotificationService, 'sendNotification'>,
  args: {
    conversationId: string;
    senderId: string;
    tenantId: string;
    content: string;
    /** Recorded so a restriction withholds this message's preview only. */
    messageId?: string;
    sentAt?: Date | null;
  },
  suppressedRecipientIds: ReadonlySet<string>,
): Promise<void> {
  const { conversationId, senderId, tenantId, content, messageId, sentAt } =
    args;
  const isGroup =
    (await groupAccess(prisma, tenantId, conversationId, senderId)) !== null;
  const members = (
    await loadConversationRecipientIds(
      prisma,
      conversationId,
      senderId,
      tenantId,
      isGroup ? (sentAt ?? undefined) : undefined,
    )
  ).filter((userId) => !suppressedRecipientIds.has(userId));
  // FR-029 rule 5: at effect time, only members still in the group's school.
  const outside = isGroup
    ? await groupMembersOutsideSchool(prisma, tenantId, conversationId, members)
    : new Set<string>();
  const recipientIds = members.filter((userId) => !outside.has(userId));
  const sender = await prisma.profiles.findUnique({
    where: { id: senderId, tenant_id: tenantId },
    select: { full_name: true },
  });
  const short = content.length > 50 ? content.slice(0, 50) + '...' : content;
  const preview = isGroup ? 'You have a new group message' : short;

  await Promise.allSettled(
    recipientIds.map((userId) =>
      notifications.sendNotification({
        tenantId,
        userId,
        title: `New message from ${sender?.full_name || 'someone'}`,
        message: preview,
        type: 'info',
        channels: ['push'],
        data: {
          type: 'message',
          conversationId,
          ...(messageId && { messageId }),
        },
      }),
    ),
  );
}
