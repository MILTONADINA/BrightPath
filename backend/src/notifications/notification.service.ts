import { Injectable, Logger } from '@nestjs/common';
import { QueueService } from '../queues/queue.service';
import { RedisService } from '../redis/redis.service';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';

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
export class NotificationService {
  private readonly logger = new Logger(NotificationService.name);

  constructor(
    private readonly queueService: QueueService,
    private readonly redisService: RedisService,
    private readonly prisma: PrismaService,
  ) {}

  /**
   * Send notification across multiple channels
   */
  async sendNotification(
    notification: Omit<Notification, 'id' | 'createdAt' | 'read'>,
  ): Promise<void> {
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
   * Send push notification (Web Push API)
   */
  private async sendPushNotification(
    notification: Notification,
  ): Promise<void> {
    // Publish to Redis pub/sub for real-time delivery
    await this.redisService.publish(`notifications:${notification.userId}`, {
      type: 'notification',
      data: notification,
    });
    this.logger.log(`Push notification sent to user ${notification.userId}`);
  }

  /**
   * Send email notification
   */
  private async sendEmailNotification(
    notification: Notification,
  ): Promise<void> {
    const user = await this.prisma.public_users.findUnique({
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
    const user = await this.prisma.public_users.findUnique({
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
    options: { limit?: number; unreadOnly?: boolean } = {},
  ): Promise<Notification[]> {
    const whereClause: Prisma.notificationsWhereInput = {
      recipient_id: userId,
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
  async markAsRead(notificationId: string, userId: string): Promise<void> {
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
  async markAllAsRead(userId: string): Promise<void> {
    await this.prisma.notifications.updateMany({
      where: { recipient_id: userId, status: { not: 'read' } },
      data: { status: 'read' },
    });
    this.logger.log(`All notifications marked as read for user ${userId}`);
  }

  /**
   * Delete notification
   */
  async deleteNotification(
    notificationId: string,
    userId: string,
  ): Promise<void> {
    await this.prisma.notifications.delete({
      where: { id: notificationId },
    });
    this.logger.log(`Notification ${notificationId} deleted by ${userId}`);
  }

  // ========== Convenience Methods for Common Notifications ==========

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
  async getPreferences(userId: string) {
    let prefs = await this.prisma.notification_preferences.findUnique({
      where: { user_id: userId },
    });

    // Create default preferences if not exists
    if (!prefs) {
      prefs = await this.prisma.notification_preferences.create({
        data: {
          user_id: userId,
          email_enabled: true,
          sms_enabled: false,
          push_enabled: true,
          whatsapp_enabled: false,
          grade_notifications: true,
          attendance_notifications: true,
          fee_notifications: true,
          announcement_notifications: true,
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
    },
  ) {
    // Ensure preferences exist first
    await this.getPreferences(userId);

    return this.prisma.notification_preferences.update({
      where: { user_id: userId },
      data: {
        ...data,
        updated_at: new Date(),
      },
    });
  }
}
