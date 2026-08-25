import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { OUTSTANDING_INVOICE_STATUSES } from './invoice-status';
import { sameCurrencyWhere } from './reconciliation-currency';
import { resolveTenantCurrency } from '../financial/financial-currency.helper';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { invoiceOrganizationWhere } from './finance-organization-scope.helper';

export interface InvoiceStats {
  /**
   * ISO-4217 unit that EVERY money field below is denominated in — `null` only
   * for the no-tenant empty case, where there is no ledger to denominate.
   *
   * This is part of the contract, not decoration: without it a consumer has to
   * guess a symbol, and a guessed symbol misstates the debt (a KES 15,000
   * balance rendered "$15,000" is a ~130x misstatement).
   */
  currency: string | null;
  // justified: pre-existing wire contract — the money fields are exact
  // @db.Decimal aggregates internally (see toDecimal/minus below) and are
  // narrowed to JSON numbers only at this response boundary, matching the
  // sibling /financial/stats payload (financial-fee-stats.helper).
  totalInvoiced: number;
  totalCollected: number;
  totalPending: number;
  totalInvoices: number;
  paidCount: number;
  pendingCount: number;
  overdueCount: number;
}

export interface InvoiceStatsScope {
  organizationId?: string;
  /** Inclusive invoice issue-date bounds (calendar days). */
  startDate?: string;
  endDate?: string;
}

/** Zero-valued stats for the no-tenant / empty case. */
export function emptyInvoiceStats(): InvoiceStats {
  return {
    currency: null,
    totalInvoiced: 0,
    totalCollected: 0,
    totalPending: 0,
    totalInvoices: 0,
    paidCount: 0,
    pendingCount: 0,
    overdueCount: 0,
  };
}

function toDecimal(
  value: Prisma.Decimal | number | string | null | undefined,
): Prisma.Decimal {
  return value == null ? new Prisma.Decimal(0) : new Prisma.Decimal(value);
}

/**
 * Tenant-scoped invoice summary for the finance dashboard, in ONE currency.
 *
 * CURRENCY SCOPE. `invoices.currency` is per row and BrightPath tenants span
 * 54 markets, so a tenant can hold KES, NGN and USD invoices at once. Σ-ing
 * those rows produced a scalar with no valid monetary unit — "200" from a
 * KES 100 row plus a USD 100 row — which the portal then labelled with a
 * currency symbol. The aggregate is therefore restricted to the tenant's
 * configured reporting currency (`tenants.currency`, KES fallback), and that
 * unit is returned as `currency` so the caller labels it truthfully rather
 * than guessing. Legacy NULL-currency rows count as KES only, because that is
 * the invoices column default — see reconciliation-currency.sameCurrencyWhere.
 * This mirrors the sibling /financial/stats aggregate
 * (financial-fee-stats.helper.feeStatsForTenant); the two dashboards must not
 * disagree about which rows are in scope.
 *
 * The COUNTS carry the same filter on purpose: "25 invoices" printed beside
 * "KSh 100,000 invoiced" has to describe the same population, or the card row
 * is internally inconsistent again.
 *
 * STATUS SCOPE. The Σ/Count aggregate EXCLUDES non-owing statuses (cancelled /
 * refunded / draft): a written-off or not-yet-issued invoice keeps total_amount
 * intact with amount_paid 0, so counting it would inflate totalInvoiced +
 * totalPending and contradict every sibling balance view
 * (finance-students.getStatement, invoices-analytics.getReportByTerm /
 * getSummaryStats). Real invoices = [...OUTSTANDING_INVOICE_STATUSES, 'paid'] =
 * pending/partial/overdue/paid.
 */
export async function computeInvoiceStats(
  prisma: PrismaService,
  tenantId: string,
  scope: InvoiceStatsScope = {},
  actorScope?: ActorOrganizationScope,
): Promise<InvoiceStats> {
  const currency = await resolveTenantCurrency(prisma, tenantId);
  const currencyWhere = sameCurrencyWhere(currency);
  const issueDate = {
    ...(scope.startDate
      ? { gte: new Date(`${scope.startDate}T00:00:00.000Z`) }
      : {}),
    ...(scope.endDate
      ? { lte: new Date(`${scope.endDate}T00:00:00.000Z`) }
      : {}),
  };
  const reportWhere: Prisma.invoicesWhereInput = {
    ...invoiceOrganizationWhere(
      scope.organizationId
        ? { tenantWide: false, organizationIds: [scope.organizationId] }
        : actorScope,
    ),
    ...(Object.keys(issueDate).length ? { issue_date: issueDate } : {}),
  };

  const realInvoiceWhere: Prisma.invoicesWhereInput = {
    tenant_id: tenantId,
    deleted_at: null,
    status: { in: [...OUTSTANDING_INVOICE_STATUSES, 'paid'] },
    ...reportWhere,
    ...currencyWhere,
  };

  const aggregations = await prisma.invoices.aggregate({
    where: realInvoiceWhere,
    _sum: { total_amount: true, amount_paid: true },
    _count: { id: true },
  });

  const paidCount = await prisma.invoices.count({
    where: {
      tenant_id: tenantId,
      deleted_at: null,
      status: 'paid',
      ...reportWhere,
      ...currencyWhere,
    },
  });

  const pendingCount = await prisma.invoices.count({
    where: {
      tenant_id: tenantId,
      deleted_at: null,
      // Pending card = issued obligations not yet overdue. Derive it from the
      // canonical owing cohort so partial invoices count and drafts never do;
      // overdue has its own count below and must not be double-classified.
      status: {
        in: OUTSTANDING_INVOICE_STATUSES.filter(
          (status) => status !== 'overdue',
        ),
      },
      ...reportWhere,
      ...currencyWhere,
    },
  });

  const overdueCount = await prisma.invoices.count({
    where: {
      tenant_id: tenantId,
      deleted_at: null,
      status: 'overdue',
      ...reportWhere,
      ...currencyWhere,
    },
  });

  // Decimal subtraction, not float: Number(0.30) - Number(0.20) yields
  // 0.09999999999999998, leaking a visibly wrong outstanding amount even though
  // both database aggregates are exact @db.Decimal sums.
  const invoiced = toDecimal(aggregations._sum.total_amount);
  const collected = toDecimal(aggregations._sum.amount_paid);

  return {
    currency,
    totalInvoiced: invoiced.toNumber(),
    totalCollected: collected.toNumber(),
    totalPending: invoiced.minus(collected).toNumber(),
    totalInvoices: aggregations._count.id || 0,
    paidCount,
    pendingCount,
    overdueCount,
  };
}
