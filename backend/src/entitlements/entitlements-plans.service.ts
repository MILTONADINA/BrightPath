import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseService } from '../supabase/supabase.service';
import { Entitlement } from './entitlements.service';

@Injectable()
export class EntitlementsPlansService {
  private readonly logger = new Logger(EntitlementsPlansService.name);

  constructor(
    private readonly supabase: SupabaseService,
    private readonly prisma: PrismaService,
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

  async getPlanFeatures(planId: string) {
    return this.prisma.plan_features.findMany({
      where: { plan_id: planId },
      take: 100,
    });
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

  async cancelSubscription(tenantId: string): Promise<void> {
    const { count } = await this.prisma.tenant_subscription.updateMany({
      where: { tenant_id: tenantId },
      data: {
        cancel_at_period_end: true,
        cancelled_at: new Date(),
        updated_at: new Date(),
      },
    });
    if (count === 0) {
      throw new NotFoundException('No active subscription to cancel');
    }
    this.logger.log(`Subscription cancelled for tenant ${tenantId}`);
  }
}
