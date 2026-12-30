import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { OUTSTANDING_INVOICE_STATUSES } from './invoice-status';
import {
  decimal,
  exactSubtract,
  exactSum,
  pct,
} from './finance-analytics.util';
import { netCompletedPaymentsByMethodExact } from './net-payment-analytics.helper';
import { sameCurrencyWhere } from './reconciliation-currency';
import {
  AnalyticsScope,
  sameCurrencySql,
} from './finance-analytics-scope.helper';
import { PaymentAnalyticsQueryDto } from './dto/payment-analytics-query.dto';
import { invoiceCalendarDateRange } from './invoice-date-range.helper';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import {
  invoiceOrganizationSql,
  invoiceOrganizationWhere,
} from './finance-organization-scope.helper';
import {
  NET_PAYMENT_ALLOCATION_AMOUNT_SQL,
  PAYMENT_INVOICE_ALLOCATION_JOIN_SQL,
} from './payment-allocation-analytics-sql.helper';
import { readFinanceCohortSnapshot } from './finance-relation-integrity-preflight.helper';
import { invoiceLedgerPaidDelta } from './invoice-ledger-aggregate.helper';

export function dateWindow(range?: PaymentAnalyticsQueryDto) {
  return invoiceCalendarDateRange(range?.from, range?.to);
}

export interface PaymentAnalytics {
  /**
   * ISO-4217 unit every money field below is denominated in; null when the
   * caller has no tenant, because "0 KES" and "no school" are not the same
   * answer and the portal must not label the empty case.
   */
  currency: string | null;
  total_collected: string;
  total_pending: string;
  total_overdue: string;
  collection_rate: number; // justified: a percentage, not money
  avg_payment_time_days: number; // justified: days, not money
  payment_method_breakdown: Array<{
    method: string;
    amount: string;
    count: number;
  }>;
}

export const EMPTY_PAYMENT_ANALYTICS: PaymentAnalytics = {
  currency: null,
  total_collected: '0.00',
  total_pending: '0.00',
  total_overdue: '0.00',
  collection_rate: 0,
  avg_payment_time_days: 0,
  payment_method_breakdown: [],
};

/**
 * /finance/analytics/payments.
 *
 * Every aggregate here is narrowed to ONE currency (see
 * finance-analytics-scope.helper). Before that, the three invoice sums and the
 * settlement-timing average added a tenant's NGN rows to its legacy KES rows
 * and returned a unitless scalar, which PaymentAnalytics.tsx then printed with
 * the tenant's own symbol — a number that is not a quantity of the currency it
 * claims to be. The unit travels back with the payload so the label can never
 * drift from the rows that were actually summed.
 */
export async function computePaymentAnalytics(
  prisma: PrismaService,
  scope: AnalyticsScope,
  range?: PaymentAnalyticsQueryDto,
  actorScope?: ActorOrganizationScope,
): Promise<PaymentAnalytics> {
  const { tenantId, currency } = scope;
  const window = dateWindow(range);
  const base = {
    tenant_id: tenantId,
    deleted_at: null,
    ...sameCurrencyWhere(currency),
    ...invoiceOrganizationWhere(actorScope, tenantId),
    // Invoice side of the window is issue_date: "invoices raised in this
    // period", which is what the dashboard's range picker means.
    ...(window ? { issue_date: window } : {}),
  };
  const allocatedForStatuses = (
    tx: Prisma.TransactionClient,
    statuses: readonly string[],
  ) =>
    invoiceLedgerPaidDelta(
      tx,
      tenantId,
      Prisma.sql`
      AND i.status IN (${Prisma.join(statuses)})
      ${sameCurrencySql('i', currency)}
      ${window?.gte ? Prisma.sql`AND i.issue_date >= ${window.gte}` : Prisma.empty}
      ${window?.lte ? Prisma.sql`AND i.issue_date <= ${window.lte}` : Prisma.empty}
    `,
      actorScope,
    );
  const [
    pending,
    overdue,
    methods,
    timing,
    pendingAllocated,
    overdueAllocated,
  ] = await readFinanceCohortSnapshot(
    prisma,
    {
      tenantId,
      context: 'Payment analytics',
      actorScope,
      invoiceFilter: Prisma.sql`
          ${sameCurrencySql('integrity_base_invoice', currency)}
          ${window?.gte ? Prisma.sql`AND integrity_base_invoice.issue_date >= ${window.gte}` : Prisma.empty}
          ${window?.lte ? Prisma.sql`AND integrity_base_invoice.issue_date <= ${window.lte}` : Prisma.empty}
        `,
      // The invoice proof walks every payment allocation capable of
      // contributing to this exact invoice cohort. A separate all-payment
      // preflight would over-apply beyond the requested issue-date range.
    },
    (tx) =>
      Promise.all([
        tx.invoices.aggregate({
          where: {
            ...base,
            status: { in: OUTSTANDING_INVOICE_STATUSES },
          },
          _sum: { total_amount: true, amount_paid: true },
        }),
        tx.invoices.aggregate({
          where: { ...base, status: 'overdue' },
          _sum: { total_amount: true, amount_paid: true },
        }),
        netCompletedPaymentsByMethodExact(tx, {
          tenantId,
          currency,
          actorScope,
          invoiceCohort: true,
          // This endpoint is an invoice-issue cohort. Totals, counts, methods,
          // obligations and timing therefore all describe the same invoices.
          invoiceIssueDateGte: window?.gte,
          invoiceIssueDateLte: window?.lte,
        }),
        tx.$queryRaw<Array<{ days: unknown }>>(Prisma.sql`
            SELECT COALESCE(
              SUM((p.payment_date - i.issue_date) * (${NET_PAYMENT_ALLOCATION_AMOUNT_SQL}))
                / NULLIF(SUM(${NET_PAYMENT_ALLOCATION_AMOUNT_SQL}), 0),
              0
            ) AS days
            FROM payments p
            ${PAYMENT_INVOICE_ALLOCATION_JOIN_SQL}
            WHERE p.tenant_id = ${tenantId}::uuid AND p.status = 'completed'
              AND p.deleted_at IS NULL AND i.deleted_at IS NULL
              ${sameCurrencySql('p', currency)}
              ${sameCurrencySql('i', currency)}
              ${invoiceOrganizationSql(actorScope, tenantId)}
              ${window?.gte ? Prisma.sql`AND i.issue_date >= ${window.gte}` : Prisma.empty}
              ${window?.lte ? Prisma.sql`AND i.issue_date <= ${window.lte}` : Prisma.empty}
          `),
        allocatedForStatuses(tx, OUTSTANDING_INVOICE_STATUSES),
        allocatedForStatuses(tx, ['overdue']),
      ]),
  );
  const totalCollected = exactSum(methods.map((method) => method.amount));
  const totalPending = exactSubtract(
    pending._sum.total_amount,
    decimal(pending._sum.amount_paid).plus(pendingAllocated),
  );
  const totalOverdue = exactSubtract(
    overdue._sum.total_amount,
    decimal(overdue._sum.amount_paid).plus(overdueAllocated),
  );
  const invoiced = totalCollected.plus(totalPending);
  return {
    currency,
    total_collected: totalCollected.toFixed(2),
    total_pending: totalPending.toFixed(2),
    total_overdue: totalOverdue.toFixed(2),
    collection_rate: pct(totalCollected, invoiced),
    avg_payment_time_days: decimal(timing[0]?.days)
      .toDecimalPlaces(1)
      .toNumber(), // justified: dimensionless elapsed days, never money.
    payment_method_breakdown: methods.map((g) => ({
      method: g.method ?? '',
      amount: g.amount.toFixed(2),
      count: g.count,
    })),
  };
}
