import {
  Injectable,
  NotFoundException,
  ForbiddenException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { SubscriptionCacheService } from '../subscriptions/subscription-cache.service';
import { cancelTenantPlanGuarded } from './organization-plan-cancel.helper';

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
   * Paid activation is intentionally absent from this API. The canonical
   * Stripe settlement transaction activates the plan only after full invoice
   * coverage; no application caller can manufacture a verification boolean.
   */
  async changePlan(
    tenantId: string,
    planId: string,
    _billingCycle?: 'monthly' | 'yearly',
  ) {
    if (!tenantId) throw new ForbiddenException('Tenant context required');

    const plan = await this.prisma.plan_catalog.findUnique({
      where: { id: planId },
      select: { id: true, is_active: true, monthly_price_cents: true },
    });
    if (!plan) throw new NotFoundException('Plan not found');

    const existing = await this.prisma.tenant_subscription.findUnique({
      where: { tenant_id: tenantId },
      select: {
        status: true,
        plan_catalog: { select: { monthly_price_cents: true } },
      },
    });

    if (plan.is_active === false) {
      throw new ForbiddenException('Plan is not available');
    }
    // Feature 36 FR-007/FR-009: a client plan request never activates a plan
    // (not even a zero-cost one), and a null-priced plan is unavailable, never
    // free. Activation comes only from approved terms (tenancy-lifecycle).
    if (!existing || plan.monthly_price_cents === null) {
      throw new DomainException(
        ErrorCode.OFFER_UNAVAILABLE,
        'This plan is unavailable through self-service; no approved offer applies',
        { reason: existing ? 'unpriced' : 'client_request' },
      );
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

    // Tenant-initiated: move the plan only (an existing subscription in good
    // standing, never more expensive) — status, cancellation flags and the
    // billing period stay exactly as billing left them.
    const subscription = await this.prisma.tenant_subscription.update({
      where: { tenant_id: tenantId },
      data: { plan_id: planId, updated_at: new Date() },
    });

    // Guard caches status for 60s — clear it so the upgrade takes effect now.
    await this.subscriptionCache.invalidateTenantCache(tenantId);
    return subscription;
  }

  /**
   * Schedule cancellation of the tenant's subscription at the end of the
   * current period. The reason is recorded against the tenant settings audit
   * trail via security_audit_log (best-effort).
   *
   * THE TWIN of the entitlements cancel hole: this used to read the row and
   * then UPDATE on `tenant_id` alone, so a tenant self-cancel rewrote a
   * platform-imposed `suspended` (whose current_period_end is deliberately left
   * in the future) into the access-GRANTING `cancelled`. The status predicate
   * now lives in the UPDATE itself — see organization-plan-cancel.helper.ts.
   */
  async cancelPlan(tenantId: string, userId: string, reason?: string) {
    if (!tenantId) throw new ForbiddenException('Tenant context required');

    const updated = await cancelTenantPlanGuarded(this.prisma, tenantId);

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
