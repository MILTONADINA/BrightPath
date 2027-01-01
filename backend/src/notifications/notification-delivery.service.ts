import { Injectable, Logger } from '@nestjs/common';
import {
  guardianBarred,
  GUARDIAN_PAUSED_REASON,
} from '../identity/guardian-hold-recipient.helper';
import { PrismaService } from '../prisma/prisma.service';
import { QueueService } from '../queues/queue.service';
import {
  Notification,
  NotificationPushService,
} from './notification-push.service';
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
import { isInNotificationQuietHours } from './notification-quiet-hours.helper';
import { DependentProcessingGate } from '../privacy-rights/dependent-processing-gate.helper';
import { sanitizeStoredRichContent } from '../common/rich-content-allowlist.helper';
import {
  enqueueChannelJobs,
  resolveChannelContacts,
} from './notification-delivery-outbox.helper';

export type NotificationDeliveryOutcome = 'sent' | 'failed' | 'suppressed';

@Injectable()
export class NotificationDeliveryService {
  private readonly logger = new Logger(NotificationDeliveryService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly queueService: QueueService,
    private readonly pushService: NotificationPushService,
    private readonly privacyGate: DependentProcessingGate,
  ) {}

  isInQuietHours(start: string, end: string, timezone: string): boolean {
    return isInNotificationQuietHours(start, end, timezone);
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
        ? await this.prisma.notification_preferences.findFirst({
            where: {
              user_id: notification.userId,
              tenant_id: notification.tenantId,
            },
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
    // FR-008/FR-017: per-recipient stop boundary before any provider send;
    // purpose undeclared for notifications, so restricted subjects stop.
    const { userId: subjectRef, tenantId } = notification;
    const gate = await this.privacyGate.check({
      tenantId,
      channel: 'notification',
      subject: { subjectRef },
    });
    if (!gate.run) return 'suppressed';

    const primaryChannel = notification.channels.includes('push')
      ? 'in_app'
      : notification.channels[0] || 'in_app';
    const contacts = await resolveChannelContacts(this.prisma, notification);
    const barred = () =>
      guardianBarred(
        this.prisma,
        tenantId,
        null,
        null,
        subjectRef,
        [contacts.email, contacts.phone].filter(
          (value): value is string => !!value,
        ),
      );
    if (await barred()) {
      this.logger.warn(GUARDIAN_PAUSED_REASON);
      return 'suppressed';
    }
    // FR-001: the notification row (the owning domain transition) and its
    // email/SMS delivery jobs are written in ONE transaction.
    const { saved, queued } = await this.prisma.$transaction(async (tx) => {
      const row = await tx.notifications.create({
        data: {
          tenant_id: notification.tenantId,
          recipient_id: notification.userId,
          subject: notification.title,
          body: sanitizeStoredRichContent(notification.message), // feature-09 FR-025
          type: notification.type,
          channel: primaryChannel,
          // 'pending' until channels are attempted — reconciled below so a
          // delivery loss is never recorded as a successful send (R7-18).
          status: 'pending',
          metadata: {
            ...notification.data,
            original_channels: notification.channels,
            // SEC-F2: server-stamped attribution, written after the caller's
            // data so a client key can never forge or erase it.
            ...(notification.sender
              ? { origin: 'route', sender_id: notification.sender.actorId }
              : { origin: 'system' }),
          },
        },
      });
      const full: Notification = {
        ...notification,
        id: row.id,
        read: false,
        createdAt: row.created_at,
      };
      const outcomes = await enqueueChannelJobs(
        this.queueService,
        tx,
        full,
        contacts,
      );
      return { saved: full, queued: outcomes };
    });

    const channels = notification.channels;
    const results = await Promise.allSettled(
      channels.map(async (channel) => {
        const q = queued.get(channel);
        if (q) return q.ok ? Promise.resolve() : Promise.reject(q.reason);
        if (await barred()) throw new Error(GUARDIAN_PAUSED_REASON);
        const outcome = await this.pushService.sendPushNotification(saved);
        if (outcome) throw new Error(outcome);
      }),
    );
    return this.reconcile(saved.id, saved.tenantId, channels, results);
  }

  // R7-18: reconcile to the real outcome AFTER channels run — 'sent' if any
  // resolved, else 'failed' with per-channel errors (was 'sent' pre-delivery).
  private async reconcile(
    id: string,
    tenantId: string,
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
      where: { id, tenant_id: tenantId },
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
}
