import {
  Injectable,
  NotFoundException,
  ForbiddenException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { SubscriptionCacheService } from '../subscriptions/subscription-cache.service';
import { unapprovedActivationError } from '../entitlements/self-service-subscription.helper';
import { cancelTenantPlanGuarded } from './organization-plan-cancel.helper';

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
   *
   * R78 (HIGH — paywall bypass): this used to upsert whatever plan the caller
   * asked for with `status:'active'`, `cancelled_at:null` and a fresh period.
   * POST /organization/plan/upgrade is guarded only by tenant roles
   * (ADMIN/PRINCIPAL/OWNER), so a school admin could self-grant a tier with no
   * invoice, and a tenant in dunning could reset past_due/suspended/cancelled
   * back to active.
   *
   * FR-006/FR-009 (BP-SAAS-ACTIVATE-001, BP-SAAS-CATALOG-001): a plan change
   * activates or moves entitlements, and no approved, versioned commercial
   * offer exists to supply its terms. Every tenant-initiated change is
   * therefore refused — free plans, downgrades, upgrades and dunning
   * reactivation alike — after tenant context and plan existence are checked
   * and before the subscription row is read or written. Billing state is never
   * rewritten by this path.
   */
  async changePlan(
    tenantId: string,
    planId: string,
    _billingCycle?: 'monthly' | 'yearly',
  ) {
    if (!tenantId) throw new ForbiddenException('Tenant context required');

    const plan = await this.prisma.plan_catalog.findUnique({
      where: { id: planId },
      select: { id: true },
    });
    if (!plan) throw new NotFoundException('Plan not found');

    throw unapprovedActivationError();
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
