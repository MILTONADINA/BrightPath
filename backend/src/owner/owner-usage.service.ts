import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

/** GET /owner/plan-code response — the tenant's subscription plan code. */
export interface PlanCodeResult {
  planCode: string | null;
}

/** GET /owner/usage/latest response — the latest usage snapshot. */
export interface UsageSnapshotResult {
  student_count: number;
  storage_gb: number;
}

/**
 * Owner-level plan-code and latest-usage reads for the network usage card.
 * Split out of OwnerBillingService to keep both services under the 200-line
 * god-file limit. The tenant is always resolved from the JWT subject via
 * profiles.tenant_id; no tenant context returns an honest empty/zero result.
 */
@Injectable()
export class OwnerUsageService {
  constructor(private readonly prisma: PrismaService) {}

  private async tenant(userId: string): Promise<string | null> {
    const u = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    return u?.tenant_id ?? null;
  }

  /**
   * The tenant's subscription plan code. Preferred source is the tier of the
   * tenant's active plan_instance's plan_definition; if no active instance (or
   * no linked definition) exists it falls back to tenants.subscription_tier.
   * No tenant context → { planCode: null } (never fabricated).
   */
  async planCode(userId: string): Promise<PlanCodeResult> {
    const tenantId = await this.tenant(userId);
    if (!tenantId) return { planCode: null };

    const instance = await this.prisma.plan_instances.findFirst({
      where: { tenant_id: tenantId, status: 'active' },
      orderBy: { created_at: 'desc' },
      select: { plan_definition_id: true },
    });
    if (instance?.plan_definition_id) {
      const def = await this.prisma.plan_definitions.findUnique({
        where: { id: instance.plan_definition_id },
        select: { tier: true },
      });
      if (def?.tier) return { planCode: def.tier };
    }

    const tenant = await this.prisma.tenants.findUnique({
      where: { id: tenantId },
      select: { subscription_tier: true },
    });
    return { planCode: tenant?.subscription_tier ?? null };
  }

  /**
   * Latest usage snapshot for the owner tenant. student_count is the live count
   * of active, non-deleted students. storage_gb is reported as 0 until a
   * storage-accounting table exists — there is no column to derive it from, so
   * it is returned honestly as zero rather than fabricated.
   */
  async latestUsage(userId: string): Promise<UsageSnapshotResult> {
    const tenantId = await this.tenant(userId);
    if (!tenantId) return { student_count: 0, storage_gb: 0 };

    const studentCount = await this.prisma.students.count({
      where: {
        tenant_id: tenantId,
        deleted_at: null,
        current_status: 'active',
      },
    });
    return { student_count: studentCount, storage_gb: 0 };
  }
}
