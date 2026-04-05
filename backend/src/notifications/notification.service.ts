import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { QueueService } from '../queues/queue.service';
import { RedisService } from '../redis/redis.service';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';
import * as admin from 'firebase-admin';

export interface Notification {
  id: string;
  tenantId: string;
  userId: string;
  title: string;
  message: string;
  type: 'info' | 'warning' | 'error' | 'success';
  channels: ('push' | 'email' | 'sms')[];
  data?: Record<string, unknown>;
  read: boolean;
  createdAt: Date;
}

/**
 * Notification Service
 * Handles multi-channel notifications (Push, Email, SMS)
 */
@Injectable()
export class NotificationService implements OnModuleInit {
  private readonly logger = new Logger(NotificationService.name);
  private fcmEnabled = false;

  constructor(
    private readonly queueService: QueueService,
    private readonly redisService: RedisService,
    private readonly prisma: PrismaService,
    private readonly configService: ConfigService,
  ) {}

  onModuleInit() {
    this.initializeFirebase();
  }

  private initializeFirebase() {
    const projectId = this.configService.get<string>('FIREBASE_PROJECT_ID');
    const clientEmail = this.configService.get<string>('FIREBASE_CLIENT_EMAIL');
    const privateKey = this.configService.get<string>('FIREBASE_PRIVATE_KEY');

    if (projectId && clientEmail && privateKey) {
      try {
        if (!admin.apps.length) {
          admin.initializeApp({
            credential: admin.credential.cert({
              projectId,
              clientEmail,
              privateKey: privateKey.replace(/\\n/g, '\n'),
            }),
          });
        }
        this.fcmEnabled = true;
        this.logger.log('Firebase Admin SDK initialized — FCM push enabled');
      } catch (error) {
        this.logger.warn(
          `Firebase initialization failed: ${error instanceof Error ? error.message : String(error)}`,
        );
      }
    } else {
      this.logger.log(
        'Firebase credentials not configured — FCM push disabled, using Redis pub/sub only',
      );
    }
  }

  /**
   * Send notification across multiple channels
   */
  async sendNotification(
    notification: Omit<Notification, 'id' | 'createdAt' | 'read'>,
  ): Promise<void> {
    // Check user preferences before sending
    const prefs = await this.prisma.notification_preferences.findUnique({
      where: { user_id: notification.userId },
    });

    if (prefs) {
      // Map notification type to preference field
      const typeMap: Record<string, string> = {
        attendance: 'attendance_notifications',
        absence: 'attendance_notifications',
        warning: 'attendance_notifications',
        grade: 'grade_notifications',
        fee: 'fee_notifications',
        payment: 'fee_notifications',
        announcement: 'announcement_notifications',
      };
      const prefField = typeMap[notification.type ?? ''];
      if (prefField && (prefs as Record<string, unknown>)[prefField] === false) {
        this.logger.debug(
          `Notification skipped: ${prefField} disabled for user ${notification.userId}`,
        );
        return;
      }

      // Filter channels based on preferences
      notification.channels = notification.channels.filter((ch) => {
        if (ch === 'push' && !prefs.push_enabled) return false;
        if (ch === 'email' && !prefs.email_enabled) return false;
        if (ch === 'sms' && !prefs.sms_enabled) return false;
        return true;
      });

      // Enforce quiet hours: suppress push/SMS but allow email and in-app
      if ((prefs as Record<string, unknown>).quiet_hours_enabled) {
        const quietStart = ((prefs as Record<string, unknown>).quiet_hours_start as string) || '22:00';
        const quietEnd = ((prefs as Record<string, unknown>).quiet_hours_end as string) || '07:00';
        const timezone = ((prefs as Record<string, unknown>).timezone as string) || 'UTC';

        if (this.isInQuietHours(quietStart, quietEnd, timezone)) {
          this.logger.debug(
            `Quiet hours active for user ${notification.userId} (${quietStart}-${quietEnd} ${timezone}), suppressing push/SMS`,
          );
          notification.channels = notification.channels.filter(
            (ch) => ch !== 'push' && ch !== 'sms',
          );
        }
      }

      if (notification.channels.length === 0) {
        this.logger.debug(`All channels disabled for user ${notification.userId}`);
        return;
      }
    }

    // Determine primary channel for DB storage (usually in_app/push)
    const primaryChannel = notification.channels.includes('push')
      ? 'in_app'
      : notification.channels[0] || 'in_app';

    // Store in database for persistence
    const savedNotification = await this.prisma.notifications.create({
      data: {
        tenant_id: notification.tenantId,
        recipient_id: notification.userId,
        subject: notification.title,
        body: notification.message,
        type: notification.type,
        channel: primaryChannel,
        status: 'sent', // Assuming immediate dispatch
        metadata: {
          ...notification.data,
          original_channels: notification.channels,
        } as Prisma.InputJsonValue,
      },
    });

    const fullNotification: Notification = {
      ...notification,
      id: savedNotification.id,
      read: false,
      createdAt: savedNotification.created_at,
    };

    // Send via requested channels
    const promises = notification.channels.map((channel) => {
      switch (channel) {
        case 'push':
          return this.sendPushNotification(fullNotification);
        case 'email':
          return this.sendEmailNotification(fullNotification);
        case 'sms':
          return this.sendSMSNotification(fullNotification);
      }
    });

    await Promise.allSettled(promises);
    this.logger.log(
      `Notification sent: ${fullNotification.id} via ${notification.channels.join(', ')}`,
    );
  }

  /**
   * Check if the current time falls within quiet hours.
   * Handles overnight ranges (e.g. 22:00-07:00) correctly.
   */
  private isInQuietHours(start: string, end: string, timezone: string): boolean {
    let nowInTz: Date;
    try {
      // Get current time in the user's timezone
      const formatter = new Intl.DateTimeFormat('en-US', {
        timeZone: timezone,
        hour: 'numeric',
        minute: 'numeric',
        hour12: false,
      });
      const parts = formatter.formatToParts(new Date());
      const hour = parseInt(parts.find((p) => p.type === 'hour')?.value ?? '0', 10);
      const minute = parseInt(parts.find((p) => p.type === 'minute')?.value ?? '0', 10);
      nowInTz = new Date(2000, 0, 1, hour, minute);
    } catch {
      // Fallback to UTC if timezone is invalid
      const now = new Date();
      nowInTz = new Date(2000, 0, 1, now.getUTCHours(), now.getUTCMinutes());
    }

    const [startH, startM] = start.split(':').map(Number);
    const [endH, endM] = end.split(':').map(Number);

    const currentMinutes = nowInTz.getHours() * 60 + nowInTz.getMinutes();
    const startMinutes = startH * 60 + startM;
    const endMinutes = endH * 60 + endM;

    if (startMinutes <= endMinutes) {
      // Same-day range (e.g. 09:00-17:00)
      return currentMinutes >= startMinutes && currentMinutes < endMinutes;
    }
    // Overnight range (e.g. 22:00-07:00)
    return currentMinutes >= startMinutes || currentMinutes < endMinutes;
  }

  /**
   * Send push notification via FCM (mobile) and Redis pub/sub (connected web clients)
   */
  private async sendPushNotification(
    notification: Notification,
  ): Promise<void> {
    // Always publish to Redis pub/sub for real-time web delivery
    await this.redisService.publish(`notifications:${notification.userId}`, {
      type: 'notification',
      data: notification,
    });

    // Send via FCM if enabled
    if (this.fcmEnabled) {
      await this.sendFcmNotification(notification);
    }

    this.logger.log(`Push notification sent to user ${notification.userId}`);
  }

  /**
   * Send notification via Firebase Cloud Messaging to all registered device tokens
   */
  private async sendFcmNotification(
    notification: Notification,
  ): Promise<void> {
    const tokens = await this.getDeviceTokens(notification.userId);

    if (tokens.length === 0) {
      this.logger.debug(`No FCM device tokens for user ${notification.userId}`);
      return;
    }

    const message: admin.messaging.MulticastMessage = {
      tokens,
      notification: {
        title: notification.title,
        body: notification.message,
      },
      data: {
        notificationId: notification.id,
        type: notification.type,
        tenantId: notification.tenantId,
        ...(notification.data
          ? Object.fromEntries(
              Object.entries(notification.data).map(([k, v]) => [k, String(v)]),
            )
          : {}),
      },
      android: {
        priority: 'high',
        notification: { channelId: 'brightpath_notifications' },
      },
      apns: {
        payload: { aps: { sound: 'default', badge: 1 } },
      },
    };

    try {
      const response = await admin.messaging().sendEachForMulticast(message);
      this.logger.log(
        `FCM: ${response.successCount} sent, ${response.failureCount} failed for user ${notification.userId}`,
      );

      // Remove invalid tokens
      if (response.failureCount > 0) {
        const invalidTokens: string[] = [];
        response.responses.forEach((resp, idx) => {
          if (
            resp.error &&
            (resp.error.code === 'messaging/invalid-registration-token' ||
              resp.error.code === 'messaging/registration-token-not-registered')
          ) {
            invalidTokens.push(tokens[idx]);
          }
        });
        if (invalidTokens.length > 0) {
          await this.removeDeviceTokens(notification.userId, invalidTokens);
        }
      }
    } catch (error) {
      this.logger.error(
        `FCM send failed for user ${notification.userId}: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }

  /**
   * Register a device token for push notifications
   */
  async registerDeviceToken(
    userId: string,
    token: string,
    platform: 'android' | 'ios' | 'web',
  ): Promise<void> {
    const settingCategory = `device_tokens_${userId}`;

    const existing = await this.prisma.tenant_settings.findFirst({
      where: { setting_category: settingCategory },
    });

    const existingTokens = existing
      ? ((existing.settings as Record<string, unknown>)?.tokens as Array<{
          token: string;
          platform: string;
          registered_at: string;
        }>) ?? []
      : [];

    // Avoid duplicates
    const filtered = existingTokens.filter((t) => t.token !== token);
    filtered.push({
      token,
      platform,
      registered_at: new Date().toISOString(),
    });

    // Cap at 10 tokens per user (oldest removed first)
    const cappedTokens = filtered.slice(-10);

    if (existing) {
      await this.prisma.tenant_settings.update({
        where: { id: existing.id },
        data: {
          settings: { tokens: cappedTokens },
          updated_at: new Date(),
        },
      });
    } else {
      // Use a placeholder tenant_id for cross-tenant token storage
      const profile = await this.prisma.profiles.findUnique({
        where: { id: userId },
        select: { tenant_id: true },
      });
      await this.prisma.tenant_settings.create({
        data: {
          tenant_id: profile?.tenant_id ?? '00000000-0000-0000-0000-000000000000',
          setting_category: settingCategory,
          settings: { tokens: cappedTokens },
        },
      });
    }

    this.logger.log(`Device token registered for user ${userId} (${platform})`);
  }

  /**
   * Unregister a device token
   */
  async unregisterDeviceToken(userId: string, token: string): Promise<void> {
    await this.removeDeviceTokens(userId, [token]);
    this.logger.log(`Device token unregistered for user ${userId}`);
  }

  /**
   * Get all device tokens for a user
   */
  private async getDeviceTokens(userId: string): Promise<string[]> {
    const record = await this.prisma.tenant_settings.findFirst({
      where: { setting_category: `device_tokens_${userId}` },
    });

    if (!record) return [];

    const tokens =
      ((record.settings as Record<string, unknown>)?.tokens as Array<{
        token: string;
      }>) ?? [];
    return tokens.map((t) => t.token);
  }

  /**
   * Remove specific device tokens for a user
   */
  private async removeDeviceTokens(
    userId: string,
    tokensToRemove: string[],
  ): Promise<void> {
    const record = await this.prisma.tenant_settings.findFirst({
      where: { setting_category: `device_tokens_${userId}` },
    });

    if (!record) return;

    const removeSet = new Set(tokensToRemove);
    const existingTokens =
      ((record.settings as Record<string, unknown>)?.tokens as Array<{
        token: string;
        platform: string;
        registered_at: string;
      }>) ?? [];

    const filtered = existingTokens.filter((t) => !removeSet.has(t.token));

    await this.prisma.tenant_settings.update({
      where: { id: record.id },
      data: {
        settings: { tokens: filtered },
        updated_at: new Date(),
      },
    });
  }

  /**
   * Send email notification
   */
  private async sendEmailNotification(
    notification: Notification,
  ): Promise<void> {
    const user = await this.prisma.profiles.findUnique({
      where: { id: notification.userId },
      select: { email: true },
    });

    if (!user?.email) {
      this.logger.warn(
        `Cannot send email to user ${notification.userId}: No email found`,
      );
      return;
    }

    await this.queueService.sendEmail({
      to: user.email,
      subject: notification.title,
      template: 'notification',
      context: {
        title: notification.title,
        message: notification.message,
        type: notification.type,
      },
      tenantId: notification.tenantId,
    });
  }

  /**
   * Send SMS notification
   */
  private async sendSMSNotification(notification: Notification): Promise<void> {
    const user = await this.prisma.profiles.findUnique({
      where: { id: notification.userId },
      select: { phone: true },
    });

    if (!user?.phone) {
      this.logger.warn(
        `Cannot send SMS to user ${notification.userId}: No phone found`,
      );
      return;
    }

    await this.queueService.sendSMS({
      to: user.phone,
      message: `${notification.title}: ${notification.message}`,
      tenantId: notification.tenantId,
    });
  }

  /**
   * Get notifications for a user
   */
  async getUserNotifications(
    userId: string,
    tenantId: string,
    options: { limit?: number; unreadOnly?: boolean } = {},
  ): Promise<Notification[]> {
    const whereClause: Prisma.notificationsWhereInput = {
      recipient_id: userId,
      tenant_id: tenantId,
      deleted_at: null,
    };

    if (options.unreadOnly) {
      whereClause.status = { not: 'read' };
    }

    const notifications = await this.prisma.notifications.findMany({
      where: whereClause,
      orderBy: { created_at: 'desc' },
      take: options.limit || 50,
    });

    return notifications.map((n) => ({
      id: n.id,
      tenantId: n.tenant_id || '',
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
  }

  /**
   * Mark notification as read
   */
  async markAsRead(notificationId: string, userId: string, tenantId: string): Promise<void> {
    // Verify notification belongs to this user and tenant
    const existing = await this.prisma.notifications.findFirst({
      where: { id: notificationId, recipient_id: userId, tenant_id: tenantId, deleted_at: null },
    });
    if (!existing) {
      this.logger.warn(
        `Notification ${notificationId} not found for user ${userId} in tenant ${tenantId}`,
      );
      return;
    }
    await this.prisma.notifications.update({
      where: { id: notificationId },
      data: { status: 'read' },
    });
    this.logger.log(
      `Notification ${notificationId} marked as read by ${userId}`,
    );
  }

  /**
   * Mark all notifications as read for a user
   */
  async markAllAsRead(userId: string, tenantId: string): Promise<void> {
    await this.prisma.notifications.updateMany({
      where: { recipient_id: userId, tenant_id: tenantId, status: { not: 'read' }, deleted_at: null },
      data: { status: 'read' },
    });
    this.logger.log(`All notifications marked as read for user ${userId}`);
  }

  /**
   * Get count of unread notifications for a user.
   * Uses count() for efficiency instead of fetching full records.
   */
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

  /**
   * Delete notification
   */
  async deleteNotification(
    notificationId: string,
    userId: string,
    tenantId: string,
  ): Promise<void> {
    // Verify notification belongs to this user and tenant (and not already soft-deleted)
    const existing = await this.prisma.notifications.findFirst({
      where: { id: notificationId, recipient_id: userId, tenant_id: tenantId, deleted_at: null },
    });
    if (!existing) {
      this.logger.warn(
        `Notification ${notificationId} not found for user ${userId} in tenant ${tenantId}`,
      );
      return;
    }
    // Soft delete: set deleted_at timestamp instead of hard deleting
    await this.prisma.notifications.update({
      where: { id: notificationId },
      data: { deleted_at: new Date() },
    });
    this.logger.log(`Notification ${notificationId} soft-deleted by ${userId}`);
  }

  // ========== Convenience Methods for Common Notifications ==========

  /**
   * Send bulk notifications
   */
  async createBulkNotifications(
    notifications: Array<{
      tenant_id: string;
      user_id: string;
      title: string;
      message: string;
      type?: 'info' | 'warning' | 'error' | 'success';
      metadata?: Record<string, unknown>;
    }>,
  ): Promise<void> {
    const promises = notifications.map((n) =>
      this.sendNotification({
        tenantId: n.tenant_id,
        userId: n.user_id,
        title: n.title,
        message: n.message,
        type: n.type || 'info',
        channels: ['push'],
        data: n.metadata,
      }),
    );
    await Promise.allSettled(promises);
  }

  /**
   * Fan-out grade release notifications to all students in an assessment
   */
  async fanOutGradeRelease(
    tenantId: string,
    assessmentId: string,
    assessmentName: string,
    courseName: string,
    className: string,
  ): Promise<number> {
    const grades = await this.prisma.grades.findMany({
      where: { assessment_id: assessmentId, tenant_id: tenantId },
      select: { student_id: true },
      take: 1000,
    });

    if (!grades.length) return 0;

    const notifications = grades.map((g) => ({
      tenantId,
      userId: g.student_id,
      title: 'Grades Released',
      message: `Grades for ${assessmentName} (${courseName || ''} - ${className || ''}) have been released. View your results now.`,
      type: 'info' as const,
      channels: ['push' as const],
      data: {
        assessment_id: assessmentId,
        assessment_name: assessmentName,
        course_name: courseName,
        class_name: className,
        type: 'grade_release',
      },
    }));

    const promises = notifications.map((n) => this.sendNotification(n));
    await Promise.allSettled(promises);
    return grades.length;
  }

  /**
   * Send grade posted notification
   */
  async notifyGradePosted(
    userId: string,
    tenantId: string,
    gradeInfo: Record<string, unknown>,
  ): Promise<void> {
    await this.sendNotification({
      userId,
      tenantId,
      title: 'New Grade Posted',
      message: `Your grade for ${(gradeInfo.subject as string) || ''} has been posted: ${(gradeInfo.score as string) || ''}`,
      type: 'info',
      channels: ['push', 'email'],
      data: gradeInfo,
    });
  }

  /**
   * Send fee payment reminder
   */
  async notifyFeeReminder(
    userId: string,
    tenantId: string,
    feeInfo: Record<string, unknown>,
  ): Promise<void> {
    await this.sendNotification({
      userId,
      tenantId,
      title: 'Fee Payment Reminder',
      message: `Your fee payment of ${(feeInfo.amount as string) || ''} is due on ${(feeInfo.dueDate as string) || ''}`,
      type: 'warning',
      channels: ['push', 'email', 'sms'],
      data: feeInfo,
    });
  }

  /**
   * Send attendance alert
   */
  async notifyAbsence(
    userId: string,
    tenantId: string,
    attendanceInfo: Record<string, unknown>,
  ): Promise<void> {
    await this.sendNotification({
      userId,
      tenantId,
      title: 'Absence Notification',
      message: `Your child was marked absent on ${(attendanceInfo.date as string) || ''}`,
      type: 'warning',
      channels: ['push', 'sms'],
      data: attendanceInfo,
    });
  }

  // ==================== Notification Preferences ====================

  /**
   * Get user's notification preferences
   */
  async getPreferences(userId: string, tenantId?: string) {
    // Query with tenant_id scoping when provided
    const whereClause: Prisma.notification_preferencesWhereInput = {
      user_id: userId,
      ...(tenantId ? { tenant_id: tenantId } : {}),
    };

    let prefs = await this.prisma.notification_preferences.findFirst({
      where: whereClause,
    });

    // Create default preferences if not exists
    if (!prefs) {
      prefs = await this.prisma.notification_preferences.create({
        data: {
          user_id: userId,
          tenant_id: tenantId ?? null,
          email_enabled: true,
          sms_enabled: false,
          push_enabled: true,
          whatsapp_enabled: false,
          grade_notifications: true,
          attendance_notifications: true,
          fee_notifications: true,
          announcement_notifications: true,
          quiet_hours_enabled: false,
          quiet_hours_start: '22:00',
          quiet_hours_end: '07:00',
        },
      });
    }

    return prefs;
  }

  /**
   * Update user's notification preferences
   */
  async updatePreferences(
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
      quiet_hours_enabled?: boolean;
      quiet_hours_start?: string;
      quiet_hours_end?: string;
      timezone?: string;
    },
    tenantId?: string,
  ) {
    // Ensure preferences exist first (tenant-scoped)
    const prefs = await this.getPreferences(userId, tenantId);

    return this.prisma.notification_preferences.update({
      where: { id: prefs.id },
      data: {
        ...data,
        updated_at: new Date(),
      },
    });
  }
}
