import { Injectable } from '@nestjs/common';
import {
  createdAtCursorArgs,
  type CreatedAtCursor,
} from '../common/keyset-pagination.helper';
import {
  assertMaterializationWithinLimit,
  materializedPageWeight,
} from '../common/materialization-limit.helper';
import { PrismaService } from '../prisma/prisma.service';

export interface TeacherInboxMessage {
  id: string;
  sender_id: string;
  recipient_id: string;
  subject: string;
  body: string;
  sent_at: string;
  read_at?: string;
}

export interface SentNotificationItem {
  id: string;
  recipient_id: string;
  recipient_name?: string;
  subject: string;
  sent_at: string;
  status: 'sent' | 'delivered' | 'failed';
}

interface SentRecipientRow {
  id: string;
  recipient_id: string;
  read_at: Date | null;
  users: { first_name: string; last_name: string } | null;
  messages: { subject: string; sent_at: Date };
}

const clampLimit = (limit?: number): number =>
  Math.min(100, Math.max(1, Math.trunc(limit ?? 20) || 20));

const SENT_HISTORY_PAGE_SIZE = 500;

const fullName = (
  u?: { first_name: string; last_name: string } | null,
): string => (u ? `${u.first_name} ${u.last_name}`.trim() : '');

/**
 * Teacher communications: the inbox (messages addressed to the teacher) and the
 * teacher's own sent history. All scoped to the JWT user + their tenant.
 */
@Injectable()
export class TeacherInboxService {
  constructor(private readonly prisma: PrismaService) {}

  private async tenant(userId: string): Promise<string | null> {
    const u = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    return u?.tenant_id ?? null;
  }

  /** Messages delivered to the teacher (their inbox), newest first. */
  async messages(
    userId: string,
    limit?: number,
  ): Promise<TeacherInboxMessage[]> {
    const tenantId = await this.tenant(userId);
    if (!tenantId) return [];
    const rows = await this.prisma.message_recipients.findMany({
      where: { recipient_id: userId, tenant_id: tenantId, deleted_at: null },
      orderBy: { created_at: 'desc' },
      take: clampLimit(limit),
      select: {
        read_at: true,
        messages: {
          select: {
            id: true,
            sender_id: true,
            subject: true,
            body: true,
            sent_at: true,
          },
        },
      },
    });
    return rows.map((r) => ({
      id: r.messages.id,
      sender_id: r.messages.sender_id,
      recipient_id: userId,
      subject: r.messages.subject,
      body: r.messages.body,
      sent_at: r.messages.sent_at.toISOString(),
      read_at: r.read_at?.toISOString(),
    }));
  }

  /**
   * The teacher's sent history, one row per recipient. Sourced from messages the
   * teacher authored (the notifications table carries no sender column), with
   * delivery status derived from the recipient's read receipt.
   */
  async sentNotifications(userId: string): Promise<SentNotificationItem[]> {
    const tenantId = await this.tenant(userId);
    if (!tenantId) return [];
    // INV-TRUTH-004: the old outer 100-message and nested 500-recipient caps
    // were flattened as complete history. Query final rows and exhaust pages.
    const recipients: SentRecipientRow[] = [];
    let materializedRows = 0;
    let cursor: CreatedAtCursor | null = null;
    for (;;) {
      const page: SentRecipientRow[] =
        await this.prisma.message_recipients.findMany({
          where: {
            tenant_id: tenantId,
            deleted_at: null,
            messages: { sender_id: userId, tenant_id: tenantId },
          },
          select: {
            id: true,
            recipient_id: true,
            read_at: true,
            users: { select: { first_name: true, last_name: true } },
            messages: { select: { subject: true, sent_at: true } },
          },
          orderBy: { id: 'asc' },
          take: SENT_HISTORY_PAGE_SIZE,
          ...createdAtCursorArgs(cursor),
        });
      const incomingRows = materializedPageWeight(
        page,
        (row) => Number(Boolean(row.users)) + Number(Boolean(row.messages)),
      );
      assertMaterializationWithinLimit(
        materializedRows,
        incomingRows,
        'teacher sent-notification history',
      );
      materializedRows += incomingRows;
      recipients.push(...page);
      if (page.length < SENT_HISTORY_PAGE_SIZE) break;
      cursor = { id: page[page.length - 1].id };
    }
    return recipients
      .sort(
        (left, right) =>
          right.messages.sent_at.getTime() - left.messages.sent_at.getTime(),
      )
      .map((recipient) => ({
        id: recipient.id,
        recipient_id: recipient.recipient_id,
        recipient_name: fullName(recipient.users) || undefined,
        subject: recipient.messages.subject,
        sent_at: recipient.messages.sent_at.toISOString(),
        status: recipient.read_at ? 'delivered' : 'sent',
      }));
  }
}
