import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { OUTSTANDING_INVOICE_STATUSES } from './invoice-status';
import { resolveTenantCurrency } from '../financial/financial-currency.helper';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { invoiceOrganizationSql } from './finance-organization-scope.helper';
import { sameCurrencySql } from './finance-analytics-scope.helper';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { readFinanceCohortSnapshot } from './finance-relation-integrity-preflight.helper';
import {
  invoiceRecordedAndAllocatedPaidSql,
  invoiceLedgerStatusSql,
} from './invoice-ledger-projection.helper';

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
  totalInvoiced: string;
  totalCollected: string;
  totalPending: string;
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
    totalInvoiced: '0.00',
    totalCollected: '0.00',
    totalPending: '0.00',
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
  const effectiveScope = scope.organizationId
    ? { tenantWide: false, organizationIds: [scope.organizationId] }
    : actorScope;
  type Row = {
    total_invoiced: Prisma.Decimal | string | number | null;
    total_collected: Prisma.Decimal | string | number | null;
    total_invoices: number;
    paid_count: number;
    pending_count: number;
    overdue_count: number;
  };
  // One SQL statement gives every status count and money total one MVCC
  // statement snapshot. Separate autocommit aggregate/count calls could splice
  // a reconciliation's before-money into its after-status in one response.
  const statuses = [...OUTSTANDING_INVOICE_STATUSES, 'paid'];
  const startDate = scope.startDate
    ? new Date(`${scope.startDate}T00:00:00.000Z`)
    : undefined;
  const endDate = scope.endDate
    ? new Date(`${scope.endDate}T00:00:00.000Z`)
    : undefined;
  const rows = await readFinanceCohortSnapshot(
    prisma,
    {
      tenantId,
      context: 'Invoice statistics',
      actorScope: effectiveScope,
      invoiceFilter: Prisma.sql`
        AND integrity_base_invoice.status IN (${Prisma.join(statuses)})
        ${sameCurrencySql('integrity_base_invoice', currency)}
        ${startDate ? Prisma.sql`AND integrity_base_invoice.issue_date >= ${startDate}` : Prisma.empty}
        ${endDate ? Prisma.sql`AND integrity_base_invoice.issue_date <= ${endDate}` : Prisma.empty}
      `,
    },
    (tx) =>
      tx.$queryRaw<Row[]>(Prisma.sql`
        SELECT
          COALESCE(SUM(i.total_amount), 0) AS total_invoiced,
          COALESCE(SUM(${invoiceRecordedAndAllocatedPaidSql(Prisma.sql`i`)}), 0) AS total_collected,
          COUNT(*)::int AS total_invoices,
          COUNT(*) FILTER (WHERE ${invoiceLedgerStatusSql(Prisma.sql`i`)} = 'paid')::int AS paid_count,
          COUNT(*) FILTER (
            WHERE ${invoiceLedgerStatusSql(Prisma.sql`i`)} IN (${Prisma.join(
              OUTSTANDING_INVOICE_STATUSES.filter(
                (status) => status !== 'overdue',
              ),
            )})
          )::int AS pending_count,
          COUNT(*) FILTER (WHERE ${invoiceLedgerStatusSql(Prisma.sql`i`)} = 'overdue')::int AS overdue_count
        FROM invoices i
        WHERE i.tenant_id = ${tenantId}::uuid
          AND i.deleted_at IS NULL
          AND i.status IN (${Prisma.join(statuses)})
          ${sameCurrencySql('i', currency)}
          ${invoiceOrganizationSql(effectiveScope, tenantId)}
          ${startDate ? Prisma.sql`AND i.issue_date >= ${startDate}` : Prisma.empty}
          ${endDate ? Prisma.sql`AND i.issue_date <= ${endDate}` : Prisma.empty}
      `),
  );
  const row = rows[0];
  const invoiced = toDecimal(row?.total_invoiced);
  const collected = toDecimal(row?.total_collected);
  if (collected.greaterThan(invoiced)) {
    throw new DomainException(
      ErrorCode.INTERNAL_ERROR,
      'Invoice statistics ledger is internally inconsistent',
    );
  }

  return {
    currency,
    totalInvoiced: invoiced.toFixed(2),
    totalCollected: collected.toFixed(2),
    totalPending: invoiced.minus(collected).toFixed(2),
    totalInvoices: row?.total_invoices ?? 0,
    paidCount: row?.paid_count ?? 0,
    pendingCount: row?.pending_count ?? 0,
    overdueCount: row?.overdue_count ?? 0,
  };
}
