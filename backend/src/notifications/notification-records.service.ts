import { Injectable, Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { Notification } from './notification-push.service';
import {
  createdAtCursorArgs,
  decodeCreatedAtCursor,
  toCursorPage,
} from '../common/keyset-pagination.helper';
import { withholdRestrictedPreviews } from './notification-message-preview.helper';

@Injectable()
export class NotificationRecordsService {
  private readonly logger = new Logger(NotificationRecordsService.name);

  constructor(private readonly prisma: PrismaService) {}

  async getUserNotifications(
    userId: string,
    tenantId: string,
    options: { limit?: number; unreadOnly?: boolean; after?: string } = {},
  ) {
    const whereClause: Prisma.notificationsWhereInput = {
      recipient_id: userId,
      tenant_id: tenantId,
      deleted_at: null,
    };
    if (options.unreadOnly) whereClause.status = { not: 'read' };
    const limit = Math.min(Math.max(options.limit ?? 50, 1), 100);
    const [notifications, total] = await Promise.all([
      this.prisma.notifications.findMany({
        where: whereClause,
        orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
        take: limit + 1,
        ...createdAtCursorArgs(decodeCreatedAtCursor(options.after)),
      }),
      this.prisma.notifications.count({ where: whereClause }),
    ]);
    const page = toCursorPage(notifications, limit, total);
    const visible = await withholdRestrictedPreviews(
      this.prisma,
      tenantId,
      page.data,
    );
    const data: Notification[] = visible.map((n) => ({
      id: n.id,
      tenantId,
      userId: n.recipient_id,
      title: n.subject || '',
      message: n.body,
      type: (n.type as Notification['type']) || 'info',
      channels: ((n.metadata as Record<string, unknown>)?.original_channels || [
        n.channel,
      ]) as ('push' | 'email' | 'sms')[],
      data: n.metadata as Record<string, unknown>,
      read: n.status === 'read',
      createdAt: n.created_at,
    }));
    return { data, meta: page.meta };
  }

  /** `true` only when the caller's own row is now recorded as read (NI-4). */
  async markAsRead(
    notificationId: string,
    userId: string,
    tenantId: string,
  ): Promise<true | undefined> {
    const existing = await this.prisma.notifications.findFirst({
      where: {
        id: notificationId,
        recipient_id: userId,
        tenant_id: tenantId,
        deleted_at: null,
      },
    });
    if (!existing) {
      this.logger.warn(
        `Notification ${notificationId} not found for user ${userId}`,
      );
      return;
    }
    await this.prisma.notifications.update({
      where: { id: notificationId, recipient_id: userId, tenant_id: tenantId },
      data: { status: 'read' },
    });
    this.logger.log(
      `Notification ${notificationId} marked as read by ${userId}`,
    );
    return true;
  }

  async markAllAsRead(userId: string, tenantId: string): Promise<void> {
    await this.prisma.notifications.updateMany({
      where: {
        recipient_id: userId,
        tenant_id: tenantId,
        status: { not: 'read' },
        deleted_at: null,
      },
      data: { status: 'read' },
    });
    this.logger.log(`All notifications marked as read for user ${userId}`);
  }

  async deleteAllRead(userId: string, tenantId: string): Promise<void> {
    await this.prisma.notifications.updateMany({
      where: {
        recipient_id: userId,
        tenant_id: tenantId,
        status: 'read',
        deleted_at: null,
      },
      data: { deleted_at: new Date() },
    });
    this.logger.log(`All read notifications soft-deleted by ${userId}`);
  }

  // R68-05: mark a batch of notifications read in ONE scoped updateMany. The
  // recipient_id filter means a caller can only mark their OWN notifications
  // (no IDOR), and the `id IN (ids)` bound replaces the old per-id loop that
  // issued 2 queries per id. Returns the number actually transitioned.
  async markManyAsRead(
    ids: string[],
    userId: string,
    tenantId: string,
  ): Promise<number> {
    if (!ids.length) return 0;
    const { count } = await this.prisma.notifications.updateMany({
      where: {
        id: { in: ids },
        recipient_id: userId,
        tenant_id: tenantId,
        status: { not: 'read' },
        deleted_at: null,
      },
      data: { status: 'read' },
    });
    return count;
  }

  async getUnreadCount(userId: string, tenantId: string): Promise<number> {
    return this.prisma.notifications.count({
      where: {
        recipient_id: userId,
        tenant_id: tenantId,
        status: { not: 'read' },
        deleted_at: null,
      },
    });
  }

  async deleteNotification(
    notificationId: string,
    userId: string,
    tenantId: string,
  ): Promise<void> {
    const existing = await this.prisma.notifications.findFirst({
      where: {
        id: notificationId,
        recipient_id: userId,
        tenant_id: tenantId,
        deleted_at: null,
      },
    });
    if (!existing) {
      this.logger.warn(
        `Notification ${notificationId} not found for user ${userId}`,
      );
      return;
    }
    await this.prisma.notifications.update({
      where: { id: notificationId, recipient_id: userId, tenant_id: tenantId },
      data: { deleted_at: new Date() },
    });
    this.logger.log(`Notification ${notificationId} soft-deleted by ${userId}`);
  }
}
