import {
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { SubscriptionCacheService } from '../subscriptions/subscription-cache.service';
import { Entitlement } from './entitlements.service';
import { resolveAppliedEntitlements } from './entitlements-failclosed.helper';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { cancelTenantSubscription } from './subscription-cancel.helper';
@Injectable()
export class EntitlementsPlansService {
  private readonly logger = new Logger(EntitlementsPlansService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly subscriptionCache: SubscriptionCacheService,
  ) {}

  async getTenantEntitlements(tenantId: string): Promise<Entitlement[]> {
    // INV-CONTRACT-008: get_tenant_entitlements_v2 is absent from both the
    // applied schema and migrations. Resolve from the applied subscription and
    // plan catalogue directly; never manufacture a grant when they disagree.
    return resolveAppliedEntitlements(this.prisma, tenantId, this.logger);
  }

  async getActivePlans() {
    return this.prisma.plan_catalog.findMany({
      where: { is_active: true },
      orderBy: { monthly_price_cents: 'asc' },
      take: 100,
    });
  }

  // Features are derived from plan_catalog.features (keyed by plan_catalog.id)
  // so the ids match getActivePlans(). plan_features is keyed by
  // subscription_plans.id and has no writers, so it never matched here.
  async getPlanFeatures(planId: string) {
    const plan = await this.prisma.plan_catalog.findUnique({
      where: { id: planId },
    });
    const features = plan?.features;
    if (!features || typeof features !== 'object' || Array.isArray(features)) {
      return [];
    }
    return Object.entries(features as Record<string, unknown>).map(
      ([featureKey, value]) => ({
        id: `${planId}:${featureKey}`,
        plan_id: planId,
        feature_key: featureKey,
        feature_name: featureKey,
        description: null,
        limit_value: typeof value === 'number' ? value : null,
        is_enabled: typeof value === 'number' ? value > 0 : Boolean(value),
        created_at: plan.created_at ?? null,
        updated_at: plan.updated_at ?? null,
      }),
    );
  }

  async getTenantSubscription(tenantId: string) {
    return this.prisma.tenant_subscription.findUnique({
      where: { tenant_id: tenantId },
      include: { plan_catalog: true },
    });
  }

  /**
   * Feature 36 FR-009/FR-012 (BP-SAAS-CATALOG-001, BP-SAAS-TRIAL-001): a
   * client plan request alone can never activate a plan, start a trial or
   * grant an entitlement. There is no self-service free plan and no hard-coded
   * trial duration; terms and trials come only from an approved offer through
   * the operator tenancy-lifecycle operations. The request is refused before
   * any read or write, so no subscription row is created or changed.
   */
  subscribeToPlan(
    _tenantId?: string,
    _planId?: string,
    _startTrial?: boolean,
  ): Promise<never> {
    return Promise.reject(
      new DomainException(
        ErrorCode.OFFER_UNAVAILABLE,
        'Plans and trials are unavailable through self-service; no approved offer applies to this request',
        { reason: 'client_request' },
      ),
    );
  }

  /**
   * Cancel at period end. The status predicate (which states a tenant may
   * cancel FROM) lives in subscription-cancel.helper.ts: 'cancelled' grants
   * access until period_end, so an unpredicated write let a platform-suspended
   * tenant restore its own access.
   */
  async cancelSubscription(tenantId: string): Promise<void> {
    await cancelTenantSubscription(this.prisma, tenantId);
    // Guard caches status for 60s — clear it so the cancel takes effect now.
    await this.subscriptionCache.invalidateTenantCache(tenantId);
    this.logger.log(`Subscription cancelled for tenant ${tenantId}`);
  }
}
