/** Shared exact-decimal arithmetic + raw-row types for finance analytics. */
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { OUTSTANDING_INVOICE_STATUSES } from './invoice-status';
import { sameCurrencyWhere } from './reconciliation-currency';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { invoiceOrganizationWhere } from './finance-organization-scope.helper';
import { readFinanceCohortSnapshot } from './finance-relation-integrity-preflight.helper';
import { sameCurrencySql } from './finance-analytics-scope.helper';
import { invoiceLedgerPaidDelta } from './invoice-ledger-aggregate.helper';

/** Strict database-decimal decoder; null aggregate means exact zero. */
export const decimal = (value: unknown): Prisma.Decimal => {
  if (value === null || value === undefined) return new Prisma.Decimal(0);
  if (
    !(value instanceof Prisma.Decimal) &&
    typeof value !== 'string' &&
    typeof value !== 'number' &&
    typeof value !== 'bigint'
  ) {
    throw new Error('Finance analytics contains malformed numeric data');
  }
  if (typeof value === 'string' && value.trim() === '') {
    throw new Error('Finance analytics contains malformed numeric data');
  }
  if (typeof value === 'number' && !Number.isFinite(value)) {
    throw new Error('Finance analytics contains malformed numeric data');
  }
  try {
    const exact =
      value instanceof Prisma.Decimal
        ? value
        : new Prisma.Decimal(
            typeof value === 'bigint' ? value.toString() : value,
          );
    if (!exact.isFinite()) throw new Error();
    return exact;
  } catch {
    throw new Error('Finance analytics contains malformed numeric data');
  }
};
/** Exact fixed-decimal finance API representation; never crosses JSON as float. */
export const exactMoney = (value: unknown): string =>
  decimal(value).toDecimalPlaces(2).toFixed(2);
export const exactSum = (values: readonly unknown[]): Prisma.Decimal =>
  values.reduce<Prisma.Decimal>(
    (sum, value) => sum.plus(decimal(value)),
    decimal(0),
  );
export const exactSubtract = (left: unknown, right: unknown): Prisma.Decimal =>
  decimal(left).minus(decimal(right));
export const pct = (numerator: unknown, denominator: unknown): number => {
  const den = decimal(denominator);
  return den.isZero()
    ? 0
    : decimal(numerator)
        .dividedBy(den)
        .times(100)
        .toDecimalPlaces(2)
        .toNumber(); // justified: dimensionless percentage after exact Decimal division, never money.
};

/**
 * Collection rate — collected / invoiced over REAL invoices only.
 *
 * The denominator counts only [...OUTSTANDING_INVOICE_STATUSES, 'paid'] =
 * pending/partial/overdue/paid. Excluding draft/cancelled/refunded (which keep
 * total_amount>0 with amount_paid=0) stops them inflating total_invoiced and
 * UNDERSTATING the rate — mirrors invoice-stats.helper.computeInvoiceStats and
 * the sibling paymentAnalytics so every collection view agrees.
 *
 * `currency` narrows the aggregate to one denomination: a tenant that switched
 * units holds legacy KES/NULL rows alongside new ones, and a ratio taken over
 * both is collected-in-mixed-units over invoiced-in-mixed-units — a number with
 * no meaning, presented as a percentage of debt recovered.
 */
export async function computeCollectionRate(
  prisma: PrismaService,
  tenantId: string,
  currency: string,
  actorScope?: ActorOrganizationScope,
) {
  const statuses = [...OUTSTANDING_INVOICE_STATUSES, 'paid'];
  const agg = await readFinanceCohortSnapshot(
    prisma,
    {
      tenantId,
      context: 'Collection-rate analytics',
      actorScope,
      invoiceFilter: Prisma.sql`
        AND integrity_base_invoice.status IN (${Prisma.join(statuses)})
        ${sameCurrencySql('integrity_base_invoice', currency)}
      `,
    },
    async (tx) => {
      const aggregate = await tx.invoices.aggregate({
        where: {
          tenant_id: tenantId,
          deleted_at: null,
          status: { in: statuses },
          ...invoiceOrganizationWhere(actorScope, tenantId),
          ...sameCurrencyWhere(currency),
        },
        _sum: { total_amount: true, amount_paid: true },
      });
      const allocated = await invoiceLedgerPaidDelta(
        tx,
        tenantId,
        Prisma.sql`AND i.status IN (${Prisma.join(statuses)}) ${sameCurrencySql('i', currency)}`,
        actorScope,
      );
      return {
        _sum: {
          ...aggregate._sum,
          amount_paid: decimal(aggregate._sum.amount_paid).plus(allocated),
        },
      };
    },
  );
  const totalInvoiced = decimal(agg._sum.total_amount);
  const totalCollected = decimal(agg._sum.amount_paid);
  return {
    collection_rate: pct(totalCollected, totalInvoiced),
    total_invoiced: exactMoney(totalInvoiced),
    total_collected: exactMoney(totalCollected),
  };
}

export type MonthRow = {
  month: string;
  revenue: unknown;
  invoice_count: number;
  paid_count: number;
};
export type AvgRow = {
  average_amount: unknown;
  median_amount: unknown;
  total_invoices: number;
};
export type Breakdown = Array<{
  method: string;
  amount: string;
  count: number;
}>;
