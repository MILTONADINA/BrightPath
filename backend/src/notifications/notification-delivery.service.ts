import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { QueueService } from '../queues/queue.service';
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
      const p = prefs as Record<string, unknown>;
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
      if (prefField && p[prefField] === false) {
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
      if (p.quiet_hours_enabled) {
        const quietStart = (p.quiet_hours_start as string) || '22:00';
        const quietEnd = (p.quiet_hours_end as string) || '07:00';
        const timezone = (p.timezone as string) || 'UTC';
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
        // 'pending' until channels are attempted — reconciled below so a
        // delivery loss is never recorded as a successful send (R7-18).
        status: 'pending',
        metadata: {
          ...notification.data,
          original_channels: notification.channels,
        },
      },
    });

    const fullNotification: Notification = {
      ...notification,
      id: savedNotification.id,
      read: false,
      createdAt: savedNotification.created_at,
    };
    const channels = notification.channels;
    const results = await Promise.allSettled(
      channels.map((channel) => {
        if (channel === 'email')
          return this.sendEmailNotification(fullNotification);
        if (channel === 'sms')
          return this.sendSMSNotification(fullNotification);
        return this.pushService.sendPushNotification(fullNotification);
      }),
    );
    await this.reconcile(savedNotification.id, channels, results);
  }

  // R7-18: reconcile to the real outcome AFTER channels run — 'sent' if any
  // resolved, else 'failed' with per-channel errors (was 'sent' pre-delivery).
  private async reconcile(
    id: string,
    channels: string[],
    results: PromiseSettledResult<unknown>[],
  ): Promise<void> {
    const failures = results.flatMap((r, i) =>
      r.status === 'rejected'
        ? [
            `${channels[i]}: ${r.reason instanceof Error ? r.reason.message : String(r.reason)}`,
          ]
        : [],
    );
    const sent = failures.length < results.length;
    const detail = `${id} via ${channels.join(', ')}${failures.length ? ` — ${failures.join('; ')}` : ''}`;
    await this.prisma.notifications.update({
      where: { id },
      data: {
        status: sent ? 'sent' : 'failed',
        sent_at: sent ? new Date() : null,
        error: failures.length ? failures.join('; ') : null,
      },
    });
    if (!sent) this.logger.error(`Notification delivery FAILED: ${detail}`);
    else if (failures.length) this.logger.warn(`Partial delivery: ${detail}`);
    else this.logger.log(`Notification sent: ${detail}`);
  }

  private async sendEmailNotification(n: Notification): Promise<void> {
    // Defense-in-depth: lookup scoped to the notification's tenant (R45-01).
    const user = await this.prisma.profiles.findFirst({
      where: { id: n.userId, tenant_id: n.tenantId },
      select: { email: true },
    });
    if (!user?.email) throw new Error(`No email on file for user ${n.userId}`);
    await this.queueService.sendEmail({
      to: user.email,
      subject: n.title,
      template: 'notification',
      context: { title: n.title, message: n.message, type: n.type },
      tenantId: n.tenantId,
    });
  }

  private async sendSMSNotification(n: Notification): Promise<void> {
    const user = await this.prisma.profiles.findFirst({
      where: { id: n.userId, tenant_id: n.tenantId },
      select: { phone: true },
    });
    if (!user?.phone) throw new Error(`No phone on file for user ${n.userId}`);
    await this.queueService.sendSMS({
      to: user.phone,
      message: `${n.title}: ${n.message}`,
      tenantId: n.tenantId,
    });
  }
}
