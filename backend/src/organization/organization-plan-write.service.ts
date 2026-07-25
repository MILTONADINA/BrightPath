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
/**
 * Billing states a tenant may self-service from. Anything else (past_due,
 * suspended, expired, cancelled, …) has to go through billing — letting it
 * change plan here would silently clear the dunning ladder.
 */
const GOOD_STANDING_STATUSES = new Set(['active', 'trial', 'trialing']);

@Injectable()
export class OrganizationPlanWriteService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly subscriptionCache: SubscriptionCacheService,
  ) {}

  /**
   * Move the tenant onto a new plan (upgrade or downgrade share the same
   * mechanics). The target plan must exist in plan_catalog so the FK holds.
   *
   * R78 (HIGH — paywall bypass): this used to upsert whatever plan the caller
   * asked for with `status:'active'`, `cancelled_at:null` and a fresh period.
   * POST /organization/plan/upgrade is guarded only by tenant roles
   * (ADMIN/PRINCIPAL/OWNER), so a school admin could self-grant the enterprise
   * tier for a year with no invoice, and a tenant in dunning could reset
   * past_due/suspended/cancelled back to active — unlimited free reactivation.
   * Same class of hole as the entitlements `subscribeToPlan` one (see
   * entitlements-plans.service.ts).
   *
   * Tenant-initiated changes are therefore limited to what costs nothing:
   *  - the tenant must be in good standing (active/trial) — delinquent and
   *    terminal states go through billing, never self-clear;
   *  - the target plan must not be more expensive than the current one (a
   *    genuine downgrade, or a free plan when there is no subscription yet);
   *  - the billing state itself (status, cancelled_at, cancel_at_period_end,
   *    the current period) is never rewritten — only `plan_id` moves.
   * `paymentVerified` is the door for the payment path (Stripe/M-Pesa webhook
   * or a PLATFORM_ADMIN caller), which may activate any plan.
   */
  async changePlan(
    tenantId: string,
    planId: string,
    billingCycle?: 'monthly' | 'yearly',
    options?: { paymentVerified?: boolean },
  ) {
    if (!tenantId) throw new ForbiddenException('Tenant context required');

    const plan = await this.prisma.plan_catalog.findUnique({
      where: { id: planId },
      select: { id: true, is_active: true, monthly_price_cents: true },
    });
    if (!plan) throw new NotFoundException('Plan not found');

    const paymentVerified = options?.paymentVerified === true;
    const existing = await this.prisma.tenant_subscription.findUnique({
      where: { tenant_id: tenantId },
      select: {
        status: true,
        plan_catalog: { select: { monthly_price_cents: true } },
      },
    });

    if (!paymentVerified) {
      if (plan.is_active === false) {
        throw new ForbiddenException('Plan is not available');
      }
      if (!existing) {
        // No subscription row yet: only a zero-cost plan may be self-activated.
        if ((plan.monthly_price_cents ?? 0) > 0) {
          throw new ForbiddenException(
            'Activating a paid plan requires a completed payment; start checkout in billing.',
          );
        }
      } else {
        if (!GOOD_STANDING_STATUSES.has(existing.status)) {
          throw new ForbiddenException(
            `Subscription is ${existing.status}; contact billing to reactivate.`,
          );
        }
        const currentPrice = existing.plan_catalog?.monthly_price_cents ?? 0;
        if ((plan.monthly_price_cents ?? 0) > currentPrice) {
          throw new ForbiddenException(
            'Upgrading to a higher-priced plan requires a completed payment; start checkout in billing.',
          );
        }
      }
    }

    const now = new Date();
    const periodEnd = new Date(now);
    periodEnd.setMonth(
      periodEnd.getMonth() + (billingCycle === 'yearly' ? 12 : 1),
    );

    const subscription = await this.prisma.tenant_subscription.upsert({
      where: { tenant_id: tenantId },
      // Only reached with no existing row, i.e. a verified payment or a
      // zero-cost plan — 'active' grants nothing that has to be paid for.
      create: {
        tenant_id: tenantId,
        plan_id: planId,
        status: 'active',
        current_period_start: now,
        current_period_end: periodEnd,
        cancel_at_period_end: false,
      },
      update: paymentVerified
        ? {
            plan_id: planId,
            status: 'active',
            cancel_at_period_end: false,
            cancelled_at: null,
            current_period_start: now,
            current_period_end: periodEnd,
            updated_at: now,
          }
        : // Tenant-initiated: move the plan only — status, cancellation flags
          // and the billing period stay exactly as billing left them.
          { plan_id: planId, updated_at: now },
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
