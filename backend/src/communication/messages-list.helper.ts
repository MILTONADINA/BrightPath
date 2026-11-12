import { ForbiddenException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CommMessageFolder } from './dto/comm-messages.dto';
import {
  hiddenLegacyInboxCounterparts,
  legacyVisibleMessageWhere,
} from '../messages/messages-inbox-visibility.helper';

const personSelect = {
  id: true,
  tenant_id: true,
  first_name: true,
  last_name: true,
  avatar_url: true,
} as const;

type ListRow = Prisma.messagesGetPayload<{
  include: {
    users: { select: typeof personSelect };
    message_recipients: {
      include: { users: { select: typeof personSelect } };
    };
  };
}>;

function mailboxWhere(
  tenantId: string,
  userId: string,
  folder: CommMessageFolder,
): Prisma.messagesWhereInput {
  if (folder === CommMessageFolder.SENT) {
    return {
      tenant_id: tenantId,
      sender_id: userId,
      message_recipients: {
        // Prisma runs with service_role, so the delivery row and recipient
        // identity both need an explicit tenant proof.  Legacy NULL-tenant
        // rows are deliberately not treated as evidence of ownership.
        some: {
          tenant_id: tenantId,
          deleted_at: null,
          users: { tenant_id: tenantId },
        },
      },
    };
  }

  return {
    tenant_id: tenantId,
    users: { tenant_id: tenantId },
    message_recipients: {
      some: {
        recipient_id: userId,
        tenant_id: tenantId,
        deleted_at: null,
        archived_at:
          folder === CommMessageFolder.ARCHIVED ? { not: null } : null,
      },
    },
  };
}

function toPerson(person: ListRow['users'] | null, tenantId: string) {
  if (!person || person.tenant_id !== tenantId) return null;
  return {
    id: person.id,
    first_name: person.first_name,
    last_name: person.last_name,
    ...(person.avatar_url ? { photo_url: person.avatar_url } : {}),
  };
}

function toListItem(row: ListRow, tenantId: string, folder: CommMessageFolder) {
  const recipients = row.message_recipients.map((entry) => ({
    id: entry.recipient_id,
    first_name:
      entry.users.tenant_id === tenantId ? entry.users.first_name : '',
    last_name: entry.users.tenant_id === tenantId ? entry.users.last_name : '',
    ...(entry.users.tenant_id === tenantId && entry.users.avatar_url
      ? { photo_url: entry.users.avatar_url }
      : {}),
    read_at: entry.read_at?.toISOString() ?? null,
  }));
  const callerEntry =
    folder === CommMessageFolder.SENT ? undefined : row.message_recipients[0];
  const isRead =
    folder === CommMessageFolder.SENT
      ? recipients.length > 0 && recipients.every((entry) => entry.read_at)
      : callerEntry?.read_at != null;
  const readAt =
    folder === CommMessageFolder.SENT && recipients.length !== 1
      ? null
      : (recipients[0]?.read_at ?? null);

  return {
    id: row.id,
    tenant_id: row.tenant_id,
    sender_id: row.sender_id,
    recipient_id: recipients[0]?.id ?? null,
    subject: row.subject,
    content: row.body,
    // Kept as a value alias for existing compose/history consumers. It is
    // deliberately mapped, not an assertion that a raw list row is returned.
    body: row.body,
    is_read: isRead,
    read_at: readAt,
    is_archived: callerEntry?.archived_at != null,
    status: isRead ? 'read' : 'unread',
    parent_message_id: row.parent_message_id,
    sent_at: row.sent_at.toISOString(),
    created_at: row.created_at.toISOString(),
    sender: toPerson(row.users, tenantId),
    recipient: recipients[0] ?? null,
    recipients,
    recipient_count: recipients.length,
  };
}

export async function listMessages(
  prisma: PrismaService,
  userId: string,
  tenantId: string,
  page: number,
  limit: number,
  folder: CommMessageFolder,
  search?: string,
) {
  if (!tenantId || !userId) {
    throw new ForbiddenException('User and tenant context are required');
  }

  const mailbox = mailboxWhere(tenantId, userId, folder);
  const term = search?.trim();
  const match: Prisma.messagesWhereInput = term
    ? {
        OR: [
          { subject: { contains: term, mode: 'insensitive' } },
          { body: { contains: term, mode: 'insensitive' } },
        ],
      }
    : {};
  // FR-001 (BP-BLUEPRINT-0284-R03-AC-001): hidden counterparts (active block either
  // way, revoked relationship) are filtered inside both the page and the total, so
  // the total never counts a hidden hit. An undecidable view is an empty page.
  const { hidden, complete } = await hiddenLegacyInboxCounterparts(
    prisma,
    tenantId,
    userId,
    { received: match, sent: match },
  );
  if (!complete) {
    return { data: [], meta: { total: 0, page, limit, hasMore: false } };
  }
  const where: Prisma.messagesWhereInput = {
    AND: [mailbox, match, legacyVisibleMessageWhere(hidden)],
  };
  const recipientWhere = {
    tenant_id: tenantId,
    deleted_at: null,
    recipient_id: { notIn: hidden },
    users: { tenant_id: tenantId },
    ...(folder === CommMessageFolder.SENT
      ? {}
      : {
          recipient_id: userId,
          archived_at:
            folder === CommMessageFolder.ARCHIVED ? { not: null } : null,
        }),
  };
  const [rows, total] = await Promise.all([
    prisma.messages.findMany({
      where,
      skip: (page - 1) * limit,
      take: limit,
      orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
      include: {
        users: { select: personSelect },
        // Inbox/archived callers see only their delivery row. Senders may see
        // all in-tenant recipients, but never recipient emails.
        message_recipients: {
          where: recipientWhere,
          include: { users: { select: personSelect } },
        },
      },
    }),
    prisma.messages.count({ where }),
  ]);

  return {
    data: rows.map((row) => toListItem(row, tenantId, folder)),
    meta: { total, page, limit, hasMore: page * limit < total },
  };
}
