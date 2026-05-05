import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { QueueService } from '../queues/queue.service';
import { Prisma } from '@prisma/client';
import {
  Notification,
  NotificationPushService,
} from './notification-push.service';

@Injectable()
export class NotificationDeliveryService {
  private readonly logger = new Logger(NotificationDeliveryService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly queueService: QueueService,
    private readonly pushService: NotificationPushService,
  ) {}

  isInQuietHours(start: string, end: string, timezone: string): boolean {
    let nowInTz: Date;
    try {
      const formatter = new Intl.DateTimeFormat('en-US', {
        timeZone: timezone,
        hour: 'numeric',
        minute: 'numeric',
        hour12: false,
      });
      const parts = formatter.formatToParts(new Date());
      const hour = parseInt(
        parts.find((p) => p.type === 'hour')?.value ?? '0',
        10,
      );
      const minute = parseInt(
        parts.find((p) => p.type === 'minute')?.value ?? '0',
        10,
      );
      nowInTz = new Date(2000, 0, 1, hour, minute);
    } catch {
      const now = new Date();
      nowInTz = new Date(2000, 0, 1, now.getUTCHours(), now.getUTCMinutes());
    }
    const [startH, startM] = start.split(':').map(Number);
    const [endH, endM] = end.split(':').map(Number);
    const currentMinutes = nowInTz.getHours() * 60 + nowInTz.getMinutes();
    const startMinutes = startH * 60 + startM;
    const endMinutes = endH * 60 + endM;
    if (startMinutes <= endMinutes)
      return currentMinutes >= startMinutes && currentMinutes < endMinutes;
    return currentMinutes >= startMinutes || currentMinutes < endMinutes;
  }

  async sendNotification(
    notification: Omit<Notification, 'id' | 'createdAt' | 'read'>,
  ): Promise<void> {
    const prefs = await this.prisma.notification_preferences.findUnique({
      where: { user_id: notification.userId },
    });
    if (prefs) {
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
      if (
        prefField &&
        (prefs as Record<string, unknown>)[prefField] === false
      ) {
        this.logger.debug(
          `Notification skipped: ${prefField} disabled for user ${notification.userId}`,
        );
        return;
      }
      notification.channels = notification.channels.filter((ch) => {
        if (ch === 'push' && !prefs.push_enabled) return false;
        if (ch === 'email' && !prefs.email_enabled) return false;
        if (ch === 'sms' && !prefs.sms_enabled) return false;
        return true;
      });
      if ((prefs as Record<string, unknown>).quiet_hours_enabled) {
        const quietStart =
          ((prefs as Record<string, unknown>).quiet_hours_start as string) ||
          '22:00';
        const quietEnd =
          ((prefs as Record<string, unknown>).quiet_hours_end as string) ||
          '07:00';
        const timezone =
          ((prefs as Record<string, unknown>).timezone as string) || 'UTC';
        if (this.isInQuietHours(quietStart, quietEnd, timezone)) {
          this.logger.debug(
            `Quiet hours active for user ${notification.userId}, suppressing push/SMS`,
          );
          notification.channels = notification.channels.filter(
            (ch) => ch !== 'push' && ch !== 'sms',
          );
        }
      }
      if (notification.channels.length === 0) {
        this.logger.debug(
          `All channels disabled for user ${notification.userId}`,
        );
        return;
      }
    }

    const primaryChannel = notification.channels.includes('push')
      ? 'in_app'
      : notification.channels[0] || 'in_app';
    const savedNotification = await this.prisma.notifications.create({
      data: {
        tenant_id: notification.tenantId,
        recipient_id: notification.userId,
        subject: notification.title,
        body: notification.message,
        type: notification.type,
        channel: primaryChannel,
        status: 'sent',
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
    const promises = notification.channels.map((channel) => {
      switch (channel) {
        case 'push':
          return this.pushService.sendPushNotification(fullNotification);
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
    if (options.unreadOnly) whereClause.status = { not: 'read' };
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

  async markAsRead(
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
      where: { id: notificationId },
      data: { status: 'read' },
    });
    this.logger.log(
      `Notification ${notificationId} marked as read by ${userId}`,
    );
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
      where: { id: notificationId },
      data: { deleted_at: new Date() },
    });
    this.logger.log(`Notification ${notificationId} soft-deleted by ${userId}`);
  }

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
    const notifs = grades.map((g) => ({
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
    await Promise.allSettled(notifs.map((n) => this.sendNotification(n)));
    return grades.length;
  }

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
}
