import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class PlatformBillingService {
  private readonly logger = new Logger(PlatformBillingService.name);

  constructor(private prisma: PrismaService) {}

  async getAllPlans() {
    const plans = await this.prisma.plan_definitions.findMany({
      orderBy: { monthly_price: 'asc' },
      take: 100,
    });

    const entitlements = await this.prisma.plan_entitlements.findMany({
      take: 500,
    });

    return plans.map((plan) => {
      const planEntitlements = entitlements.filter(
        (e) => e.plan_tier === plan.tier,
      );

      return {
        id: plan.id,
        name: plan.name,
        description: plan.description,
        tier: plan.tier,
        status: 'active',
        version: 1,
        pricing: {
          monthly: Number(plan.monthly_price),
          annual: Number(plan.yearly_price),
        },
        features: planEntitlements
          .filter((e) => e.is_enabled)
          .reduce(
            (acc, curr) => ({ ...acc, [curr.feature_key]: true }),
            {} as Record<string, boolean>,
          ),
        parameters: planEntitlements
          .filter((e) => e.limit_value !== null)
          .reduce(
            (acc, curr) => ({
              ...acc,
              [curr.feature_key]: curr.limit_value as number,
            }),
            {} as Record<string, number>,
          ),
        created_at: plan.created_at,
        updated_at: plan.updated_at,
      };
    });
  }

  async upsertSubscriptionPlan(plan: Record<string, unknown>) {
    try {
      const id = plan.id as string;
      const name = plan.name as string;
      const tier = (plan.tier as string) || 'basic';
      const monthlyPrice = (plan.monthly_price as number) || 0;
      const yearlyPrice = (plan.yearly_price as number) || 0;
      const features = JSON.stringify(plan.features || {});

      if (id) {
        await this.prisma.$executeRaw`
          UPDATE subscription_plans SET
            name = ${name}, tier = ${tier},
            monthly_price = ${monthlyPrice}, yearly_price = ${yearlyPrice},
            features = ${features}::jsonb, updated_at = NOW()
          WHERE id = ${id}
        `;
      } else {
        await this.prisma.$executeRaw`
          INSERT INTO subscription_plans (name, tier, monthly_price, yearly_price, features, created_at)
          VALUES (${name}, ${tier}, ${monthlyPrice}, ${yearlyPrice}, ${features}::jsonb, NOW())
        `;
      }
      return { success: true };
    } catch (error) {
      this.logger.error(
        'upsertSubscriptionPlan failed',
        (error as Error)?.message || error,
      );
      // envelope: intentional 200 — graceful degradation when the optional
      // subscription_plans table is absent (SG-29/BDB-12 reviewed).
      return {
        success: false,
        message: 'Subscription plans table not available',
      };
    }
  }

  async getSupportTickets(status?: string) {
    try {
      if (status) {
        return await this.prisma.$queryRaw`
          SELECT st.*, t.name as tenant_name
          FROM support_tickets st
          LEFT JOIN tenants t ON st.tenant_id = t.id
          WHERE st.status = ${status}
          ORDER BY st.created_at DESC
        `;
      }
      return await this.prisma.$queryRaw`
        SELECT st.*, t.name as tenant_name
        FROM support_tickets st
        LEFT JOIN tenants t ON st.tenant_id = t.id
        ORDER BY st.created_at DESC
      `;
    } catch (error) {
      this.logger.warn('Failed to fetch support tickets', error);
      return [];
    }
  }

  async updateSupportTicket(id: string, data: Record<string, unknown>) {
    try {
      const status = (data.status as string) || null;
      const priority = (data.priority as string) || null;
      const assignedTo = (data.assigned_to as string) || null;

      await this.prisma.$executeRaw`
        UPDATE support_tickets SET
          status = COALESCE(${status}, status),
          priority = COALESCE(${priority}, priority),
          assigned_to = COALESCE(${assignedTo}, assigned_to),
          updated_at = NOW()
        WHERE id = ${id}
      `;
      return { success: true };
    } catch (error) {
      this.logger.error(
        'updateSupportTicket failed',
        (error as Error)?.message || error,
      );
      // envelope: intentional 200 — graceful degradation when the optional
      // support_tickets table is absent (SG-29/BDB-12 reviewed).
      return { success: false, error: 'Support tickets table not available' };
    }
  }
}
