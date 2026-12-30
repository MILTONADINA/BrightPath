import type { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  createdAtCursorArgs,
  decodeCreatedAtCursor,
  toCursorPage,
} from '../common/keyset-pagination.helper';
import type { ConversationListQueryDto } from './dto/conversation-list-query.dto';
import type { ConversationParticipantDto } from './dto/message-response.dto';
import { MessagesConversationsService } from './messages-conversations.service';
import {
  VISIBILITY_LOOKUP_CAP,
  hiddenCounterpartIds,
  moderatedMessageIds,
  withRestoredContent,
  type HiddenCounterparts,
} from './message-visibility.helper';
import { restoredVersionContents } from './message-restored-version.helper';
import {
  isSentInWindow,
  memberAccess,
} from './conversation-group-window.helper';
import { groupsHiddenFromViewer } from './conversation-group-school.helper';

/**
 * features/feature-09 FR-001 (BP-COMMS-BLOCK-001): the counterparts hidden from the
 * viewer across one page of conversations: every active block plus the relationship
 * check over every past or present member of those conversations. Fail closed: an
 * overflowing member lookup hides every preview and zeroes every unread count.
 */
async function pageHiddenCounterparts(
  prisma: PrismaService,
  tenantId: string,
  userId: string,
  conversationIds: readonly string[],
): Promise<HiddenCounterparts> {
  if (conversationIds.length === 0) return { hidden: [], complete: true };
  const members = await prisma.conversation_participants.findMany({
    where: {
      tenant_id: tenantId,
      conversation_id: { in: [...conversationIds] },
      user_id: { not: userId },
    },
    select: { user_id: true },
    distinct: ['user_id'],
    take: VISIBILITY_LOOKUP_CAP + 1,
  });
  if (members.length > VISIBILITY_LOOKUP_CAP) {
    return { hidden: [], complete: false };
  }
  return hiddenCounterpartIds(
    prisma,
    tenantId,
    userId,
    members.map((member) => member.user_id),
  );
}

type PreviewMessage = Prisma.conversation_messagesGetPayload<{
  include: { users: true };
}>;

/** The last message each conversation of the page may show the viewer as a preview. */
async function lastVisibleMessages(
  prisma: PrismaService,
  tenantId: string,
  userId: string,
  conversationIds: string[],
  visibility: HiddenCounterparts,
): Promise<Map<string, PreviewMessage>> {
  const previews = new Map<string, PreviewMessage>();
  if (conversationIds.length === 0 || !visibility.complete) return previews;
  const rows = await prisma.conversations.findMany({
    where: { tenant_id: tenantId, id: { in: conversationIds } },
    select: {
      id: true,
      conversation_messages: {
        where: {
          tenant_id: tenantId,
          is_deleted: false,
          suppressions: { none: { recipient_id: userId } },
          sender_id: { notIn: visibility.hidden },
        },
        orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
        take: 1,
        include: { users: true },
      },
    },
    take: conversationIds.length, // id is unique: one row per page conversation
  });
  for (const row of rows) {
    const last = row.conversation_messages[0];
    if (last) previews.set(row.id, last);
  }
  return previews;
}

/** Unread counts per conversation of the page, without hidden counterparts. */
async function unreadByConversation(
  prisma: PrismaService,
  tenantId: string,
  userId: string,
  conversationIds: string[],
  visibility: HiddenCounterparts,
): Promise<Map<string, number>> {
  if (conversationIds.length === 0 || !visibility.complete) return new Map();
  const rows = await prisma.$queryRaw<
    { conversation_id: string; unread: number }[]
  >`
    SELECT cm.conversation_id, COUNT(*)::int AS unread
    FROM conversation_messages cm
    JOIN conversation_participants cp
      ON cp.conversation_id = cm.conversation_id
     AND cp.user_id = ${userId}::uuid
     AND cp.tenant_id = ${tenantId}::uuid
     AND cp.left_at IS NULL
    JOIN conversations c
      ON c.id = cm.conversation_id
     AND c.tenant_id = ${tenantId}::uuid
    WHERE cm.tenant_id = ${tenantId}::uuid
      AND cm.is_deleted = false
      AND cm.sender_id <> ${userId}::uuid
      AND (c.type IS DISTINCT FROM 'group'
        OR cm.created_at > COALESCE(cp.joined_at, cp.created_at))
      AND NOT (cm.sender_id = ANY(${visibility.hidden}::uuid[]))
      AND cm.conversation_id = ANY(${conversationIds}::uuid[])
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
  `;
  return new Map(rows.map((row) => [row.conversation_id, row.unread]));
}

export async function listConversationPage(
  prisma: PrismaService,
  messages: MessagesConversationsService,
  userId: string,
  tenantId: string,
  query: ConversationListQueryDto,
) {
  const limit = query.limit ?? 50;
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
  const fetched = toCursorPage(rows, limit, total);
  // FR-029 rule 5: a group of another school is not listed to the viewer.
  const unseen = await groupsHiddenFromViewer(
    prisma,
    tenantId,
    userId,
    fetched.data,
  );
  const page = {
    ...fetched,
    data: fetched.data.filter((conversation) => !unseen.has(conversation.id)),
  };
  const ids = page.data.map((conversation) => conversation.id);
  // FR-001: previews and unread counts apply blocks AND the relationship check, the
  // same visibility as history; an undecidable view shows no preview and no count.
  const visibility = await pageHiddenCounterparts(
    prisma,
    tenantId,
    userId,
    ids,
  );
  const [lastMessages, unread] = await Promise.all([
    lastVisibleMessages(prisma, tenantId, userId, ids, visibility),
    unreadByConversation(prisma, tenantId, userId, ids, visibility),
  ]);
  // FR-006: a restricted last message is shown only as its moderated projection.
  const lastIds = [...lastMessages.values()].map((message) => message.id);
  const moderated = await moderatedMessageIds(prisma, tenantId, lastIds);
  // FR-016: a last message whose upheld appeal restored a version previews it.
  const restored = await restoredVersionContents(prisma, tenantId, lastIds);
  const data = await Promise.all(
    page.data.map(async (conversation) => {
      const newest = lastMessages.get(conversation.id);
      // FR-029: the newest message predating the viewer's join is no preview.
      const access =
        conversation.type === 'group'
          ? memberAccess(
              conversation.conversation_participants.find(
                (participant) => participant.user_id === userId,
              ),
            )
          : null;
      const last =
        newest && isSentInWindow(access, newest.created_at)
          ? newest
          : undefined;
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
          ? await messages.toMessageResponse(
              withRestoredContent(last, restored.contents),
              tenantId,
              !restored.complete || moderated.has(last.id),
            )
          : null,
        lastMessageAt: conversation.last_message_at?.toISOString() ?? null,
        unreadCount: unread.get(conversation.id) ?? 0,
        createdAt: (conversation.created_at ?? new Date()).toISOString(),
      };
    }),
  );
  return { data, meta: page.meta };
}

/**
 * The unread badge across every conversation. FR-001: counted per sender first, then
 * every hidden counterpart (block or revoked relationship) is dropped. More distinct
 * unread senders than the lookup cap, or an undecidable view, counts zero (fail closed).
 */
export async function countUnreadConversationMessages(
  prisma: PrismaService,
  userId: string,
  tenantId: string,
): Promise<{ count: number }> {
  const rows = await prisma.$queryRaw<{ sender_id: string; unread: number }[]>`
    SELECT cm.sender_id, COUNT(*)::int AS unread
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
      AND (c.type IS DISTINCT FROM 'group'
        OR cm.created_at > COALESCE(cp.joined_at, cp.created_at))
      AND (c.type IS DISTINCT FROM 'group' OR EXISTS (
        SELECT 1 FROM profiles viewer
          JOIN profiles creator
            ON creator.organization_id = viewer.organization_id
           AND creator.tenant_id = viewer.tenant_id
         WHERE viewer.id = ${userId}::uuid
           AND viewer.tenant_id = ${tenantId}::uuid
           AND creator.id = c.created_by))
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
    GROUP BY cm.sender_id
    LIMIT ${VISIBILITY_LOOKUP_CAP + 1}
  `;
  if (rows.length > VISIBILITY_LOOKUP_CAP) return { count: 0 };
  const { hidden, complete } = await hiddenCounterpartIds(
    prisma,
    tenantId,
    userId,
    rows.map((row) => row.sender_id),
  );
  if (!complete) return { count: 0 };
  const hiddenSet = new Set(hidden);
  const count = rows
    .filter((row) => !hiddenSet.has(row.sender_id))
    .reduce((sum, row) => sum + row.unread, 0);
  return { count };
}
