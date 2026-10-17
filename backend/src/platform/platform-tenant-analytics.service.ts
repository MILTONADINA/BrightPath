import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { assertMaterializationWithinLimit } from '../common/materialization-limit.helper';
import { PlatformRevenueFxService } from './platform-revenue-fx.service';
import { emptyConvertedRevenue } from './platform-revenue-currency.helper';
import { fixedMoney } from './revenue-math.util';

/**
 * Platform-admin cross-tenant analytics. Powers the Tenant Analytics Comparison
 * and Institution-Level Manager pages, whose portal fetch functions previously
 * existed only as test mocks (the pages always rendered "Failed to load").
 *
 * All figures are computed from real rows with grouped aggregates (no N+1, no
 * fabricated demo data); a tenant with no rows reports honest zeros.
 */
@Injectable()
export class PlatformTenantAnalyticsService {
  constructor(
    private prisma: PrismaService,
    private readonly fx: PlatformRevenueFxService,
  ) {}

  /**
   * One row per tenant: enrolment, staff, collected revenue, and an engagement
   * proxy (share of enrolled students currently active, 0..100).
   *
   * Revenue is converted to ONE reporting currency because this table exists to
   * COMPARE tenants (the page even highlights rows above the average): a raw
   * SUM(payments.amount) put a school that collected 500,000 NGN (~USD 320)
   * level with one that collected 500,000 KES (~USD 3,850), and the portal
   * printed both as "KES 500,000".
   */
  async getTenantAnalyticsComparison() {
    const [tenants, studentGroups, activeGroups, staffGroups, revenueByTenant] =
      await Promise.all([
        this.loadCompleteTenantCatalogue(),
        this.prisma.students.groupBy({
          by: ['tenant_id'],
          where: { deleted_at: null },
          _count: { _all: true },
        }),
        this.prisma.students.groupBy({
          by: ['tenant_id'],
          where: { deleted_at: null, current_status: 'active' },
          _count: { _all: true },
        }),
        this.prisma.staff.groupBy({
          by: ['tenant_id'],
          where: { deleted_at: null },
          _count: { _all: true },
        }),
        // deleted_at: null matches every sibling revenue query — a soft-deleted
        // (reversed) payment must not keep counting as collected revenue.
        this.fx.paymentRevenueByTenant({
          status: 'completed',
          deleted_at: null,
        }),
      ]);

    const studentBy = new Map(
      studentGroups.map((g) => [g.tenant_id, g._count._all]),
    );
    const activeBy = new Map(
      activeGroups.map((g) => [g.tenant_id, g._count._all]),
    );
    const staffBy = new Map(
      staffGroups.map((g) => [g.tenant_id, g._count._all]),
    );

    return tenants.map((t) => {
      const students = studentBy.get(t.id) ?? 0;
      const active = activeBy.get(t.id) ?? 0;
      const engagement =
        students > 0 ? Math.round((active / students) * 100) : 0;
      const revenue = revenueByTenant.get(t.id) ?? emptyConvertedRevenue();
      return {
        id: t.id,
        name: t.name,
        level: t.type,
        students,
        staff: staffBy.get(t.id) ?? 0,
        revenue: revenue.revenue,
        revenueCurrency: revenue.currency,
        revenueByCurrency: revenue.byCurrency,
        revenueUnconvertedCurrencies: revenue.unconvertedCurrencies,
        engagement,
      };
    });
  }

  private async loadCompleteTenantCatalogue() {
    const tenants: Array<{ id: string; name: string; type: string }> = [];
    let cursor: string | undefined;

    for (;;) {
      const page = await this.prisma.tenants.findMany({
        // prisma-scan-allow-unbounded: the stable 100-row cursor is exhausted.
        // INV-TRUTH-004: comparison aggregates are one row per tenant, so a
        // first-page cap would silently omit otherwise-complete tenant groups.
        orderBy: [{ name: 'asc' }, { id: 'asc' }],
        select: { id: true, name: true, type: true },
        take: 100,
        ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
      });
      assertMaterializationWithinLimit(
        tenants.length,
        page.length,
        'platform tenant analytics catalogue',
      );
      tenants.push(...page);
      if (page.length < 100) return tenants;
      cursor = page[page.length - 1].id;
    }
  }

  /**
   * Assignable subscription plans from plan_catalog — the ONLY ids the
   * tenant_subscription.plan_id FK accepts. The /platform/plans templates come
   * from plan_definitions, whose ids P2003 on assign and carry no price.
   */
  async getSubscriptionPlanCatalog() {
    const plans = await this.prisma.plan_catalog.findMany({
      where: { is_active: true },
      orderBy: { monthly_price_cents: 'asc' },
      take: 100,
    });
    return plans.map((p) => ({
      id: p.id,
      name: p.display_name || p.name,
      price: fixedMoney(
        new Prisma.Decimal(p.monthly_price_cents ?? 0).div(100),
      ),
      billing_period: 'monthly',
      is_active: p.is_active ?? true,
    }));
  }

  /** Tenant count keyed by institution level (tenants.type). */
  async getTenantCountsByLevel(): Promise<Record<string, number>> {
    const groups = await this.prisma.tenants.groupBy({
      by: ['type'],
      _count: { _all: true },
    });
    const counts: Record<string, number> = {};
    for (const g of groups) {
      if (g.type) counts[g.type] = g._count._all;
    }
    return counts;
  }
}
