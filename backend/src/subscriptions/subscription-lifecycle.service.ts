import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { NotificationService } from '../notifications/notification.service';
import { SubscriptionStatus } from './subscription.service';
import { SubscriptionStatusService } from './subscription-status.service';
import { OrganizationDunningService } from '../organization/organization-dunning.service';
import { DunningLevel } from './dunning-ladder';
import {
  processDunningForTenant,
  DunningTenantDeps,
} from './dunning-tenant-processor';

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
      // R76: RETHROW so the cron controller 500s and Vercel Cron records a
      // FAILED invocation — a swallowed total-run failure made a dead billing
      // loop invisible (endpoint always returned ok:true). Per-tenant dunning
      // failures are already contained inside processDunning, so reaching here
      // means an infra-level failure that monitoring must see.
      throw error;
    }
  }

  private async processDunning(now: Date): Promise<void> {
    // Cursor-paginate the FULL past-due set: a fixed take:500 starved the tail
    // once >500 tenants were PAST_DUE (reminder tiers don't change status, so the
    // same 500 re-occupied the window) → some auto-suspended with no notice.
    // tenant_id is unique per subscription, so it is a stable id cursor.
    const deps: DunningTenantDeps = {
      prisma: this.prisma,
      dunningSettings: this.dunningSettings,
      logger: this.logger,
      sendDunningNotification: this.sendDunningNotification.bind(this),
    };
    const PAGE = 500;
    let cursor: string | undefined;
    for (;;) {
      const page = await this.prisma.tenant_subscription.findMany({
        where: { status: SubscriptionStatus.PAST_DUE },
        select: { tenant_id: true, current_period_end: true },
        orderBy: { tenant_id: 'asc' },
        take: PAGE,
        ...(cursor ? { skip: 1, cursor: { tenant_id: cursor } } : {}),
      });
      if (!page.length) break;
      for (const sub of page) {
        // Contain a transient per-tenant DB fault (e.g. the suspend update) to
        // that tenant — otherwise it aborts the whole hourly loop, leaving the
        // remaining past-due tenants unprocessed and caches un-invalidated.
        try {
          await processDunningForTenant(deps, sub, now);
        } catch (error) {
          this.logger.error(
            `Dunning failed for tenant ${sub.tenant_id}: ${error instanceof Error ? error.message : String(error)}`,
          );
        }
      }
      if (page.length < PAGE) break;
      cursor = page[page.length - 1].tenant_id;
    }
  }

  private async sendDunningNotification(
    tenantId: string,
    daysPastDue: number,
    level: DunningLevel,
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
