import {
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseService } from '../supabase/supabase.service';
import { SubscriptionCacheService } from '../subscriptions/subscription-cache.service';
import { Entitlement } from './entitlements.service';
import {
  lastKnownGoodEntitlements,
  resolveEntitlementsFallback,
} from './entitlements-failclosed.helper';

@Injectable()
export class EntitlementsPlansService {
  private readonly logger = new Logger(EntitlementsPlansService.name);

  constructor(
    private readonly supabase: SupabaseService,
    private readonly prisma: PrismaService,
    private readonly subscriptionCache: SubscriptionCacheService,
  ) {}

  async getTenantEntitlements(tenantId: string): Promise<Entitlement[]> {
    const response = await this.supabase
      .getClient()
      .rpc('get_tenant_entitlements_v2', { p_tenant_id: tenantId });

    const { error } = response;
    const data = response.data as Entitlement[] | null;

    // R79: this used to substitute a hardcoded all-enabled/unlimited set, so a
    // single RPC blip turned the paywall off product-wide and dropped every
    // quota cap. Never invent an entitlement — see
    // entitlements-failclosed.helper.ts for the resolve-or-deny policy.
    if (error) {
      this.logger.error(
        `Entitlement RPC get_tenant_entitlements_v2 FAILED for tenant ${tenantId}: ${error.message}`,
      );
      return resolveEntitlementsFallback(this.prisma, tenantId, this.logger);
    }

    const resolved = data || [];
    lastKnownGoodEntitlements.set(tenantId, resolved);
    return resolved;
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
   * SELF-SERVICE plan subscription (the only caller is the tenant-facing
   * POST /entitlements/subscription, guarded @Roles(ADMIN, OWNER)).
   *
   * R78 (HIGH — paywall bypass): this granted whatever the caller asked for. A
   * tenant admin could POST { planId: <most expensive plan>, startTrial: false }
   * and receive status:'active' — a fully paid tier, indefinitely, with no
   * payment and no billing record. Worse, the unconditional upsert also RESET a
   * past_due/suspended/cancelled subscription back to a clean state, so a tenant
   * in dunning could self-clear it (the R44 paywall-bypass class, via a
   * different door), and a trial could be restarted forever (trial farming).
   *
   * Self-service therefore may ONLY ever START A TRIAL:
   *  - status is always 'trial' — PAID activation belongs to the payment path
   *    (webhook / platform-admin: platform-tenants, organization-plan-write);
   *  - a tenant that has already consumed a trial cannot start another;
   *  - a tenant in a delinquent/terminal billing state (past_due/suspended/
   *    cancelled/expired) must go through billing, not re-trial itself.
   * `startTrial` is retained for API compatibility but can no longer buy a paid
   * tier; passing false is rejected rather than silently upgraded.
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
    if (!startTrial) {
      throw new ForbiddenException(
        'Self-service subscription can only start a trial; a paid plan is activated through billing.',
      );
    }

    const existing = await this.prisma.tenant_subscription.findUnique({
      where: { tenant_id: tenantId },
      select: { status: true, trial_ends_at: true },
    });
    if (existing) {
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

    const now = new Date();
    const periodEnd = new Date(
      now.getFullYear(),
      now.getMonth() + 1,
      now.getDate(),
    );

    // A trial MUST carry a trial_ends_at, or the lifecycle cron (which exits
    // 'trial' only via trial_ends_at < now) can never expire it — the tenant
    // would keep free paid-tier access forever and never enter dunning.
    const subscription = await this.prisma.tenant_subscription.create({
      data: {
        tenant_id: tenantId,
        plan_id: planId,
        status: 'trial',
        current_period_start: now,
        current_period_end: periodEnd,
        trial_ends_at: periodEnd,
      },
    });
    // Guard caches status for 60s — clear it so the new status takes effect now.
    await this.subscriptionCache.invalidateTenantCache(tenantId);
    return subscription;
  }

  async cancelSubscription(tenantId: string): Promise<void> {
    const { count } = await this.prisma.tenant_subscription.updateMany({
      where: { tenant_id: tenantId },
      data: {
        // status='cancelled' so the lifecycle cron gracefully expires this at
        // period_end instead of the dunning ladder suspending it; the guard
        // keeps access until period_end.
        status: 'cancelled',
        cancel_at_period_end: true,
        cancelled_at: new Date(),
        updated_at: new Date(),
      },
    });
    if (count === 0) {
      throw new NotFoundException('No active subscription to cancel');
    }
    // Guard caches status for 60s — clear it so the cancel takes effect now.
    await this.subscriptionCache.invalidateTenantCache(tenantId);
    this.logger.log(`Subscription cancelled for tenant ${tenantId}`);
  }
}
