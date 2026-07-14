import { Injectable } from '@nestjs/common';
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

const clampLimit = (limit?: number): number =>
  Math.min(100, Math.max(1, Math.trunc(limit ?? 20) || 20));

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
    const messages = await this.prisma.messages.findMany({
      where: { sender_id: userId, tenant_id: tenantId },
      orderBy: { sent_at: 'desc' },
      take: 100,
      select: {
        subject: true,
        sent_at: true,
        message_recipients: {
          where: { deleted_at: null },
          select: {
            id: true,
            recipient_id: true,
            read_at: true,
            users: { select: { first_name: true, last_name: true } },
          },
          take: 500,
        },
      },
    });
    const out: SentNotificationItem[] = [];
    for (const m of messages) {
      for (const r of m.message_recipients) {
        out.push({
          id: r.id,
          recipient_id: r.recipient_id,
          recipient_name: fullName(r.users) || undefined,
          subject: m.subject,
          sent_at: m.sent_at.toISOString(),
          status: r.read_at ? 'delivered' : 'sent',
        });
      }
    }
    return out;
  }
}
