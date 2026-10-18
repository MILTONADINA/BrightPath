import { Injectable, NotFoundException, OnModuleInit } from '@nestjs/common';
import { DevicePlatform } from './dto/device-token.dto';
import {
  Notification,
  NotificationPushService,
} from './notification-push.service';
import { NotificationDeliveryService } from './notification-delivery.service';
import { NotificationPreferencesService } from './notification-preferences.service';
import { NotificationRecordsService } from './notification-records.service';
import { NotificationTriggersService } from './notification-triggers.service';
import { PrismaService } from '../prisma/prisma.service';

export type { Notification };

/** Thin facade delegating to focused notification sub-services. */
@Injectable()
export class NotificationService implements OnModuleInit {
  constructor(
    private readonly push: NotificationPushService,
    private readonly delivery: NotificationDeliveryService,
    private readonly preferences: NotificationPreferencesService,
    private readonly records: NotificationRecordsService,
    private readonly triggers: NotificationTriggersService,
    private readonly prisma: PrismaService,
  ) {}

  // Delegates lifecycle hook to the push sub-service which owns Firebase init.
  onModuleInit() {
    return this.push.onModuleInit();
  }

  // ---- PUSH / DEVICE TOKENS ----
  registerDeviceToken(userId: string, token: string, platform: DevicePlatform) {
    return this.push.registerDeviceToken(userId, token, platform);
  }
  unregisterDeviceToken(userId: string, token: string) {
    return this.push.unregisterDeviceToken(userId, token);
  }

  // ---- DELIVERY ----
  sendNotification(
    notification: Omit<Notification, 'id' | 'createdAt' | 'read'>,
  ) {
    return this.delivery.sendNotification(notification);
  }

  /**
   * Create a single notification for one recipient. `channelLabel` is the
   * sender-supplied type (email/whatsapp/sms/push) mapped to a real delivery
   * channel; severity is always recorded as info. Tenant is the caller's JWT
   * tenant, never the body.
   */
  async createSingle(input: {
    tenantId: string;
    userId: string;
    title: string;
    message: string;
    channelLabel?: string;
    data?: Record<string, unknown>;
  }): Promise<{ success: boolean }> {
    // Recipient must belong to the caller's tenant (code-enforced — Prisma
    // bypasses RLS). Uniform 404 on miss avoids a cross-tenant PII oracle for
    // arbitrary client UUIDs, mirroring the bulk path's filter (R45-01).
    const recipient = await this.prisma.profiles.findFirst({
      where: { id: input.userId, tenant_id: input.tenantId },
      select: { id: true },
    });
    if (!recipient) throw new NotFoundException('Recipient not found');

    // Idempotency: collapse a double-submit — short-circuit an identical
    // notification recorded for this recipient within the last 60s.
    const recent = await this.prisma.notifications.findFirst({
      where: {
        tenant_id: input.tenantId,
        recipient_id: input.userId,
        subject: input.title,
        body: input.message,
        status: { in: ['sent', 'delivered', 'read'] },
        created_at: { gte: new Date(Date.now() - 60_000) },
      },
      select: { id: true },
    });
    if (recent) return { success: true };
    const channel: 'push' | 'email' | 'sms' =
      input.channelLabel === 'email'
        ? 'email'
        : input.channelLabel === 'sms' || input.channelLabel === 'whatsapp'
          ? 'sms'
          : 'push';
    const outcome = await this.delivery.sendNotification({
      tenantId: input.tenantId,
      userId: input.userId,
      title: input.title,
      message: input.message,
      type: 'info',
      channels: [channel],
      data: { ...input.data, channelLabel: input.channelLabel },
    });
    return { success: outcome === 'sent' };
  }
  getUserNotifications(
    userId: string,
    tenantId: string,
    options?: { limit?: number; unreadOnly?: boolean; after?: string },
  ) {
    return this.records.getUserNotifications(userId, tenantId, options);
  }
  markAsRead(notificationId: string, userId: string, tenantId: string) {
    return this.records.markAsRead(notificationId, userId, tenantId);
  }
  markAllAsRead(userId: string, tenantId: string) {
    return this.records.markAllAsRead(userId, tenantId);
  }
  deleteAllRead(userId: string, tenantId: string) {
    return this.records.deleteAllRead(userId, tenantId);
  }
  markManyAsRead(ids: string[], userId: string, tenantId: string) {
    return this.records.markManyAsRead(ids, userId, tenantId);
  }
  getUnreadCount(userId: string, tenantId: string) {
    return this.records.getUnreadCount(userId, tenantId);
  }
  deleteNotification(notificationId: string, userId: string, tenantId: string) {
    return this.records.deleteNotification(notificationId, userId, tenantId);
  }
  createBulkNotifications(
    notifications: Array<{
      tenant_id: string;
      user_id: string;
      title: string;
      message: string;
      type?: 'info' | 'warning' | 'error' | 'success';
      // Forwarded to delivery so applyPreferences can honor the per-CATEGORY
      // toggle (e.g. announcement_notifications). Omitting it made the category
      // opt-out a dead column for every bulk sender (broadcast announcements).
      category?: 'grade' | 'fee' | 'announcement' | 'attendance';
      metadata?: Record<string, unknown>;
    }>,
    tenantId?: string,
  ) {
    return this.triggers.createBulkNotifications(notifications, tenantId);
  }
  fanOutGradeRelease(
    tenantId: string,
    assessmentId: string,
    assessmentName: string,
    courseName: string,
    className: string,
  ) {
    return this.triggers.fanOutGradeRelease(
      tenantId,
      assessmentId,
      assessmentName,
      courseName,
      className,
    );
  }
  notifyGradePosted(
    userId: string,
    tenantId: string,
    gradeInfo: Record<string, unknown>,
  ) {
    return this.triggers.notifyGradePosted(userId, tenantId, gradeInfo);
  }
  notifyFeeReminder(
    userId: string,
    tenantId: string,
    feeInfo: Record<string, unknown>,
  ) {
    return this.triggers.notifyFeeReminder(userId, tenantId, feeInfo);
  }
  notifyAbsence(
    userId: string,
    tenantId: string,
    attendanceInfo: Record<string, unknown>,
  ) {
    return this.triggers.notifyAbsence(userId, tenantId, attendanceInfo);
  }

  // ---- PREFERENCES ----
  getPreferences(userId: string, tenantId?: string) {
    return this.preferences.getPreferences(userId, tenantId);
  }
  updatePreferences(
    userId: string,
    data: {
      email_enabled?: boolean;
      sms_enabled?: boolean;
      push_enabled?: boolean;
      whatsapp_enabled?: boolean;
      grade_notifications?: boolean;
      attendance_notifications?: boolean;
      fee_notifications?: boolean;
      announcement_notifications?: boolean;
    },
    tenantId?: string,
  ) {
    return this.preferences.updatePreferences(userId, data, tenantId);
  }
}
