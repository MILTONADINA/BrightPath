import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { PrismaService } from '../prisma/prisma.service';
import { RedisService } from '../redis/redis.service';
import { NotificationService } from '../notifications/notification.service';

/**
 * Subscription status constants.
 */
export const SubscriptionStatus = {
  ACTIVE: 'active',
  TRIAL: 'trial',
  TRIALING: 'trialing',
  PAST_DUE: 'past_due',
  SUSPENDED: 'suspended',
  CANCELLED: 'cancelled',
  EXPIRED: 'expired',
} as const;

export type SubscriptionStatusType =
  (typeof SubscriptionStatus)[keyof typeof SubscriptionStatus];

/**
 * Dunning thresholds (days past due).
 */
const DUNNING = {
  REMINDER_DAYS: 3,
  WARNING_DAYS: 7,
  SUSPEND_DAYS: 14,
} as const;

export interface SubscriptionStatusResult {
  tenantId: string;
  status: string;
  planId: string | null;
  currentPeriodEnd: Date | null;
  trialEndsAt: Date | null;
  cancelAtPeriodEnd: boolean;
  daysPastDue: number;
}

@Injectable()
export class SubscriptionService {
  private readonly logger = new Logger(SubscriptionService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
    private readonly notificationService: NotificationService,
  ) {}

  /**
   * Get the current subscription status for a tenant.
   */
  async checkSubscriptionStatus(
    tenantId: string,
  ): Promise<SubscriptionStatusResult> {
    const subscription = await this.prisma.tenant_subscription.findUnique({
      where: { tenant_id: tenantId },
    });

    if (!subscription) {
      return {
        tenantId,
        status: 'none',
        planId: null,
        currentPeriodEnd: null,
        trialEndsAt: null,
        cancelAtPeriodEnd: false,
        daysPastDue: 0,
      };
    }

    const now = new Date();
    let daysPastDue = 0;

    if (
      subscription.current_period_end &&
      now > subscription.current_period_end
    ) {
      daysPastDue = Math.floor(
        (now.getTime() - subscription.current_period_end.getTime()) /
          (1000 * 60 * 60 * 24),
      );
    }

    return {
      tenantId,
      status: subscription.status,
      planId: subscription.plan_id,
      currentPeriodEnd: subscription.current_period_end,
      trialEndsAt: subscription.trial_ends_at,
      cancelAtPeriodEnd: subscription.cancel_at_period_end ?? false,
      daysPastDue,
    };
  }

  /**
   * Cron: runs every hour to check for expired subscriptions and handle dunning.
   *
   * Lifecycle:
   * 1. Active subscriptions past their period end → mark `past_due`
   * 2. Trial subscriptions past trial_ends_at → mark `expired`
   * 3. Past-due for 3 days → log reminder (hook for email/SMS)
   * 4. Past-due for 7 days → log warning
   * 5. Past-due for 14 days → suspend
   */
  @Cron(CronExpression.EVERY_HOUR)
  async handleExpiration(): Promise<void> {
    this.logger.log('Running subscription expiration check…');
    const now = new Date();

    try {
      // 1. Active subscriptions whose period has ended → past_due
      const expiredActive = await this.prisma.tenant_subscription.updateMany({
        where: {
          status: SubscriptionStatus.ACTIVE,
          current_period_end: { lt: now },
        },
        data: {
          status: SubscriptionStatus.PAST_DUE,
          updated_at: now,
        },
      });
      if (expiredActive.count > 0) {
        this.logger.warn(
          `Marked ${expiredActive.count} active subscription(s) as past_due`,
        );
      }

      // 2. Trial subscriptions past trial end → expired
      const expiredTrials = await this.prisma.tenant_subscription.updateMany({
        where: {
          status: { in: [SubscriptionStatus.TRIAL, SubscriptionStatus.TRIALING] },
          trial_ends_at: { lt: now },
        },
        data: {
          status: SubscriptionStatus.EXPIRED,
          updated_at: now,
        },
      });
      if (expiredTrials.count > 0) {
        this.logger.warn(
          `Marked ${expiredTrials.count} trial subscription(s) as expired`,
        );
      }

      // 3. Cancelled subscriptions past their period end → expired
      const expiredCancelled =
        await this.prisma.tenant_subscription.updateMany({
          where: {
            status: SubscriptionStatus.CANCELLED,
            cancel_at_period_end: true,
            current_period_end: { lt: now },
          },
          data: {
            status: SubscriptionStatus.EXPIRED,
            updated_at: now,
          },
        });
      if (expiredCancelled.count > 0) {
        this.logger.log(
          `Expired ${expiredCancelled.count} cancelled subscription(s) past period end`,
        );
      }

      // 4. Dunning for past_due subscriptions
      await this.processDunning(now);

      // 5. Invalidate cache for all affected tenants
      await this.invalidateSubscriptionCaches();
    } catch (error) {
      this.logger.error(
        'Subscription expiration check failed',
        error instanceof Error ? error.stack : String(error),
      );
    }
  }

  /**
   * Simple dunning logic based on days past due.
   */
  private async processDunning(now: Date): Promise<void> {
    const pastDueSubscriptions =
      await this.prisma.tenant_subscription.findMany({
        where: { status: SubscriptionStatus.PAST_DUE },
        select: {
          tenant_id: true,
          current_period_end: true,
        },
        take: 500,
      });

    for (const sub of pastDueSubscriptions) {
      if (!sub.current_period_end) continue;

      const daysPastDue = Math.floor(
        (now.getTime() - sub.current_period_end.getTime()) /
          (1000 * 60 * 60 * 24),
      );

      if (daysPastDue >= DUNNING.SUSPEND_DAYS) {
        // 14+ days → suspend
        await this.prisma.tenant_subscription.update({
          where: { tenant_id: sub.tenant_id },
          data: {
            status: SubscriptionStatus.SUSPENDED,
            updated_at: now,
          },
        });
        this.logger.warn(
          `SUSPENDED tenant ${sub.tenant_id} — ${daysPastDue} days past due`,
        );
      } else if (daysPastDue >= DUNNING.WARNING_DAYS) {
        // 7+ days → warning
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
        // 3+ days → reminder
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

  /**
   * Send a dunning notification to the tenant's admin users.
   */
  private async sendDunningNotification(
    tenantId: string,
    daysPastDue: number,
    level: 'reminder' | 'warning',
    title: string,
    message: string,
  ): Promise<void> {
    try {
      // Find admin users for the tenant to notify (via user_roles join)
      const adminRoles = await this.prisma.user_roles.findMany({
        where: {
          tenant_id: tenantId,
          role: { in: ['admin', 'school_admin', 'owner'] },
        },
        select: { user_id: true },
        take: 100,
      });
      const admins = adminRoles.map(r => ({ id: r.user_id }));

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

  /**
   * Invalidate all subscription status caches.
   * Uses Redis key pattern deletion when available.
   */
  private async invalidateSubscriptionCaches(): Promise<void> {
    if (this.redis.isAvailable()) {
      try {
        await this.redis.delPattern('sub:status:*');
      } catch {
        this.logger.warn('Failed to invalidate subscription caches in Redis');
      }
    }
  }

  /**
   * Invalidate the cache for a specific tenant.
   * Call this when a subscription changes (upgrade, cancel, payment received).
   */
  async invalidateTenantCache(tenantId: string): Promise<void> {
    const cacheKey = `sub:status:${tenantId}`;
    if (this.redis.isAvailable()) {
      try {
        await this.redis.del(cacheKey);
      } catch {
        // Silently ignore — guard will re-fetch from DB
      }
    }
  }
}
