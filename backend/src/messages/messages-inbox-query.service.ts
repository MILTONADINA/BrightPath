import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  DeliveryStatusDto,
  InboxMessageDto,
  toInboxMessage,
} from './messages-inbox-query.helper';
import { hiddenLegacyInboxCounterparts } from './messages-inbox-visibility.helper';
import { currentlyAllowedSearchRows } from './messages-search-relationship.helper';

const SEARCH_CAP = 100;
const USER_SELECT = {
  id: true,
  first_name: true,
  last_name: true,
  avatar_url: true,
} as const;

/**
 * Read-only inbox helpers over the `messages` / `message_recipients` tables
 * (the same tables the portal's realigned /communication inbox reads): the
 * caller's unread badge count, a subject/body search, and per-recipient
 * delivery status for a message the caller sent. Every query is tenant-scoped
 * and honours the `message_recipients.deleted_at` soft-delete.
 */
@Injectable()
export class MessagesInboxQueryService {
  constructor(private readonly prisma: PrismaService) {}

  private async tenant(userId: string): Promise<string | null> {
    const u = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    return u?.tenant_id ?? null;
  }

  /** Number of unread messages addressed to the caller (badge count). */
  async unreadCount(userId: string): Promise<{ count: number }> {
    const tenantId = await this.tenant(userId);
    if (!tenantId) return { count: 0 };
    // FR-001: a hidden counterpart's messages are not counted (no leaked count).
    const visibility = await hiddenLegacyInboxCounterparts(
      this.prisma,
      tenantId,
      userId,
      { received: {}, receivedRecipient: { read_at: null } },
    );
    if (!visibility.complete) return { count: 0 };
    const count = await this.prisma.message_recipients.count({
      where: {
        tenant_id: tenantId,
        recipient_id: userId,
        read_at: null,
        deleted_at: null,
        messages: { sender_id: { notIn: visibility.hidden } },
      },
    });
    return { count };
  }

  /** Search the caller's messages (sent or received) by subject/body. */
  async search(userId: string, term?: string): Promise<InboxMessageDto[]> {
    const trimmed = (term ?? '').trim();
    if (!trimmed) return [];
    const tenantId = await this.tenant(userId);
    if (!tenantId) return [];
    const match = {
      OR: [
        { subject: { contains: trimmed, mode: 'insensitive' as const } },
        { body: { contains: trimmed, mode: 'insensitive' as const } },
      ],
    };
    // FR-001: hidden counterparts are excluded inside the capped query, so the
    // result carries no count of hidden hits; an undecidable view returns nothing.
    const { hidden, complete } = await hiddenLegacyInboxCounterparts(
      this.prisma,
      tenantId,
      userId,
      { received: match, sent: match },
    );
    if (!complete) return [];
    const rows = await this.prisma.messages.findMany({
      where: {
        tenant_id: tenantId,
        AND: [
          match,
          {
            OR: [
              {
                sender_id: userId,
                message_recipients: {
                  some: { deleted_at: null, recipient_id: { notIn: hidden } },
                },
              },
              {
                sender_id: { notIn: hidden },
                message_recipients: {
                  some: { recipient_id: userId, deleted_at: null },
                },
              },
            ],
          },
        ],
      },
      include: {
        users: { select: USER_SELECT },
        message_recipients: {
          where: { deleted_at: null, recipient_id: { notIn: hidden } },
          include: { users: { select: USER_SELECT } },
        },
      },
      orderBy: { created_at: 'desc' },
      take: SEARCH_CAP,
    });
    // FR-028: drop rows whose relationship-bound counterpart was revoked. The
    // response is a bare list with no total, so nothing hints at hidden hits.
    const allowed = await currentlyAllowedSearchRows(
      this.prisma,
      tenantId,
      userId,
      rows,
    );
    return allowed.map((m) => toInboxMessage(m, userId));
  }

  /** Per-recipient delivery status for a message the caller sent. */
  async deliveryStatus(
    userId: string,
    messageId: string,
  ): Promise<DeliveryStatusDto[]> {
    const tenantId = await this.tenant(userId);
    if (!tenantId) return [];
    // Delivery status exposes every recipient's read state, so restrict it to
    // the sender — a non-sender (or missing message) gets an honest empty list.
    const message = await this.prisma.messages.findFirst({
      where: { id: messageId, tenant_id: tenantId, sender_id: userId },
      select: { id: true, sent_at: true, created_at: true },
    });
    if (!message) return [];
    const recipients = await this.prisma.message_recipients.findMany({
      where: { message_id: messageId, tenant_id: tenantId, deleted_at: null },
      select: { id: true, recipient_id: true, read_at: true },
      take: 1000,
    });
    const sentAt = (message.sent_at ?? message.created_at).toISOString();
    return recipients.map((r) => ({
      id: r.id,
      message_id: messageId,
      recipient_id: r.recipient_id,
      channel_type: 'in_app',
      status: r.read_at ? ('read' as const) : ('sent' as const),
      sent_at: sentAt,
      delivered_at: null,
      read_at: r.read_at ? r.read_at.toISOString() : null,
      error_message: null,
    }));
  }
}
