import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

export interface SystemNotification {
  id: string;
  tenant_id?: string;
  title: string;
  message: string;
  notification_type: 'info' | 'warning' | 'error' | 'maintenance';
  priority: 'low' | 'medium' | 'high' | 'urgent';
  is_read: boolean;
  expires_at?: string;
  action_url?: string;
  metadata: Record<string, unknown>;
  created_at: string;
}

type NotificationRow = {
  id: string;
  tenant_id: string | null;
  subject: string;
  body: string;
  link_url: string | null;
  read_at: Date | null;
  metadata: unknown;
  created_at: Date;
};

const VALID_TYPES = ['info', 'warning', 'error', 'maintenance'] as const;
const VALID_PRIORITIES = ['low', 'medium', 'high', 'urgent'] as const;
const SELECT = {
  id: true,
  tenant_id: true,
  subject: true,
  body: true,
  link_url: true,
  read_at: true,
  metadata: true,
  created_at: true,
} as const;

/**
 * Read/mark side for platform "system" notifications. Backed by the per-recipient
 * `notifications` table filtered to `type = 'system'` (there is no dedicated
 * system_notifications table). Read state is per-user via `read_at`. The portal's
 * `notification_type`/`priority`/`expires_at` have no columns, so they are derived
 * from `metadata` (falling back to 'info'/'medium'); `action_url` maps to link_url.
 */
@Injectable()
export class NotificationsSystemService {
  constructor(private readonly prisma: PrismaService) {}

  private async tenant(userId: string): Promise<string | null> {
    const u = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    return u?.tenant_id ?? null;
  }

  private static asObject(value: unknown): Record<string, unknown> {
    return value && typeof value === 'object' && !Array.isArray(value)
      ? (value as Record<string, unknown>)
      : {};
  }

  private static map(row: NotificationRow): SystemNotification {
    const meta = NotificationsSystemService.asObject(row.metadata);
    const rawType = meta.notification_type;
    const notification_type = VALID_TYPES.includes(
      rawType as (typeof VALID_TYPES)[number],
    )
      ? (rawType as SystemNotification['notification_type'])
      : 'info';
    const rawPriority = meta.priority;
    const priority = VALID_PRIORITIES.includes(
      rawPriority as (typeof VALID_PRIORITIES)[number],
    )
      ? (rawPriority as SystemNotification['priority'])
      : 'medium';
    const expires_at =
      typeof meta.expires_at === 'string' ? meta.expires_at : undefined;
    return {
      id: row.id,
      tenant_id: row.tenant_id ?? undefined,
      title: row.subject,
      message: row.body,
      notification_type,
      priority,
      is_read: row.read_at != null,
      expires_at,
      action_url: row.link_url ?? undefined,
      metadata: meta,
      created_at: row.created_at.toISOString(),
    };
  }

  /** The current user's system-type notifications, newest first. */
  async listSystem(userId: string): Promise<SystemNotification[]> {
    const tenantId = await this.tenant(userId);
    if (!tenantId) return [];
    const rows = await this.prisma.notifications.findMany({
      where: {
        tenant_id: tenantId,
        recipient_id: userId,
        type: 'system',
        deleted_at: null,
      },
      select: SELECT,
      orderBy: { created_at: 'desc' },
      take: 100,
    });
    return rows.map((r) => NotificationsSystemService.map(r));
  }

  /** Mark one owned system notification as read; re-asserts tenant ownership. */
  async markSystemRead(
    userId: string,
    id: string,
  ): Promise<SystemNotification> {
    const tenantId = await this.tenant(userId);
    if (!tenantId) throw new NotFoundException('Notification not found');
    const existing = await this.prisma.notifications.findFirst({
      where: {
        id,
        tenant_id: tenantId,
        recipient_id: userId,
        type: 'system',
        deleted_at: null,
      },
      select: SELECT,
    });
    if (!existing) throw new NotFoundException('Notification not found');
    if (existing.read_at != null) {
      return NotificationsSystemService.map(existing);
    }
    const updated = await this.prisma.notifications.update({
      where: { id, tenant_id: tenantId, recipient_id: userId },
      data: { read_at: new Date() },
      select: SELECT,
    });
    return NotificationsSystemService.map(updated);
  }
}
