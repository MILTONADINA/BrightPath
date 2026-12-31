import { Inject, Injectable, Logger, Optional } from '@nestjs/common';
import { retryPendingBillingStops } from '../tenancy-lifecycle/cancellation-billing-stop.helper';
import {
  TENANT_BILLING_STOP,
  UnconfiguredTenantBillingStop,
  type TenantBillingStopPort,
} from '../tenancy-lifecycle/tenant-cancellation.helper';
import { PrismaService } from '../prisma/prisma.service';
import { NotificationService } from '../notifications/notification.service';
import { SubscriptionStatus } from './subscription.service';
import { SubscriptionStatusService } from './subscription-status.service';
import { OrganizationDunningService } from '../organization/organization-dunning.service';
import { DunningLevel } from './dunning-ladder';
import { dispatchDunningNotifications } from './dunning-dispatch.helper';
import { activateDuePrincipalTransfers } from '../organization/principal-transfer-transition.helper';
import {
  processDunningForTenant,
  DunningTenantDeps,
} from './dunning-tenant-processor';
import { reportClockOnlyPastDueRetired } from './lifecycle/saas-legacy-clock-retirement.helper';
import { scheduledRunProgress } from '../release-authority/scheduled-run-context.helper';
import {
  expireScheduledSubscriptions,
  SCHEDULED_EXPIRY_ITEMS,
  SCHEDULED_SUBSCRIPTION_ITEMS,
} from './subscription-lifecycle-bounded.helper';

@Injectable()
export class SubscriptionLifecycleService {
  private readonly logger = new Logger(SubscriptionLifecycleService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly notificationService: NotificationService,
    private readonly statusService: SubscriptionStatusService,
    private readonly dunningSettings: OrganizationDunningService,
    @Optional()
    @Inject(TENANT_BILLING_STOP)
    private readonly billing: TenantBillingStopPort = new UnconfiguredTenantBillingStop(),
  ) {}

  // Triggered by Vercel Cron via GET /api/v1/internal/cron/subscription-lifecycle
  // (hourly). Was an in-process @Cron before the serverless migration.
  async handleExpiration(): Promise<void> {
    this.logger.log('Running subscription expiration check…');
    const now = new Date();

    try {
      // FR-009: elapsed time alone never enters past-due; the only entry is
      // SaasPastDueService's recorded policy-versioned transition.
      await reportClockOnlyPastDueRetired(this.prisma, this.logger, now);

      const progress = scheduledRunProgress('subscription-lifecycle');
      let expired = 0;
      if (progress) {
        expired = await expireScheduledSubscriptions(this.prisma, now);
        if (expired === SCHEDULED_EXPIRY_ITEMS) progress.indeterminate = true;
      } else {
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

        const expiredCancelled =
          await this.prisma.tenant_subscription.updateMany({
            where: {
              status: SubscriptionStatus.CANCELLED,
              cancel_at_period_end: true,
              current_period_end: { lt: now },
            },
            data: { status: SubscriptionStatus.EXPIRED, updated_at: now },
          });
        if (expiredCancelled.count > 0) {
          this.logger.log(
            `Expired ${expiredCancelled.count} cancelled subscription(s) past period end`,
          );
        }
      }
      await this.processDunning(now, SCHEDULED_SUBSCRIPTION_ITEMS - expired);
      await this.statusService.invalidateSubscriptionCaches();
      // The same external cron also activates approved principal transfers.
      // Run it last so a malformed legacy transfer cannot block billing state.
      await activateDuePrincipalTransfers(this.prisma);
      await retryPendingBillingStops(this.prisma, this.billing, this.logger);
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

  private async processDunning(now: Date, budget: number): Promise<void> {
    // Cursor-paginate the FULL past-due set: a fixed take:500 starved the tail
    // once >500 tenants were PAST_DUE (reminder tiers don't change status, so the
    // same 500 re-occupied the window) → some tenants never got their notice.
    // The suspend tier is denied (FR-010); only reminders are sent.
    // tenant_id is unique per subscription, so it is a stable id cursor.
    const deps: DunningTenantDeps = {
      prisma: this.prisma,
      dunningSettings: this.dunningSettings,
      logger: this.logger,
      sendDunningNotification: this.sendDunningNotification.bind(this),
    };
    const PAGE = 500;
    const progress = scheduledRunProgress('subscription-lifecycle');
    let cursor = progress?.dunning_cursor ?? undefined;
    let processed = 0;
    for (;;) {
      const page = await this.prisma.tenant_subscription.findMany({
        where: { status: SubscriptionStatus.PAST_DUE },
        select: { tenant_id: true, current_period_end: true },
        orderBy: { tenant_id: 'asc' },
        take: progress ? Math.min(PAGE, budget - processed) : PAGE,
        ...(cursor ? { skip: 1, cursor: { tenant_id: cursor } } : {}),
      });
      if (!page.length) break;
      for (const sub of page) {
        // Contain a transient per-tenant DB fault (e.g. a settings read) to
        // that tenant — otherwise it aborts the whole hourly loop, leaving the
        // remaining past-due tenants unprocessed and caches un-invalidated.
        try {
          await processDunningForTenant(deps, sub, now);
        } catch (error) {
          this.logger.error(
            `Dunning failed for tenant ${sub.tenant_id}: ${error instanceof Error ? error.message : String(error)}`,
          );
        }
        processed++;
      }
      if (progress && processed >= budget) {
        progress.dunning_cursor = page[page.length - 1].tenant_id;
        progress.indeterminate = true;
        return;
      }
      if (page.length < PAGE) break;
      cursor = page[page.length - 1].tenant_id;
    }
    if (progress) progress.dunning_cursor = null;
  }

  private async sendDunningNotification(
    tenantId: string,
    episodeAt: Date,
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

      await dispatchDunningNotifications(
        {
          prisma: this.prisma,
          notifications: this.notificationService,
          logger: this.logger,
        },
        {
          tenantId,
          episodeAt,
          daysPastDue,
          level,
          channels,
          title,
          message,
        },
      );
    } catch (error) {
      this.logger.error(
        `Failed to send dunning ${level} for tenant ${tenantId}: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }
}
