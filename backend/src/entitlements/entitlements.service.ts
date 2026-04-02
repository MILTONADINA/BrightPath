import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { SupabaseService } from '../supabase/supabase.service';
import { PrismaService } from '../prisma/prisma.service';

export interface QuotaStatus {
  allowed: boolean;
  unlimited: boolean;
  limit?: number;
  current?: number;
  available?: number;
  percentUsed?: number;
  reason?: string;
}

export interface Entitlement {
  feature_key: string;
  is_enabled: boolean;
  limit_value: number | null;
}

@Injectable()
export class EntitlementsService {
  private readonly logger = new Logger(EntitlementsService.name);

  constructor(
    private readonly supabase: SupabaseService,
    private readonly prisma: PrismaService,
  ) {}

  /**
   * Get all entitlements for a tenant
   */
  async getTenantEntitlements(tenantId: string): Promise<Entitlement[]> {
    const response = await this.supabase
      .getClient()
      .rpc('get_tenant_entitlements_v2', { p_tenant_id: tenantId });

    const { error } = response;
    const data = response.data as Entitlement[] | null;

    if (error) {
      // Return defaults if function doesn't exist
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

  /**
   * Check if quota is available
   */
  async checkQuotaAvailable(
    tenantId: string,
    counterKey: string,
    increment: number = 1,
  ): Promise<QuotaStatus> {
    const response = await this.supabase
      .getClient()
      .rpc('check_quota_available', {
        p_tenant_id: tenantId,
        p_counter_key: counterKey,
        p_increment: increment,
      });

    const { error } = response;
    const data = response.data as QuotaStatus | null;

    if (error) {
      // Fallback: if Supabase RPC is missing, compute directly via Prisma
      this.logger.warn(`Quota RPC failed (${error.message}), using Prisma fallback`);
      return this.checkQuotaFallback(tenantId, counterKey, increment);
    }

    return data!;
  }

  /**
   * Fallback quota check using Prisma when Supabase RPC is unavailable
   */
  private async checkQuotaFallback(
    tenantId: string,
    counterKey: string,
    increment: number,
  ): Promise<QuotaStatus> {
    const STARTER_LIMIT = 100; // Default student limit for starter plan
    let current = 0;

    if (counterKey === 'students_count') {
      current = await this.prisma.students.count({
        where: { tenant_id: tenantId, deleted_at: null },
      });
    }

    const available = Math.max(0, STARTER_LIMIT - current);
    return {
      allowed: current + increment <= STARTER_LIMIT,
      unlimited: false,
      limit: STARTER_LIMIT,
      current,
      available,
      percentUsed: Math.round((current / STARTER_LIMIT) * 100),
      reason: current + increment > STARTER_LIMIT ? 'Student limit reached' : undefined,
    };
  }

  /**
   * Increment usage counter
   */
  async incrementUsage(
    tenantId: string,
    counterKey: string,
    incrementBy: number = 1,
  ): Promise<void> {
    const now = new Date();
    const periodStart = new Date(now.getFullYear(), now.getMonth(), 1);
    const periodEnd = new Date(
      now.getFullYear(),
      now.getMonth() + 1,
      0,
      23,
      59,
      59,
    );

    // Check if counter exists
    const { data: existing } = await this.supabase
      .getClient()
      .from('usage_counters')
      .select('id, count_value')
      .eq('tenant_id', tenantId)
      .eq('counter_key', counterKey)
      .gte('period_start', periodStart.toISOString())
      .lte('period_end', periodEnd.toISOString())
      .maybeSingle();

    if (existing) {
      const existingData = existing as { id: string; count_value: number };
      const { error } = await this.supabase
        .getClient()
        .from('usage_counters')
        .update({ count_value: (existingData.count_value || 0) + incrementBy })
        .eq('id', existingData.id);

      if (error) throw error;
    } else {
      const { error } = await this.supabase
        .getClient()
        .from('usage_counters')
        .insert({
          tenant_id: tenantId,
          counter_key: counterKey,
          period_start: periodStart.toISOString(),
          period_end: periodEnd.toISOString(),
          count_value: incrementBy,
        });

      if (error) throw error;
    }
  }

  /**
   * Get current usage for a counter
   */
  async getCurrentUsage(tenantId: string, counterKey: string): Promise<number> {
    const now = new Date();
    const periodStart = new Date(now.getFullYear(), now.getMonth(), 1);
    const periodEnd = new Date(
      now.getFullYear(),
      now.getMonth() + 1,
      0,
      23,
      59,
      59,
    );

    const { data, error } = await this.supabase
      .getClient()
      .from('usage_counters')
      .select('count_value')
      .eq('tenant_id', tenantId)
      .eq('counter_key', counterKey)
      .gte('period_start', periodStart.toISOString())
      .lte('period_end', periodEnd.toISOString())
      .maybeSingle();

    if (error) {
      return 0;
    }

    const usageData = data as { count_value?: number } | null;
    return usageData?.count_value || 0;
  }

  /**
   * Log entitlement denial
   */
  async logEntitlementDenial(
    tenantId: string,
    userId: string | null,
    featureKey: string,
    denialReason: string,
    requestedAction?: string,
    metadata?: Record<string, unknown>,
  ): Promise<void> {
    await this.supabase
      .getClient()
      .from('entitlement_denials')
      .insert({
        tenant_id: tenantId,
        user_id: userId,
        feature_key: featureKey,
        denial_reason: denialReason,
        requested_action: requestedAction,
        metadata: metadata || {},
      });
  }

  // ==================== Plan & Subscription Methods ====================

  /**
   * Get all active plans from the plan catalog.
   */
  async getActivePlans() {
    return this.prisma.plan_catalog.findMany({
      where: { is_active: true },
      orderBy: { monthly_price_cents: 'asc' },
      take: 100,
    });
  }

  /**
   * Get features for a specific subscription plan.
   */
  async getPlanFeatures(planId: string) {
    return this.prisma.plan_features.findMany({
      where: { plan_id: planId },
      take: 100,
    });
  }

  /**
   * Get a tenant's current subscription.
   */
  async getTenantSubscription(tenantId: string) {
    return this.prisma.tenant_subscription.findUnique({
      where: { tenant_id: tenantId },
      include: { plan_catalog: true },
    });
  }

  /**
   * Subscribe a tenant to a plan, or update their existing subscription.
   */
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

    return this.prisma.tenant_subscription.upsert({
      where: { tenant_id: tenantId },
      create: {
        tenant_id: tenantId,
        plan_id: planId,
        status: startTrial ? 'trial' : 'active',
        current_period_start: now,
        current_period_end: periodEnd,
      },
      update: {
        plan_id: planId,
        status: startTrial ? 'trial' : 'active',
        current_period_start: now,
        current_period_end: periodEnd,
        cancel_at_period_end: false,
        cancelled_at: null,
        updated_at: now,
      },
    });
  }

  /**
   * Cancel a tenant's subscription at the end of the current period.
   */
  async cancelSubscription(tenantId: string): Promise<void> {
    await this.prisma.tenant_subscription.update({
      where: { tenant_id: tenantId },
      data: {
        cancel_at_period_end: true,
        cancelled_at: new Date(),
        updated_at: new Date(),
      },
    });
    this.logger.log(`Subscription cancelled for tenant ${tenantId}`);
  }
}
