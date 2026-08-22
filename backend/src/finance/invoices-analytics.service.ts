import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { ENROLLED_STATUSES } from '../students/enrollment-status';
import { foldLedgerGroups, toReportRow } from './report-currency.helper';
import { DEFAULT_CURRENCY } from './currency-default';
import { OUTSTANDING_INVOICE_STATUSES } from './invoice-status';
import { n, round2 } from './finance-analytics.util';
import { resolveTenantCurrency } from '../financial/financial-currency.helper';
import { sameCurrencyWhere } from './reconciliation-currency';

/**
 * InvoicesAnalyticsService — analytics queries split from InvoicesQueryService.
 */
@Injectable()
export class InvoicesAnalyticsService {
  constructor(private prisma: PrismaService) {}

  /** Dashboard summary in the portal's FinanceSummaryStats shape. */
  async getSummaryStats(userId: string) {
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
        this.prisma.invoices.count({ where: { ...base, status: 'pending' } }),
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
  async getReportByTerm(userId: string, termId: string) {
    const user = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    const base = {
      totalExpected: 0,
      totalCollected: 0,
      totalOutstanding: 0,
      paidCount: 0,
      pendingCount: 0,
      overdueCount: 0,
      // Same shape as the populated path — an omitted field means guesswork.
      currency: DEFAULT_CURRENCY,
      mixedCurrency: false,
      collectionRate: '0.0',
      invoices: [] as unknown[],
    };
    if (!user?.tenant_id) return base;
    const [rows, groups] = await Promise.all([
      this.prisma.invoices.findMany({
        where: { tenant_id: user.tenant_id, term_id: termId, deleted_at: null },
        select: {
          id: true,
          invoice_number: true,
          total_amount: true,
          amount_paid: true,
          status: true,
          student_id: true,
          due_date: true,
          students: {
            select: {
              first_name: true,
              last_name: true,
              admission_number: true,
            },
          },
        },
        take: 2000,
      }),
      // Status-grouped aggregates (unbounded) — not a reduce over the display array.
      this.prisma.invoices.groupBy({
        // `currency` joins the key so the denomination returns WITH the numbers
        // (and a two-currency term is detectable, not silently summed).
        by: ['status', 'currency'],
        // Exclude non-owing (cancelled/draft/refunded) — else a written-off/
        // not-yet-issued invoice inflates totals + pendingCount (getSummaryStats parity).
        where: {
          tenant_id: user.tenant_id,
          term_id: termId,
          deleted_at: null,
          status: { in: [...OUTSTANDING_INVOICE_STATUSES, 'paid'] },
        },
        _sum: { total_amount: true, amount_paid: true },
        _count: { _all: true },
      }),
    ]);
    const f = foldLedgerGroups(groups);
    return {
      totalExpected: round2(f.totalExpected),
      totalCollected: round2(f.totalCollected),
      totalOutstanding: round2(f.totalExpected - f.totalCollected),
      paidCount: f.paidCount,
      pendingCount: f.pendingCount,
      overdueCount: f.overdueCount,
      // Amounts with no currency made the portal guess USD on a KES ledger;
      // collectionRate was never sent at all and rendered as "undefined%".
      currency: f.currency,
      mixedCurrency: f.mixedCurrency,
      collectionRate: f.collectionRate,
      invoices: rows.map(toReportRow),
    };
  }

  /**
   * R62: unbounded tenant+student sum of invoice totals (not a reduce over the
   * 100-row display array) so >100-invoice students don't understate owed.
   */
  async sumTotalForStudent(userId: string, studentId: string): Promise<number> {
    const user = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    if (!user?.tenant_id) return 0;

    const currency = await resolveTenantCurrency(this.prisma, user.tenant_id);
    const agg = await this.prisma.invoices.aggregate({
      where: {
        tenant_id: user.tenant_id,
        student_id: studentId,
        deleted_at: null,
        // INV-MONEY-003: a student may retain historical plans in another
        // denomination; this scalar is explicitly the tenant's current unit.
        ...sameCurrencyWhere(currency),
      },
      _sum: { total_amount: true },
    });
    return Number(agg._sum.total_amount ?? 0);
  }

  async getCollectionByGrade(userId: string) {
    const user = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    if (!user?.tenant_id) return [];

    // R62: sum amount_paid over EVERY paid/partial invoice (unbounded), grouped by
    // the student's latest enrolled grade (raw LATERAL — grade lives on a relation).
    const rows = await this.prisma.$queryRaw<
      Array<{ grade: string; currency: string; amount: unknown }>
    >(Prisma.sql`
      SELECT COALESCE(gl.name, 'Unknown') AS grade,
             COALESCE(i.currency, ${DEFAULT_CURRENCY}) AS currency,
             COALESCE(SUM(i.amount_paid), 0) AS amount
      FROM invoices i
      LEFT JOIN LATERAL (
        SELECT se.grade_level_id
        FROM student_enrollments se
        WHERE se.student_id = i.student_id
          AND se.tenant_id = i.tenant_id
          AND se.deleted_at IS NULL
          AND se.status = ANY(${ENROLLED_STATUSES})
        ORDER BY se.enrollment_date DESC
        LIMIT 1
      ) e ON true
      LEFT JOIN grade_levels gl
        ON gl.id = e.grade_level_id AND gl.tenant_id = i.tenant_id
      WHERE i.tenant_id = ${user.tenant_id}::uuid
        AND i.deleted_at IS NULL
        AND i.status IN ('paid', 'partial')
      -- INV-MONEY-003: grade alone merged KES and USD into one unitless sum;
      -- normalize legacy NULL to the invoice-column default and group by unit.
      GROUP BY COALESCE(gl.name, 'Unknown'),
               COALESCE(i.currency, ${DEFAULT_CURRENCY})
    `);

    return rows.map((r) => ({ grade: r.grade, currency: r.currency ?? DEFAULT_CURRENCY, amount: Number(r.amount ?? 0) }));
  }
}
