import type { Prisma } from '@prisma/client';
import type { PrismaService } from '../prisma/prisma.service';
import { isOutsideSchool } from './conversation-group-school.helper';

/**
 * features/feature-31 FR-029 rules 2 and 3: what a viewer may see of a
 * conversation of the explicit type `group`. A current member sees only what was
 * sent after their latest join; a removed member sees nothing. `null` stands
 * for "not a group", which these rules do not narrow.
 */
export interface GroupAccess {
  /** Only messages sent after this instant; `null` means none at all. */
  after: Date | null;
}

export interface GroupMemberRow {
  joined_at?: Date | null;
  created_at?: Date | null;
  left_at?: Date | null;
}

export function memberAccess(row: GroupMemberRow | undefined): GroupAccess {
  if (!row || row.left_at) return { after: null };
  return { after: row.joined_at ?? row.created_at ?? null };
}

export function isSentInWindow(
  access: GroupAccess | null,
  sentAt: Date | null | undefined,
): boolean {
  if (!access) return true;
  if (!access.after || !sentAt) return false;
  return sentAt.getTime() > access.after.getTime();
}

/** Access from the viewer's own participant row of one conversation. */
export async function groupAccess(
  prisma: Pick<PrismaService, 'conversation_participants' | 'profiles'>,
  tenantId: string,
  conversationId: string,
  userId: string,
): Promise<GroupAccess | null> {
  const rows = await prisma.conversation_participants.findMany({
    where: {
      conversation_id: conversationId,
      tenant_id: tenantId,
      user_id: userId,
    },
    select: {
      joined_at: true,
      created_at: true,
      left_at: true,
      conversations: { select: { type: true, created_by: true } },
    },
    take: 1,
  });
  const row = rows[0];
  if (row?.conversations?.type !== 'group') return null;
  // FR-029 rule 5: a member outside the group's school sees nothing.
  const outside = await isOutsideSchool(
    prisma,
    tenantId,
    row.conversations.created_by,
    userId,
  );
  return outside ? { after: null } : memberAccess(row);
}

/** The history where-fragment; `AND` so a page cursor cannot overwrite it. */
export function groupHistoryWhere(
  access: GroupAccess | null,
): Prisma.conversation_messagesWhereInput {
  if (!access) return {};
  if (!access.after) return { id: { in: [] } };
  return { AND: [{ created_at: { gt: access.after } }] };
}

/**
 * Whether the user may read or act on one stored message: always outside a
 * group; in a group only as a current member who had joined when it was sent.
 */
export async function mayAccessGroupMessage(
  prisma: Pick<Prisma.TransactionClient, 'conversation_messages' | 'profiles'>,
  tenantId: string,
  userId: string,
  messageId: string,
): Promise<boolean> {
  const message = await prisma.conversation_messages.findFirst({
    where: { id: messageId, tenant_id: tenantId },
    select: {
      created_at: true,
      conversations: {
        select: {
          type: true,
          created_by: true,
          conversation_participants: {
            where: { tenant_id: tenantId, user_id: userId },
            select: { joined_at: true, created_at: true, left_at: true },
            take: 1,
          },
        },
      },
    },
  });
  const conversation = message?.conversations;
  if (conversation?.type !== 'group') return true;
  if (
    await isOutsideSchool(prisma, tenantId, conversation.created_by, userId)
  ) {
    return false;
  }
  return isSentInWindow(
    memberAccess(conversation.conversation_participants[0]),
    message?.created_at,
  );
}
