import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

const n = (v: unknown) => Number(v ?? 0);

/**
 * Global subscription catalog (plans + addons — no tenant scope) and the
 * platform-admin tenant list. Plans/addons are readable by any authenticated
 * user; the tenant list is gated to PLATFORM_ADMIN at the controller.
 */
@Injectable()
export class FinanceSubscriptionCatalogService {
  constructor(private readonly prisma: PrismaService) {}

  async listPlans() {
    const rows = await this.prisma.subscription_plans.findMany({
      where: { is_active: true },
      take: 200,
      orderBy: { price_monthly: 'asc' },
    });
    return rows.map((p) => ({
      id: p.id,
      name: p.name,
      code: p.code,
      description: p.description ?? undefined,
      tier: p.tier,
      price_monthly: n(p.price_monthly),
      price_annually: n(p.price_annually),
      max_students: p.max_students ?? undefined,
      max_staff: p.max_staff ?? undefined,
    }));
  }

  async listAddons() {
    const rows = await this.prisma.subscription_addons.findMany({
      where: { is_active: true },
      take: 200,
      orderBy: { price_monthly: 'asc' },
    });
    return rows.map((a) => ({
      id: a.id,
      name: a.name,
      description: a.description ?? undefined,
      addon_type: a.unit_type ?? undefined,
      price: n(a.price_monthly),
      billing_cycle: 'monthly' as const,
    }));
  }

  /** PLATFORM_ADMIN: every tenant (TenantSummary[]). */
  async listTenants() {
    const rows = await this.prisma.tenants.findMany({
      take: 1000,
      orderBy: { created_at: 'desc' },
      select: {
        id: true,
        name: true,
        status: true,
        subscription_tier: true,
        created_at: true,
      },
    });
    return rows.map((t) => ({
      id: t.id,
      name: t.name,
      plan: t.subscription_tier ?? undefined,
      status: t.status,
      created_at: t.created_at,
    }));
  }
}
