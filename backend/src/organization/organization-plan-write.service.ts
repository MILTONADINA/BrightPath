import { Injectable, ForbiddenException } from '@nestjs/common';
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
@Injectable()
export class OrganizationPlanWriteService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly subscriptionCache: SubscriptionCacheService,
  ) {}

  /**
   * Feature 36 FR-006 / FR-008 / US-36.2 (BP-SAAS-ACTIVATE-001,
   * BP-BLUEPRINT-0106-R01-AC-001): POST /organization/plan/{upgrade,downgrade}
   * can no longer change terms or grant an entitlement. A client plan request
   * alone never becomes terms, whatever the target's price (cheaper, equal,
   * free or unpriced) and whatever the tenant's standing; only an approved
   * commercial offer activated through the operator subscription-activation
   * path in backend/src/tenancy-lifecycle does. Refused before any read or
   * write, consistent with EntitlementsPlansService.subscribeToPlan.
   *
   * History: R78 (paywall bypass) first limited this to same-or-cheaper moves
   * in good standing; that residual path still moved plan_id with no approved
   * offer, so it is now closed entirely.
   */
  changePlan(
    tenantId: string,
    _planId: string,
    _billingCycle?: 'monthly' | 'yearly',
  ): Promise<never> {
    if (!tenantId) {
      return Promise.reject(new ForbiddenException('Tenant context required'));
    }
    return Promise.reject(
      new DomainException(
        ErrorCode.OFFER_UNAVAILABLE,
        'No approved offer is available for this tenant.',
        { reason: 'client_request' },
      ),
    );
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
