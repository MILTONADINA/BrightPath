import { PrismaService } from '../prisma/prisma.service';
import {
  createdAtCursorArgs,
  decodeCreatedAtCursor,
  toCursorPage,
} from '../common/keyset-pagination.helper';
import type { ConversationListQueryDto } from './dto/conversation-list-query.dto';
import type { ConversationParticipantDto } from './dto/message-response.dto';
import { MessagesConversationsService } from './messages-conversations.service';
import { hiddenCounterpartIds } from './message-visibility.helper';

export async function listConversationPage(
  prisma: PrismaService,
  messages: MessagesConversationsService,
  userId: string,
  tenantId: string,
  query: ConversationListQueryDto,
) {
  const limit = query.limit ?? 50;
  // FR-001: a blocked counterpart's messages do not appear as a last-message
  // preview; an overflowing block lookup hides every preview (fail closed).
  const blocked = await hiddenCounterpartIds(prisma, tenantId, userId, []);
  const where = {
    tenant_id: tenantId,
    is_archived: false,
    conversation_participants: {
      some: { tenant_id: tenantId, user_id: userId, left_at: null },
    },
  };
  const [rows, total] = await Promise.all([
    prisma.conversations.findMany({
      where,
      include: {
        conversation_participants: {
          where: { left_at: null },
          include: {
            users: { include: { profiles: { select: { full_name: true } } } },
          },
        },
        conversation_messages: {
          where: {
            is_deleted: false,
            suppressions: { none: { recipient_id: userId } },
            sender_id: { notIn: blocked.hidden },
            ...(blocked.complete ? {} : { id: { in: [] } }),
          },
          orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
          take: 1,
          include: { users: true },
        },
      },
      ...createdAtCursorArgs(decodeCreatedAtCursor(query.after)),
      orderBy: [
        { last_message_at: { sort: 'desc' as const, nulls: 'last' as const } },
        { id: 'desc' as const },
      ],
      take: limit + 1,
    }),
    prisma.conversations.count({ where }),
  ]);
  const page = toCursorPage(rows, limit, total);
  const ids = page.data.map((conversation) => conversation.id);
  const unreadRows = ids.length
    ? await prisma.$queryRaw<{ conversation_id: string; unread: number }[]>`
        SELECT cm.conversation_id, COUNT(*)::int AS unread
        FROM conversation_messages cm
        JOIN conversation_participants cp
          ON cp.conversation_id = cm.conversation_id
         AND cp.user_id = ${userId}::uuid
         AND cp.tenant_id = ${tenantId}::uuid
         AND cp.left_at IS NULL
        WHERE cm.tenant_id = ${tenantId}::uuid
          AND cm.is_deleted = false
          AND cm.sender_id <> ${userId}::uuid
          AND cm.conversation_id = ANY(${ids}::uuid[])
          AND (cp.last_read_at IS NULL OR cm.created_at > cp.last_read_at)
          AND NOT EXISTS (
            SELECT 1 FROM comm_message_suppressions cs
             WHERE cs.message_id = cm.id
               AND cs.recipient_id = ${userId}::uuid)
          AND NOT EXISTS (
            SELECT 1 FROM comm_user_blocks b
             WHERE b.tenant_id = ${tenantId}::uuid
               AND b.state = 'active'
               AND ((b.blocker_id = ${userId}::uuid AND b.blockee_id = cm.sender_id)
                 OR (b.blockee_id = ${userId}::uuid AND b.blocker_id = cm.sender_id)))
        GROUP BY cm.conversation_id
      `
    : [];
  const unread = new Map(
    unreadRows.map((row) => [row.conversation_id, row.unread]),
  );
  const data = await Promise.all(
    page.data.map(async (conversation) => {
      const last = conversation.conversation_messages[0];
      return {
        id: conversation.id,
        type: conversation.type || 'direct',
        title: conversation.title,
        participants: conversation.conversation_participants.map(
          (participant): ConversationParticipantDto => ({
            userId: participant.user_id,
            displayName: participant.users?.profiles?.full_name ?? undefined,
            role: participant.role || 'member',
            joinedAt: (
              participant.joined_at ??
              participant.created_at ??
              new Date()
            ).toISOString(),
          }),
        ),
        lastMessage: last
          ? await messages.toMessageResponse(last, tenantId)
          : null,
        lastMessageAt: conversation.last_message_at?.toISOString() ?? null,
        unreadCount: unread.get(conversation.id) ?? 0,
        createdAt: (conversation.created_at ?? new Date()).toISOString(),
      };
    }),
  );
  return { data, meta: page.meta };
}

export async function countUnreadConversationMessages(
  prisma: PrismaService,
  userId: string,
  tenantId: string,
): Promise<{ count: number }> {
  const [row] = await prisma.$queryRaw<{ unread: number }[]>`
    SELECT COUNT(*)::int AS unread
    FROM conversation_messages cm
    JOIN conversation_participants cp
      ON cp.conversation_id = cm.conversation_id
     AND cp.user_id = ${userId}::uuid
     AND cp.tenant_id = ${tenantId}::uuid
     AND cp.left_at IS NULL
    JOIN conversations c
      ON c.id = cm.conversation_id
     AND c.tenant_id = ${tenantId}::uuid
     AND c.is_archived = false
    WHERE cm.tenant_id = ${tenantId}::uuid
      AND cm.is_deleted = false
      AND cm.sender_id <> ${userId}::uuid
      AND (cp.last_read_at IS NULL OR cm.created_at > cp.last_read_at)
      AND NOT EXISTS (
        SELECT 1 FROM comm_message_suppressions cs
         WHERE cs.message_id = cm.id
           AND cs.recipient_id = ${userId}::uuid)
      AND NOT EXISTS (
        SELECT 1 FROM comm_user_blocks b
         WHERE b.tenant_id = ${tenantId}::uuid
           AND b.state = 'active'
           AND ((b.blocker_id = ${userId}::uuid AND b.blockee_id = cm.sender_id)
             OR (b.blockee_id = ${userId}::uuid AND b.blocker_id = cm.sender_id)))
  `;
  return { count: row?.unread ?? 0 };
}
