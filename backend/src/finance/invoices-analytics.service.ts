import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { OUTSTANDING_INVOICE_STATUSES } from './invoice-status';
import { n, round2 } from './finance-analytics.util';
import { resolveTenantCurrency } from '../financial/financial-currency.helper';
import { sameCurrencyWhere } from './reconciliation-currency';
import { sumInvoiceTotalForStudent } from './student-invoice-total.helper';
import { invoiceCollectionByGrade } from './invoice-collection-by-grade.helper';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { invoiceOrganizationWhere } from './finance-organization-scope.helper';
import {
  loadTermFinancialReport,
  type TermReportPageRequest,
} from './term-financial-report.helper';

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
      totalRevenue: 0,
      totalPending: 0,
      paidCount: 0,
      pendingCount: 0,
      overdueCount: 0,
      totalOutstanding: 0,
      currency: null as string | null,
    };
    if (!user?.tenant_id) return empty;
    const currency = await resolveTenantCurrency(this.prisma, user.tenant_id);
    // INV-MONEY-003: invoices.currency is per row. Both sums and their counts
    // must describe one resolved denomination, never a KES+USD scalar.
    const base = {
      tenant_id: user.tenant_id,
      deleted_at: null,
      ...invoiceOrganizationWhere(actorScope),
      ...sameCurrencyWhere(currency),
    };

    const [collected, outstanding, paidCount, pendingCount, overdueCount] =
      await Promise.all([
        this.prisma.invoices.aggregate({
          where: base,
          _sum: { amount_paid: true },
        }),
        // `balance` is a NULL-heavy generated column — derive from total - paid.
        this.prisma.invoices.aggregate({
          where: { ...base, status: { in: OUTSTANDING_INVOICE_STATUSES } },
          _sum: { total_amount: true, amount_paid: true },
        }),
        this.prisma.invoices.count({ where: { ...base, status: 'paid' } }),
        this.prisma.invoices.count({
          where: { ...base, status: { in: ['pending', 'partial'] } },
        }),
        this.prisma.invoices.count({ where: { ...base, status: 'overdue' } }),
      ]);
    const os = outstanding._sum;
    const totalOutstanding = round2(n(os.total_amount) - n(os.amount_paid));
    return {
      totalRevenue: round2(n(collected._sum.amount_paid)),
      totalPending: totalOutstanding,
      paidCount,
      pendingCount,
      overdueCount,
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
  async sumTotalForStudent(userId: string, studentId: string): Promise<number> {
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
