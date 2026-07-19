import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseService } from '../supabase/supabase.service';
import { SubscriptionCacheService } from '../subscriptions/subscription-cache.service';
import { Entitlement } from './entitlements.service';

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

    if (error) {
      return [
        {
          feature_key: 'student_management',
          is_enabled: true,
          limit_value: null,
        },
        { feature_key: 'academics', is_enabled: true, limit_value: null },
        { feature_key: 'finance', is_enabled: true, limit_value: null },
        { feature_key: 'communication', is_enabled: true, limit_value: null },
        { feature_key: 'reports', is_enabled: true, limit_value: null },
      ];
    }

    return data || [];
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

  async subscribeToPlan(
    tenantId: string,
    planId: string,
    startTrial: boolean = true,
  ) {
    const plan = await this.prisma.plan_catalog.findUnique({
      where: { id: planId },
    });

    if (!plan) {
      throw new NotFoundException(`Plan ${planId} not found`);
    }

    const now = new Date();
    const periodEnd = new Date(
      now.getFullYear(),
      now.getMonth() + 1,
      now.getDate(),
    );

    // A trial MUST carry a trial_ends_at, or the lifecycle cron (which exits
    // 'trial' only via trial_ends_at < now) can never expire it — the tenant
    // would keep free paid-tier access forever and never enter dunning. Non-trial
    // ('active') subscriptions have no trial window.
    const trialEndsAt = startTrial ? periodEnd : null;
    const subscription = await this.prisma.tenant_subscription.upsert({
      where: { tenant_id: tenantId },
      create: {
        tenant_id: tenantId,
        plan_id: planId,
        status: startTrial ? 'trial' : 'active',
        current_period_start: now,
        current_period_end: periodEnd,
        trial_ends_at: trialEndsAt,
      },
      update: {
        plan_id: planId,
        status: startTrial ? 'trial' : 'active',
        current_period_start: now,
        current_period_end: periodEnd,
        trial_ends_at: trialEndsAt,
        cancel_at_period_end: false,
        cancelled_at: null,
        updated_at: now,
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
