import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { OUTSTANDING_INVOICE_STATUSES } from './invoice-status';
import { decimal, exactMoney } from './finance-analytics.util';
import { resolveTenantCurrency } from '../financial/financial-currency.helper';
import { sumInvoiceTotalForStudent } from './student-invoice-total.helper';
import { invoiceCollectionByGrade } from './invoice-collection-by-grade.helper';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { invoiceOrganizationSql } from './finance-organization-scope.helper';
import { sameCurrencySql } from './finance-analytics-scope.helper';
import {
  loadTermFinancialReport,
  type TermReportPageRequest,
} from './term-financial-report.helper';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { readFinanceCohortSnapshot } from './finance-relation-integrity-preflight.helper';
import {
  invoiceRecordedAndAllocatedPaidSql,
  invoiceLedgerStatusSql,
} from './invoice-ledger-projection.helper';

/**
 * InvoicesAnalyticsService — analytics queries split from InvoicesQueryService.
 */
@Injectable()
export class InvoicesAnalyticsService {
  constructor(private prisma: PrismaService) {}

  /** Dashboard summary in the portal's FinanceSummaryStats shape. */
  async getSummaryStats(userId: string, actorScope?: ActorOrganizationScope) {
    const user = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    const empty = {
      totalRevenue: '0.00',
      totalPending: '0.00',
      paidCount: 0,
      pendingCount: 0,
      overdueCount: 0,
      totalOutstanding: '0.00',
      currency: null as string | null,
    };
    if (!user?.tenant_id) return empty;
    const tenantId = user.tenant_id;
    const currency = await resolveTenantCurrency(this.prisma, tenantId);
    // INV-MONEY-003: invoices.currency is per row. Both sums and their counts
    // must describe one resolved denomination, never a KES+USD scalar.
    type Row = {
      total_revenue: unknown;
      total_outstanding: unknown;
      paid_count: number;
      pending_count: number;
      overdue_count: number;
    };
    // One statement prevents status counts and money from describing different
    // reconciliation generations. `balance` is NULL-heavy, so derive exactly.
    const rows = await readFinanceCohortSnapshot(
      this.prisma,
      {
        tenantId,
        context: 'Invoice summary analytics',
        actorScope,
        invoiceFilter: Prisma.sql`${sameCurrencySql(
          'integrity_base_invoice',
          currency,
        )}`,
      },
      (tx) =>
        tx.$queryRaw<Row[]>(Prisma.sql`
          SELECT COALESCE(SUM(${invoiceRecordedAndAllocatedPaidSql(Prisma.sql`i`)}), 0) AS total_revenue,
            COALESCE(SUM(i.total_amount - ${invoiceRecordedAndAllocatedPaidSql(Prisma.sql`i`)}) FILTER (
              WHERE i.status IN (${Prisma.join(OUTSTANDING_INVOICE_STATUSES)})
            ), 0) AS total_outstanding,
            COUNT(*) FILTER (WHERE ${invoiceLedgerStatusSql(Prisma.sql`i`)} = 'paid')::int AS paid_count,
            COUNT(*) FILTER (WHERE ${invoiceLedgerStatusSql(Prisma.sql`i`)} IN ('pending', 'partial'))::int AS pending_count,
            COUNT(*) FILTER (WHERE ${invoiceLedgerStatusSql(Prisma.sql`i`)} = 'overdue')::int AS overdue_count
          FROM invoices i
          WHERE i.tenant_id = ${tenantId}::uuid
            AND i.deleted_at IS NULL
            ${sameCurrencySql('i', currency)}
            ${invoiceOrganizationSql(actorScope, tenantId)}
        `),
    );
    const row = rows[0];
    const revenue = decimal(row?.total_revenue);
    const outstanding = decimal(row?.total_outstanding);
    if (revenue.isNegative() || outstanding.isNegative()) {
      throw new DomainException(
        ErrorCode.INTERNAL_ERROR,
        'Invoice summary ledger is internally inconsistent',
      );
    }
    const totalOutstanding = exactMoney(outstanding);
    return {
      totalRevenue: exactMoney(revenue),
      totalPending: totalOutstanding,
      paidCount: row?.paid_count ?? 0,
      pendingCount: row?.pending_count ?? 0,
      overdueCount: row?.overdue_count ?? 0,
      totalOutstanding,
      currency,
    };
  }

  /** Financial report for a term in the portal's FinancialReportByTerm shape. */
  async getReportByTerm(
    userId: string,
    termId: string,
    actorScope?: ActorOrganizationScope,
    request?: TermReportPageRequest,
  ) {
    return loadTermFinancialReport(
      this.prisma,
      userId,
      termId,
      actorScope,
      request,
    );
  }

  /**
   * R62: unbounded tenant+student sum of invoice totals (not a reduce over the
   * 100-row display array) so >100-invoice students don't understate owed.
   */
  async sumTotalForStudent(userId: string, studentId: string): Promise<string> {
    // Keep the instance method so subclass/test-double dispatch is unchanged;
    // only its query implementation lives in the cap-exempt helper.
    return sumInvoiceTotalForStudent(this.prisma, userId, studentId);
  }

  async getCollectionByGrade(
    userId: string,
    actorScope?: ActorOrganizationScope,
  ) {
    return invoiceCollectionByGrade(this.prisma, userId, actorScope);
  }
}
