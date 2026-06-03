import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { NotificationService } from '../notifications/notification.service';
import { SubscriptionStatus } from './subscription.service';
import { SubscriptionStatusService } from './subscription-status.service';

const DUNNING = {
  REMINDER_DAYS: 3,
  WARNING_DAYS: 7,
  SUSPEND_DAYS: 14,
} as const;

@Injectable()
export class SubscriptionLifecycleService {
  private readonly logger = new Logger(SubscriptionLifecycleService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly notificationService: NotificationService,
    private readonly statusService: SubscriptionStatusService,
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

      const daysPastDue = Math.floor(
        (now.getTime() - sub.current_period_end.getTime()) /
          (1000 * 60 * 60 * 24),
      );

      if (daysPastDue >= DUNNING.SUSPEND_DAYS) {
        await this.prisma.tenant_subscription.update({
          where: { tenant_id: sub.tenant_id },
          data: { status: SubscriptionStatus.SUSPENDED, updated_at: now },
        });
        this.logger.warn(
          `SUSPENDED tenant ${sub.tenant_id} — ${daysPastDue} days past due`,
        );
      } else if (daysPastDue >= DUNNING.WARNING_DAYS) {
        this.logger.warn(
          `DUNNING WARNING: tenant ${sub.tenant_id} — ${daysPastDue} days past due`,
        );
        await this.sendDunningNotification(
          sub.tenant_id,
          daysPastDue,
          'warning',
          'Payment Overdue — Action Required',
          `Your subscription payment is ${daysPastDue} days overdue. Please update your payment method to avoid service suspension.`,
        );
      } else if (daysPastDue >= DUNNING.REMINDER_DAYS) {
        this.logger.log(
          `DUNNING REMINDER: tenant ${sub.tenant_id} — ${daysPastDue} days past due`,
        );
        await this.sendDunningNotification(
          sub.tenant_id,
          daysPastDue,
          'reminder',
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
    title: string,
    message: string,
  ): Promise<void> {
    try {
      const adminRoles = await this.prisma.user_roles.findMany({
        where: {
          tenant_id: tenantId,
          role: { in: ['admin', 'school_admin', 'owner'] },
        },
        select: { user_id: true },
        take: 100,
      });
      const admins = adminRoles.map((r) => ({ id: r.user_id }));

      for (const admin of admins) {
        await this.notificationService.sendNotification({
          tenantId,
          userId: admin.id,
          title,
          message,
          type: level === 'warning' ? 'warning' : 'info',
          channels: ['email'],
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
