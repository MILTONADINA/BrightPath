import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CacheService } from '../cache/cache.service';
import { SubscriptionStatusResult } from './subscription.service';

@Injectable()
export class SubscriptionStatusService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly cache: CacheService,
  ) {}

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

  async invalidateTenantCache(tenantId: string): Promise<void> {
    const cacheKey = `sub:status:${tenantId}`;
    if (this.cache.isAvailable()) {
      try {
        await this.cache.del(cacheKey);
      } catch {
        // Silently ignore
      }
    }
  }

  async invalidateSubscriptionCaches(): Promise<void> {
    if (this.cache.isAvailable()) {
      try {
        await this.cache.delPattern('sub:status:*');
      } catch {
        // Silently ignore
      }
    }
  }
}
