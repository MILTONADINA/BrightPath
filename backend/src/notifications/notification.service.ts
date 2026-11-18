import { Injectable, OnModuleInit } from '@nestjs/common';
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
import {
  createSingleNotification,
  type SingleSendInput,
} from './notification-single-send.helper';
import type { GradeReleaseCaller } from './notification-grade-release-guard';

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
   * Create a single route-originated notification. Tenant is the caller's JWT
   * tenant and `senderId` the JWT subject, never the body (SEC-F2).
   */
  createSingle(input: SingleSendInput): Promise<{ success: boolean }> {
    return createSingleNotification(this.prisma, this.delivery, input);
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
    senderId?: string,
  ) {
    return this.triggers.createBulkNotifications(
      notifications,
      tenantId,
      senderId,
    );
  }
  fanOutGradeRelease(
    tenantId: string,
    assessmentId: string,
    caller: GradeReleaseCaller,
  ) {
    return this.triggers.fanOutGradeRelease(tenantId, assessmentId, caller);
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
