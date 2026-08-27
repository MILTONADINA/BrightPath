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
import { AvgRow, exactMoney, MonthRow } from './finance-analytics.util';
import { readFinanceCohortSnapshot } from './finance-relation-integrity-preflight.helper';

export async function monthlyRevenueQuery(
  prisma: PrismaService,
  scope: AnalyticsScope,
  actorScope?: ActorOrganizationScope,
) {
  const rows = await readFinanceCohortSnapshot(
    prisma,
    {
      tenantId: scope.tenantId,
      context: 'Monthly revenue analytics',
      actorScope,
      paymentFilter: Prisma.sql`
        AND integrity_base_payment.status = 'completed'
        ${sameCurrencySql('integrity_base_payment', scope.currency)}
      `,
    },
    (tx) =>
      tx.$queryRaw<MonthRow[]>(Prisma.sql`
        SELECT to_char(date_trunc('month', p.payment_date), 'YYYY-MM') AS month,
               COALESCE(SUM(${NET_PAYMENT_AMOUNT_SQL}), 0) AS revenue,
               COUNT(DISTINCT p.invoice_id)::int AS invoice_count,
               COUNT(*)::int AS paid_count
        FROM payments p
        WHERE p.tenant_id = ${scope.tenantId}::uuid
          AND p.status = 'completed'
          AND p.deleted_at IS NULL
          ${sameCurrencySql('p', scope.currency)}
          ${paymentOrganizationSql(actorScope, scope.tenantId)}
        GROUP BY 1 ORDER BY 1 DESC LIMIT 12
      `),
  );
  return rows
    .map((row) => ({
      month: row.month,
      currency: scope.currency,
      revenue: exactMoney(row.revenue),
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
  const rows = await readFinanceCohortSnapshot(
    prisma,
    {
      tenantId: scope.tenantId,
      context: 'Average invoice analytics',
      actorScope,
      invoiceFilter: Prisma.sql`${sameCurrencySql(
        'integrity_base_invoice',
        scope.currency,
      )}`,
    },
    (tx) =>
      tx.$queryRaw<AvgRow[]>(Prisma.sql`
        WITH ordered AS (
          SELECT i.total_amount,
                 ROW_NUMBER() OVER (ORDER BY i.total_amount) AS position,
                 COUNT(*) OVER () AS total_invoices
          FROM invoices i
          WHERE i.tenant_id = ${scope.tenantId}::uuid AND i.deleted_at IS NULL
            ${sameCurrencySql('i', scope.currency)}
            ${invoiceOrganizationSql(actorScope, scope.tenantId)}
        )
        SELECT COALESCE(AVG(total_amount), 0) AS average_amount,
               COALESCE(AVG(total_amount) FILTER (
                 WHERE position IN (
                   (total_invoices + 1) / 2,
                   (total_invoices + 2) / 2
                 )
               ), 0) AS median_amount,
               COALESCE(MAX(total_invoices), 0)::int AS total_invoices
        FROM ordered
      `),
  );
  const row = rows[0];
  return {
    currency: scope.currency,
    average_amount: exactMoney(row?.average_amount),
    median_amount: exactMoney(row?.median_amount),
    total_invoices: row?.total_invoices ?? 0,
  };
}
