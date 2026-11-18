import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { NotificationDeliveryService } from './notification-delivery.service';
import { loadFanOutPolicy } from './notification-fanout-policy.helper';
import { fanOutGradeRelease } from './notification-grade-release.helper';
import type { GradeReleaseCaller } from './notification-grade-release-guard';
import { stripServerOwnedMetadata } from './notification-single-send.helper';

@Injectable()
export class NotificationTriggersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly delivery: NotificationDeliveryService,
  ) {}

  async createBulkNotifications(
    notifications: Array<{
      tenant_id: string;
      user_id: string;
      title: string;
      message: string;
      type?: 'info' | 'warning' | 'error' | 'success';
      category?: 'grade' | 'fee' | 'announcement' | 'attendance';
      metadata?: Record<string, unknown>;
    }>,
    tenantId?: string,
    /** SEC-F2: the human route caller; absent for server-internal fan-out. */
    senderId?: string,
  ): Promise<void> {
    let items = notifications;
    // Authenticated bulk endpoint: force the tenant onto every notification and
    // drop non-member recipients (closes cross-tenant spoof + foreign delivery).
    if (tenantId) {
      const userIds = [...new Set(notifications.map((n) => n.user_id))];
      const members = userIds.length
        ? await this.prisma.profiles.findMany({
            where: { id: { in: userIds }, tenant_id: tenantId },
            select: { id: true },
            take: userIds.length,
          })
        : [];
      const valid = new Set(members.map((m) => m.id));
      items = notifications
        .filter((n) => valid.has(n.user_id))
        .map((n) => ({ ...n, tenant_id: tenantId }));
    }
    const userIds = [...new Set(items.map((n) => n.user_id))];
    const { prefsByUser, optOutsByUser } = await loadFanOutPolicy(
      this.prisma,
      userIds,
      tenantId,
    );
    const promises = items.map((n) =>
      this.delivery.sendNotification(
        {
          tenantId: n.tenant_id,
          userId: n.user_id,
          title: n.title,
          message: n.message,
          type: n.type || 'info',
          category: n.category,
          channels: ['push'],
          // A route caller cannot author server-owned metadata (SEC-F2).
          data: senderId ? stripServerOwnedMetadata(n.metadata) : n.metadata,
          ...(senderId ? { sender: { actorId: senderId } } : {}),
        },
        prefsByUser.get(n.user_id) ?? null,
        optOutsByUser.get(n.user_id) ?? new Set(),
      ),
    );
    await Promise.allSettled(promises);
  }

  async fanOutGradeRelease(
    tenantId: string,
    assessmentId: string,
    caller: GradeReleaseCaller,
  ): Promise<number> {
    return fanOutGradeRelease(
      this.prisma,
      this.delivery,
      tenantId,
      assessmentId,
      caller,
    );
  }

  async notifyGradePosted(
    userId: string,
    tenantId: string,
    gradeInfo: Record<string, unknown>,
  ): Promise<void> {
    await this.delivery.sendNotification({
      userId,
      tenantId,
      title: 'New Grade Posted',
      message: `Your grade for ${(gradeInfo.subject as string) || ''} has been posted: ${(gradeInfo.score as string) || ''}`,
      type: 'info',
      category: 'grade',
      channels: ['push', 'email'],
      data: gradeInfo,
    });
  }

  async notifyFeeReminder(
    userId: string,
    tenantId: string,
    feeInfo: Record<string, unknown>,
  ): Promise<void> {
    await this.delivery.sendNotification({
      userId,
      tenantId,
      title: 'Fee Payment Reminder',
      message: `Your fee payment of ${(feeInfo.amount as string) || ''} is due on ${(feeInfo.dueDate as string) || ''}`,
      type: 'warning',
      category: 'fee',
      channels: ['push', 'email', 'sms'],
      data: feeInfo,
    });
  }

  async notifyAbsence(
    userId: string,
    tenantId: string,
    attendanceInfo: Record<string, unknown>,
  ): Promise<void> {
    await this.delivery.sendNotification({
      userId,
      tenantId,
      title: 'Absence Notification',
      message: `Your child was marked absent on ${(attendanceInfo.date as string) || ''}`,
      type: 'warning',
      category: 'attendance',
      channels: ['push', 'sms'],
      data: attendanceInfo,
    });
  }
}
