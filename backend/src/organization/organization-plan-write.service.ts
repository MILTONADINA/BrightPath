import {
  Injectable,
  NotFoundException,
  ForbiddenException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { SubscriptionCacheService } from '../subscriptions/subscription-cache.service';

/**
 * Caller-tenant subscription plan changes, backed by the existing
 * `tenant_subscription` table (one row per tenant, plan_id -> plan_catalog).
 * tenant_id is always supplied by the controller from the JWT, never the body.
 * No new tables are introduced.
 */
@Injectable()
export class OrganizationPlanWriteService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly subscriptionCache: SubscriptionCacheService,
  ) {}

  /**
   * Move the tenant onto a new plan (upgrade or downgrade share the same
   * mechanics). The target plan must exist in plan_catalog so the FK holds.
   */
  async changePlan(
    tenantId: string,
    planId: string,
    billingCycle?: 'monthly' | 'yearly',
  ) {
    if (!tenantId) throw new ForbiddenException('Tenant context required');

    const plan = await this.prisma.plan_catalog.findUnique({
      where: { id: planId },
      select: { id: true },
    });
    if (!plan) throw new NotFoundException('Plan not found');

    const now = new Date();
    const periodEnd = new Date(now);
    periodEnd.setMonth(
      periodEnd.getMonth() + (billingCycle === 'yearly' ? 12 : 1),
    );

    const subscription = await this.prisma.tenant_subscription.upsert({
      where: { tenant_id: tenantId },
      create: {
        tenant_id: tenantId,
        plan_id: planId,
        status: 'active',
        current_period_start: now,
        current_period_end: periodEnd,
        cancel_at_period_end: false,
      },
      update: {
        plan_id: planId,
        status: 'active',
        cancel_at_period_end: false,
        cancelled_at: null,
        current_period_start: now,
        current_period_end: periodEnd,
        updated_at: now,
      },
    });

    // Guard caches status for 60s — clear it so the upgrade takes effect now.
    await this.subscriptionCache.invalidateTenantCache(tenantId);
    return subscription;
  }

  /**
   * Schedule cancellation of the tenant's subscription at the end of the
   * current period. The reason is recorded against the tenant settings audit
   * trail via security_audit_log (best-effort).
   */
  async cancelPlan(tenantId: string, userId: string, reason?: string) {
    if (!tenantId) throw new ForbiddenException('Tenant context required');

    const existing = await this.prisma.tenant_subscription.findUnique({
      where: { tenant_id: tenantId },
      select: { id: true },
    });
    if (!existing) {
      throw new NotFoundException('No active subscription for this tenant');
    }

    const updated = await this.prisma.tenant_subscription.update({
      where: { tenant_id: tenantId },
      data: {
        // status='cancelled' so the lifecycle cron's graceful-expiry branch
        // (status=CANCELLED + cancel_at_period_end + period_end<now) matches and
        // the tenant is NOT run through the past_due dunning/suspend ladder. The
        // SubscriptionGuard grants access until period_end (graceful window).
        status: 'cancelled',
        cancel_at_period_end: true,
        cancelled_at: new Date(),
        updated_at: new Date(),
      },
    });

    try {
      await this.prisma.security_audit_log.create({
        data: {
          tenant_id: tenantId,
          user_id: userId,
          event_type: 'subscription.cancel_requested',
          severity: 'info',
          description: reason ?? 'Plan cancellation requested',
        },
      });
    } catch {
      // audit is best-effort; never block the cancellation
    }

    // Guard caches status for 60s — clear it so the cancel takes effect now.
    await this.subscriptionCache.invalidateTenantCache(tenantId);
    return updated;
  }
}
