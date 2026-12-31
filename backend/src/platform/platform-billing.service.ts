import { Injectable, Logger } from '@nestjs/common';
import type { plan_entitlements } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { UpsertSubscriptionPlanDto } from './dto/update-tenant.dto';
import { upsertPlatformPlanAggregate } from './platform-plan-catalog-write.helper';
import { listSupportTicketPage } from './platform-support-ticket-page.helper';
import { findSupportTicketTenantId } from './platform-audit-tenant.helper';
import { fixedMoney } from './revenue-math.util';

// Match current_plan_entitlements: later publication wins even when it
// corrects a previously scheduled version with an earlier effective date.
type FeatureVersion = plan_entitlements & {
  effective_at?: Date | null;
  version?: number | null;
};

function currentFeatures(rows: FeatureVersion[], now: Date) {
  const result = new Map<string, FeatureVersion>();
  for (const row of rows) {
    if (row.effective_at && row.effective_at > now) continue;
    const previous = result.get(row.feature_key);
    if (!previous || (row.version ?? 0) > (previous.version ?? 0)) {
      result.set(row.feature_key, row);
    }
  }
  return [...result.values()];
}

@Injectable()
export class PlatformBillingService {
  private readonly logger = new Logger(PlatformBillingService.name);

  constructor(private prisma: PrismaService) {}

  async getAllPlans() {
    const now = new Date();
    const plans = await this.prisma.plan_definitions.findMany({
      // prisma-scan-allow-unbounded: INV-TRUTH-004 requires each platform-owned
      // plan's complete entitlement matrix; the small catalogue owns this set.
      orderBy: { monthly_price: 'asc' },
      include: { plan_entitlements: true },
    });

    return plans.map((plan) => {
      const planEntitlements = currentFeatures(plan.plan_entitlements, now);

      return {
        id: plan.id,
        name: plan.name,
        description: plan.description,
        tier: plan.tier,
        status: 'active',
        version: 1,
        pricing: {
          monthly: fixedMoney(plan.monthly_price),
          annual: fixedMoney(plan.yearly_price),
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

  async upsertSubscriptionPlan(plan: UpsertSubscriptionPlanDto) {
    try {
      const id = await upsertPlatformPlanAggregate(this.prisma, plan);
      return { success: true, id };
    } catch (error) {
      this.logger.error(
        'upsertSubscriptionPlan failed',
        (error as Error)?.message || error,
      );
      return {
        success: false,
        message: 'Subscription plan could not be saved',
      };
    }
  }

  // NO try/catch here on purpose. This used to warn-and-`return []`, but
  // support_tickets is NOT an optional table — it is in the baseline DDL
  // (0_baseline/migration.sql:6541) and RLS-enabled in applied-ddl.sql:8631,
  // so a throw here means a real outage, not a missing feature. A 200 [] made
  // the operator dashboard render "0 open / 0 in progress / 0 resolved" and
  // skipped its own <ErrorState/> branch, i.e. an outage looked like an empty
  // support queue — the single worst thing to fake for the on-call operator.
  // Let it reach the global HttpExceptionFilter as a real 5xx.
  async getSupportTickets(query: {
    status?: string;
    search?: string;
    limit?: number;
    after?: string;
  }) {
    return listSupportTicketPage(this.prisma, query);
  }

  getSupportTicketTenantId(id: string) {
    return findSupportTicketTenantId(this.prisma, id);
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
