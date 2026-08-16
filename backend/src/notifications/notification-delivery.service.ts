import { Injectable, Logger, Optional } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { QueueService } from '../queues/queue.service';
import { Notification, NotificationPushService } from './notification-push.service';
import {
  applyPreferences,
  PrefsRow,
  PREFS_UNSET,
} from './notification-prefs.util';
import {
  applyExplicitChannelOptOuts,
  ExplicitOptOuts,
  OPT_OUTS_UNSET,
} from './notification-fanout-policy.helper';
import { EventsService } from '../events/events.service';

export type NotificationDeliveryOutcome = 'sent' | 'failed' | 'suppressed';

@Injectable()
export class NotificationDeliveryService {
  private readonly logger = new Logger(NotificationDeliveryService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly queueService: QueueService,
    private readonly pushService: NotificationPushService,
    @Optional() private readonly events?: EventsService,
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

  /**
   * @param prefs Optional pre-loaded preferences row for this recipient. Pass
   *   it from a batched fan-out (one findMany for the whole audience) to skip
   *   the per-recipient findUnique. Omit it for the standalone single path and
   *   the row is loaded here. `null` means "user has no prefs row" (defaults).
   */
  async sendNotification(
    notification: Omit<Notification, 'id' | 'createdAt' | 'read'>,
    prefs: PrefsRow | typeof PREFS_UNSET = PREFS_UNSET,
    optOuts: ExplicitOptOuts | typeof OPT_OUTS_UNSET = OPT_OUTS_UNSET,
  ): Promise<NotificationDeliveryOutcome> {
    const resolved =
      prefs === PREFS_UNSET
        ? await this.prisma.notification_preferences.findUnique({
            where: { user_id: notification.userId },
          })
        : prefs;
    const decision = applyPreferences(notification, resolved);
    if (!decision.send) {
      if (decision.skip) this.logger.debug(decision.skip);
      return 'suppressed';
    }
    if (
      !(await applyExplicitChannelOptOuts(this.prisma, notification, optOuts))
    ) {
      this.logger.debug(
        `Notification skipped: explicit channel opt-out for user ${notification.userId}`,
      );
      return 'suppressed';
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
    const outcome = await this.reconcile(savedNotification.id, channels, results);
    if (outcome === 'sent') {
      this.events?.emitNotification(notification.tenantId, notification.userId, {
        id: savedNotification.id,
        title: notification.title,
        type: notification.type,
      });
    }
    return outcome;
  }

  // R7-18: reconcile to the real outcome AFTER channels run — 'sent' if any
  // resolved, else 'failed' with per-channel errors (was 'sent' pre-delivery).
  private async reconcile(
    id: string,
    channels: string[],
    results: PromiseSettledResult<unknown>[],
  ): Promise<'sent' | 'failed'> {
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
    return sent ? 'sent' : 'failed';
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
