import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { NotificationService } from '../notifications/notification.service';
import { SubscriptionStatus } from './subscription.service';
import { SubscriptionStatusService } from './subscription-status.service';
import { OrganizationDunningService } from '../organization/organization-dunning.service';

@Injectable()
export class SubscriptionLifecycleService {
  private readonly logger = new Logger(SubscriptionLifecycleService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly notificationService: NotificationService,
    private readonly statusService: SubscriptionStatusService,
    private readonly dunningSettings: OrganizationDunningService,
  ) {}

  // Triggered by Vercel Cron via GET /api/v1/internal/cron/subscription-lifecycle
  // (hourly). Was an in-process @Cron before the serverless migration.
  async handleExpiration(): Promise<void> {
    this.logger.log('Running subscription expiration check…');
    const now = new Date();

    try {
      const expiredActive = await this.prisma.tenant_subscription.updateMany({
        where: {
          status: SubscriptionStatus.ACTIVE,
          current_period_end: { lt: now },
        },
        data: { status: SubscriptionStatus.PAST_DUE, updated_at: now },
      });
      if (expiredActive.count > 0) {
        this.logger.warn(
          `Marked ${expiredActive.count} active subscription(s) as past_due`,
        );
      }

      const expiredTrials = await this.prisma.tenant_subscription.updateMany({
        where: {
          status: {
            in: [SubscriptionStatus.TRIAL, SubscriptionStatus.TRIALING],
          },
          trial_ends_at: { lt: now },
        },
        data: { status: SubscriptionStatus.EXPIRED, updated_at: now },
      });
      if (expiredTrials.count > 0) {
        this.logger.warn(
          `Marked ${expiredTrials.count} trial subscription(s) as expired`,
        );
      }

      const expiredCancelled = await this.prisma.tenant_subscription.updateMany(
        {
          where: {
            status: SubscriptionStatus.CANCELLED,
            cancel_at_period_end: true,
            current_period_end: { lt: now },
          },
          data: { status: SubscriptionStatus.EXPIRED, updated_at: now },
        },
      );
      if (expiredCancelled.count > 0) {
        this.logger.log(
          `Expired ${expiredCancelled.count} cancelled subscription(s) past period end`,
        );
      }

      await this.processDunning(now);
      await this.statusService.invalidateSubscriptionCaches();
    } catch (error) {
      this.logger.error(
        'Subscription expiration check failed',
        error instanceof Error ? error.stack : String(error),
      );
    }
  }

  private async processDunning(now: Date): Promise<void> {
    const pastDueSubscriptions = await this.prisma.tenant_subscription.findMany(
      {
        where: { status: SubscriptionStatus.PAST_DUE },
        select: { tenant_id: true, current_period_end: true },
        take: 500,
      },
    );

    for (const sub of pastDueSubscriptions) {
      if (!sub.current_period_end) continue;

      // Per-tenant dunning config (schedule + channels). Falls back to platform
      // defaults when the tenant never configured it; never throws.
      const cfg = await this.dunningSettings.getSettingsForCron(sub.tenant_id);
      if (!cfg.enabled) {
        continue;
      }

      const daysPastDue = Math.floor(
        (now.getTime() - sub.current_period_end.getTime()) /
          (1000 * 60 * 60 * 24),
      );

      if (daysPastDue >= cfg.autoSuspendDays) {
        await this.prisma.tenant_subscription.update({
          where: { tenant_id: sub.tenant_id },
          data: { status: SubscriptionStatus.SUSPENDED, updated_at: now },
        });
        this.logger.warn(
          `SUSPENDED tenant ${sub.tenant_id} — ${daysPastDue} days past due`,
        );
      } else if (daysPastDue >= cfg.finalNoticeDays) {
        this.logger.warn(
          `DUNNING WARNING: tenant ${sub.tenant_id} — ${daysPastDue} days past due`,
        );
        await this.sendDunningNotification(
          sub.tenant_id,
          daysPastDue,
          'warning',
          cfg,
          'Payment Overdue — Action Required',
          `Your subscription payment is ${daysPastDue} days overdue. Please update your payment method to avoid service suspension.`,
        );
      } else if (daysPastDue >= cfg.firstReminderDays) {
        this.logger.log(
          `DUNNING REMINDER: tenant ${sub.tenant_id} — ${daysPastDue} days past due`,
        );
        await this.sendDunningNotification(
          sub.tenant_id,
          daysPastDue,
          'reminder',
          cfg,
          'Payment Reminder',
          `Your subscription payment is ${daysPastDue} days overdue. Please make a payment to keep your account active.`,
        );
      }
    }
  }

  private async sendDunningNotification(
    tenantId: string,
    daysPastDue: number,
    level: 'reminder' | 'warning',
    cfg: {
      emailEnabled: boolean;
      smsEnabled: boolean;
      inAppEnabled: boolean;
    },
    title: string,
    message: string,
  ): Promise<void> {
    try {
      const channels = this.dunningSettings.resolveCronChannels(cfg);
      if (channels.length === 0) {
        return;
      }

      const adminRoles = await this.prisma.user_roles.findMany({
        where: {
          tenant_id: tenantId,
          role: { in: ['admin', 'school_admin', 'owner'] },
        },
        select: { user_id: true },
        take: 100,
      });
      const admins = adminRoles.map((r) => ({ id: r.user_id }));

      // Per-recipient/per-level/per-DAY idempotency — the cron runs hourly and
      // without this re-sent the same dunning notice every hour.
      const startOfToday = new Date();
      startOfToday.setHours(0, 0, 0, 0);

      for (const admin of admins) {
        const alreadySent = await this.prisma.notifications.findFirst({
          where: {
            tenant_id: tenantId,
            recipient_id: admin.id,
            created_at: { gte: startOfToday },
            metadata: { path: ['dunningLevel'], equals: level },
          },
          select: { id: true },
        });
        if (alreadySent) continue;
        await this.notificationService.sendNotification({
          tenantId,
          userId: admin.id,
          title,
          message,
          type: level === 'warning' ? 'warning' : 'info',
          channels,
          data: { daysPastDue, dunningLevel: level },
        });
      }
    } catch (error) {
      this.logger.error(
        `Failed to send dunning ${level} for tenant ${tenantId}: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }
}
