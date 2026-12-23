import { Prisma } from '@prisma/client';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { tenantLocalMonthBounds } from '../common/tenant-timezone.util';
import { resolveTenantCurrency } from '../financial/financial-currency.helper';
import { organizationIdScopeSql } from './finance-organization-scope.helper';
import type { PrismaService } from '../prisma/prisma.service';
import { procurementOrganizationWhere } from './procurement-organization-scope.helper';
import { PROCUREMENT_UNIT_KEY } from './procurement-applied-schema.helper';
import { usageCounterNumber } from './usage-counter-value.helper';
import {
  addGovernedSpend,
  governedInForce,
} from './procurement-governance-read.helper';

export interface ProcurementMoneyBucket {
  currency: string;
  /** Exact major-unit decimal text. */
  amount: string;
}

export interface ProcurementAnalytics {
  /** Current tenant setting, used only to label a new requisition input. */
  creationCurrency: string | null;
  monthlySpendByCurrency: ProcurementMoneyBucket[];
  /** Legacy rows have no recoverable historical unit and are never relabelled. */
  unmeasuredMonthlyOrders: number;
  avgApprovalDays: number | null;
  topCategory: { category: string; count: number; percentage: number } | null;
  totalRequisitions: number;
}

export interface ProcurementStats extends ProcurementAnalytics {
  pendingRequisitions: number;
  approvedRequisitions: number;
  activePOs: number;
  suppliers: number;
}

export const EMPTY_PROCUREMENT_STATS: ProcurementStats = {
  pendingRequisitions: 0,
  approvedRequisitions: 0,
  activePOs: 0,
  suppliers: 0,
  creationCurrency: null,
  monthlySpendByCurrency: [],
  unmeasuredMonthlyOrders: 0,
  avgApprovalDays: null,
  topCategory: null,
  totalRequisitions: 0,
};

export async function procurementStats(
  prisma: PrismaService,
  tenantId: string,
  scope?: ActorOrganizationScope,
): Promise<ProcurementStats> {
  const organization = procurementOrganizationWhere(scope);
  const [pending, approved, activePOs, suppliers, analytics] =
    await Promise.all([
      prisma.purchase_requisitions.count({
        where: { tenant_id: tenantId, status: 'pending', ...organization },
      }),
      prisma.purchase_requisitions.count({
        where: { tenant_id: tenantId, status: 'approved', ...organization },
      }),
      prisma.purchase_orders.count({
        where: {
          tenant_id: tenantId,
          status: { in: ['pending', 'processing'] },
          ...organization,
        },
      }),
      prisma.suppliers.count({
        where: { tenant_id: tenantId, is_active: true, ...organization },
      }),
      procurementAnalytics(prisma, tenantId, scope),
    ]);
  // FR-033: published records in force count beside the rows held before.
  const [governedOrders, governedSuppliers] = await Promise.all([
    governedInForce(prisma, tenantId, scope, 'PURCHASE_ORDER'),
    governedInForce(prisma, tenantId, scope, 'SUPPLIER'),
  ]);
  return {
    pendingRequisitions: pending,
    approvedRequisitions: approved,
    activePOs: activePOs + governedOrders.length,
    suppliers: suppliers + governedSuppliers.length,
    ...analytics,
  };
}

type SpendRow = {
  unit_code: string | null;
  amount: unknown;
  row_count: unknown;
};

export async function procurementAnalytics(
  prisma: PrismaService,
  tenantId: string,
  scope?: ActorOrganizationScope,
  now: Date = new Date(),
): Promise<ProcurementAnalytics> {
  const organization = procurementOrganizationWhere(scope);
  const { monthStart, nextMonthStart } = await tenantLocalMonthBounds(
    prisma,
    tenantId,
    now,
  );
  const [creationCurrency, spendRows, approval, categories, total] =
    await Promise.all([
      resolveTenantCurrency(prisma, tenantId),
      prisma.$queryRaw<SpendRow[]>(Prisma.sql`
        SELECT to_jsonb(po)->>${PROCUREMENT_UNIT_KEY} AS unit_code,
               SUM(po.total_amount)::text AS amount,
               COUNT(*)::bigint AS row_count
        FROM purchase_orders po
        WHERE po.tenant_id = ${tenantId}::uuid
          AND po.status <> 'cancelled'
          AND po.order_date >= ${monthStart}
          AND po.order_date < ${nextMonthStart}
          ${organizationIdScopeSql(Prisma.sql`po.organization_id`, scope)}
        GROUP BY 1
        ORDER BY 1 NULLS LAST
      `),
      prisma.$queryRaw<Array<{ days: unknown }>>(Prisma.sql`
        SELECT AVG(EXTRACT(EPOCH FROM (approved_at - created_at)) / 86400) AS days
        FROM purchase_requisitions
        WHERE tenant_id = ${tenantId}::uuid
          AND approved_at IS NOT NULL
          AND created_at IS NOT NULL
          ${organizationIdScopeSql(Prisma.sql`organization_id`, scope)}
      `),
      prisma.purchase_requisitions.groupBy({
        by: ['category'],
        where: { tenant_id: tenantId, ...organization },
        _count: { _all: true },
      }),
      prisma.purchase_requisitions.count({
        where: { tenant_id: tenantId, ...organization },
      }),
    ]);

  const governedOrders = await governedInForce(
    prisma,
    tenantId,
    scope,
    'PURCHASE_ORDER',
    now,
  );
  const ranked = [...categories].sort(
    (a, b) => b._count._all - a._count._all,
  )[0];
  const rawDays = approval[0]?.days;
  const legacy = spendRows.find((row) => row.unit_code === null);

  return {
    creationCurrency,
    monthlySpendByCurrency: addGovernedSpend(
      spendRows
        .filter(
          (row): row is SpendRow & { unit_code: string } => !!row.unit_code,
        )
        .map((row) => ({
          currency: row.unit_code,
          amount: new Prisma.Decimal(
            row.amount as Prisma.Decimal.Value,
          ).toFixed(2),
        })),
      governedOrders,
      monthStart,
      nextMonthStart,
    ),
    unmeasuredMonthlyOrders: usageCounterNumber(legacy?.row_count ?? 0n),
    avgApprovalDays:
      rawDays === null || rawDays === undefined
        ? null
        : Math.round(Number(rawDays) * 10) / 10, // justified: dimensionless elapsed-day average, never money.
    topCategory:
      ranked && total > 0
        ? {
            category: ranked.category,
            count: ranked._count._all,
            percentage: Math.round((ranked._count._all / total) * 1000) / 10, // justified: dimensionless category share over exact row counts.
          }
        : null,
    totalRequisitions: total,
  };
}
