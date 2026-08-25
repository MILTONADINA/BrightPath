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
import { buildSelfServiceSubscriptionData } from './self-service-subscription.helper';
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
   * Self-service may activate a zero-cost plan or start one paid-plan trial.
   * Paid activation remains payment/webhook/platform-admin only. Existing
   * billing state is never reset and trial dates are never extended on retry.
   */
  async subscribeToPlan(
    tenantId: string,
    planId: string,
    startTrial: boolean = true,
  ) {
    const plan = await this.prisma.plan_catalog.findUnique({
      where: { id: planId },
    });

    if (!plan || plan.is_active !== true) {
      throw new NotFoundException(`Plan ${planId} not found`);
    }
    const isFreePlan = plan.monthly_price_cents === 0;
    if (!isFreePlan && !startTrial) {
      throw new ForbiddenException(
        'Self-service subscription can only start a trial; a paid plan is activated through billing.',
      );
    }

    const existing = await this.prisma.tenant_subscription.findUnique({
      where: { tenant_id: tenantId },
    });
    if (existing) {
      const isSameFreePlan =
        isFreePlan &&
        existing.plan_id === planId &&
        existing.status === 'active';
      const isSamePaidTrial =
        !isFreePlan &&
        existing.plan_id === planId &&
        (existing.status === 'trial' || existing.status === 'trialing');
      if (isSameFreePlan || isSamePaidTrial) return existing;

      // Already paying/trialing → no self-service re-grant (also blocks the
      // "restart my trial" farm and a silent downgrade of a paid plan).
      if (
        existing.status === 'active' ||
        existing.status === 'trial' ||
        existing.status === 'trialing'
      ) {
        throw new ForbiddenException(
          'This tenant already has a subscription; change plans through billing.',
        );
      }
      // Delinquent/terminal → must be resolved in billing, never self-cleared.
      throw new ForbiddenException(
        `Subscription is ${existing.status}; contact billing to reactivate.`,
      );
    }

    const subscription = await this.prisma.tenant_subscription.create({
      data: buildSelfServiceSubscriptionData(tenantId, planId, isFreePlan),
    });
    // Guard caches status for 60s — clear it so the new status takes effect now.
    await this.subscriptionCache.invalidateTenantCache(tenantId);
    return subscription;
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
