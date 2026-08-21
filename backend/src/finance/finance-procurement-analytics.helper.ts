import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { resolveTenantCurrency } from '../financial/financial-currency.helper';

/**
 * Real procurement analytics.
 *
 * The portal's Procurement → Analytics tab rendered four panels of INVENTED
 * numbers: "Monthly Spending KSh 2,450,000" with a 72%-of-quarterly-budget
 * progress bar, "Average Processing Time 3.2 days", "Top Category Office
 * Supplies — 32% of total purchases", and "Savings Achieved KSh 156,000". All
 * four were literals in the JSX; no request was made and no row was read. A
 * procurement officer reading their own dashboard was being shown a number that
 * had nothing to do with their school.
 *
 * Three of the four are computable from rows the tenant already has, so they
 * are computed here. "Savings achieved" and the budget percentage are not —
 * there is no budget table and no baseline price anywhere in the schema — so
 * they are removed rather than approximated.
 *
 * CURRENCY. Neither `purchase_orders.total_amount` nor
 * `purchase_requisitions.estimated_cost` carries a currency column, so unlike
 * invoices/payments there is no per-row unit to honour: the tenant's configured
 * currency IS the unit, and it is returned so the portal stops hard-coding KES.
 */
export interface ProcurementAnalytics {
  currency: string;
  /** Σ purchase_orders.total_amount ordered in the current calendar month. */
  monthlySpend: number; // justified: display-only, never persisted
  /** Mean days from requisition creation to approval; null if none approved. */
  avgApprovalDays: number | null; // justified: days, not money
  /** Most requested category over all requisitions; null when there are none. */
  topCategory: { category: string; count: number; percentage: number } | null;
  totalRequisitions: number;
}

export interface ProcurementStats extends ProcurementAnalytics {
  pendingRequisitions: number;
  approvedRequisitions: number;
  activePOs: number;
  suppliers: number;
}

/** The no-tenant answer: zeroes for counts, nulls for "we cannot say". */
export const EMPTY_PROCUREMENT_STATS: ProcurementStats = {
  pendingRequisitions: 0,
  approvedRequisitions: 0,
  activePOs: 0,
  suppliers: 0,
  currency: 'KES',
  monthlySpend: 0,
  avgApprovalDays: null,
  topCategory: null,
  totalRequisitions: 0,
};

/** Dashboard counts plus the analytics panels, in one round trip. */
export async function procurementStats(
  prisma: PrismaService,
  tenantId: string,
): Promise<ProcurementStats> {
  const [
    pendingRequisitions,
    approvedRequisitions,
    activePOs,
    suppliers,
    analytics,
  ] = await Promise.all([
    prisma.purchase_requisitions.count({
      where: { tenant_id: tenantId, status: 'pending' },
    }),
    prisma.purchase_requisitions.count({
      where: { tenant_id: tenantId, status: 'approved' },
    }),
    prisma.purchase_orders.count({
      where: { tenant_id: tenantId, status: { in: ['pending', 'processing'] } },
    }),
    prisma.suppliers.count({ where: { tenant_id: tenantId, is_active: true } }),
    procurementAnalytics(prisma, tenantId),
  ]);
  return {
    pendingRequisitions,
    approvedRequisitions,
    activePOs,
    suppliers,
    ...analytics,
  };
}

function startOfCurrentMonthUtc(now: Date): Date {
  return new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1, 0, 0, 0, 0),
  );
}

export async function procurementAnalytics(
  prisma: PrismaService,
  tenantId: string,
  now: Date = new Date(),
): Promise<ProcurementAnalytics> {
  const monthStart = startOfCurrentMonthUtc(now);
  const [currency, spend, approval, categories, totalRequisitions] =
    await Promise.all([
      resolveTenantCurrency(prisma, tenantId),
      prisma.purchase_orders.aggregate({
        where: {
          tenant_id: tenantId,
          status: { not: 'cancelled' },
          order_date: { gte: monthStart },
        },
        _sum: { total_amount: true },
      }),
      prisma.$queryRaw<Array<{ days: unknown }>>(Prisma.sql`
        SELECT AVG(EXTRACT(EPOCH FROM (approved_at - created_at)) / 86400) AS days
        FROM purchase_requisitions
        WHERE tenant_id = ${tenantId}::uuid
          AND approved_at IS NOT NULL
          AND created_at IS NOT NULL
      `),
      prisma.purchase_requisitions.groupBy({
        by: ['category'],
        where: { tenant_id: tenantId },
        _count: { _all: true },
      }),
      prisma.purchase_requisitions.count({ where: { tenant_id: tenantId } }),
    ]);

  const ranked = [...categories].sort(
    (a, b) => b._count._all - a._count._all,
  )[0];
  const rawDays = approval[0]?.days;
  const avgApprovalDays =
    rawDays === null || rawDays === undefined
      ? null
      : Math.round(Number(rawDays) * 10) / 10;

  return {
    currency,
    monthlySpend: new Prisma.Decimal(spend._sum.total_amount ?? 0).toNumber(),
    avgApprovalDays,
    topCategory:
      ranked && totalRequisitions > 0
        ? {
            category: ranked.category,
            count: ranked._count._all,
            percentage:
              Math.round((ranked._count._all / totalRequisitions) * 1000) / 10,
          }
        : null,
    totalRequisitions,
  };
}
