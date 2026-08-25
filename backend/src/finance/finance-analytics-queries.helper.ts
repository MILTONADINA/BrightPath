import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { NET_PAYMENT_AMOUNT_SQL } from './net-payment-amount-sql.helper';
import {
  AnalyticsScope,
  sameCurrencySql,
} from './finance-analytics-scope.helper';
import {
  invoiceOrganizationSql,
  paymentOrganizationSql,
} from './finance-organization-scope.helper';
import { AvgRow, MonthRow, n, round2 } from './finance-analytics.util';

export async function monthlyRevenueQuery(
  prisma: PrismaService,
  scope: AnalyticsScope,
  actorScope?: ActorOrganizationScope,
) {
  const rows = await prisma.$queryRaw<MonthRow[]>(Prisma.sql`
    SELECT to_char(date_trunc('month', p.payment_date), 'YYYY-MM') AS month,
           COALESCE(SUM(${NET_PAYMENT_AMOUNT_SQL}), 0) AS revenue,
           COUNT(DISTINCT p.invoice_id)::int AS invoice_count,
           COUNT(*)::int AS paid_count
    FROM payments p
    WHERE p.tenant_id = ${scope.tenantId}::uuid
      AND p.status = 'completed'
      AND p.deleted_at IS NULL
      ${sameCurrencySql('p', scope.currency)}
      ${paymentOrganizationSql(actorScope)}
    GROUP BY 1 ORDER BY 1 DESC LIMIT 12
  `);
  return rows
    .map((row) => ({
      month: row.month,
      currency: scope.currency,
      revenue: n(row.revenue),
      invoice_count: row.invoice_count,
      paid_count: row.paid_count,
    }))
    .reverse();
}

export async function averageInvoiceQuery(
  prisma: PrismaService,
  scope: AnalyticsScope,
  actorScope?: ActorOrganizationScope,
) {
  const rows = await prisma.$queryRaw<AvgRow[]>(Prisma.sql`
    SELECT COALESCE(AVG(total_amount), 0) AS average_amount,
           COALESCE(PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY total_amount), 0) AS median_amount,
           COUNT(*)::int AS total_invoices
    FROM invoices i
    WHERE i.tenant_id = ${scope.tenantId}::uuid AND i.deleted_at IS NULL
      ${sameCurrencySql('i', scope.currency)}
      ${invoiceOrganizationSql(actorScope)}
  `);
  const row = rows[0];
  return {
    currency: scope.currency,
    average_amount: round2(row?.average_amount),
    median_amount: round2(row?.median_amount),
    total_invoices: row?.total_invoices ?? 0,
  };
}
