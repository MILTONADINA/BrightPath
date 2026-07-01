import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { ENROLLED_STATUSES } from '../students/enrollment-status';
import { OUTSTANDING_INVOICE_STATUSES } from './invoice-status';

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
    };
    if (!user?.tenant_id) return empty;
    const base = { tenant_id: user.tenant_id, deleted_at: null };

    const [collected, outstanding, paidCount, pendingCount, overdueCount] =
      await Promise.all([
        this.prisma.invoices.aggregate({
          where: base,
          _sum: { amount_paid: true },
        }),
        // `balance` is a generated column that is NULL on many rows, so it
        // can't be summed reliably — derive outstanding from total - paid.
        this.prisma.invoices.aggregate({
          where: { ...base, status: { in: OUTSTANDING_INVOICE_STATUSES } },
          _sum: { total_amount: true, amount_paid: true },
        }),
        this.prisma.invoices.count({ where: { ...base, status: 'paid' } }),
        this.prisma.invoices.count({ where: { ...base, status: 'pending' } }),
        this.prisma.invoices.count({ where: { ...base, status: 'overdue' } }),
      ]);
    const totalOutstanding =
      Number(outstanding._sum.total_amount ?? 0) -
      Number(outstanding._sum.amount_paid ?? 0);
    return {
      totalRevenue: Number(collected._sum.amount_paid ?? 0),
      totalPending: totalOutstanding,
      paidCount,
      pendingCount,
      overdueCount,
      totalOutstanding,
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
          students: {
            select: { first_name: true, last_name: true, admission_number: true },
          },
        },
        take: 2000,
      }),
      // Totals/counts from status-grouped aggregates (unbounded), not a reduce
      // over the take:2000 display array — >2000-invoice terms don't undercount.
      this.prisma.invoices.groupBy({
        by: ['status'],
        where: { tenant_id: user.tenant_id, term_id: termId, deleted_at: null },
        _sum: { total_amount: true, amount_paid: true },
        _count: { _all: true },
      }),
    ]);
    let totalExpected = 0;
    let totalCollected = 0;
    let paidCount = 0;
    let pendingCount = 0;
    let overdueCount = 0;
    for (const g of groups) {
      totalExpected += Number(g._sum.total_amount ?? 0);
      totalCollected += Number(g._sum.amount_paid ?? 0);
      if (g.status === 'paid') paidCount += g._count._all;
      else if (g.status === 'overdue') overdueCount += g._count._all;
      else pendingCount += g._count._all;
    }
    return {
      totalExpected,
      totalCollected,
      totalOutstanding: totalExpected - totalCollected,
      paidCount,
      pendingCount,
      overdueCount,
      invoices: rows.map((inv) => ({
        id: inv.id,
        invoice_number: inv.invoice_number,
        total_amount: Number(inv.total_amount ?? 0),
        amount_paid: Number(inv.amount_paid ?? 0),
        status: inv.status,
        student_name: inv.students
          ? `${inv.students.first_name} ${inv.students.last_name}`
          : '',
        admission_number: inv.students?.admission_number ?? '',
      })),
    };
  }

  /**
   * R62: unbounded tenant+student-scoped sum of invoice totals. The per-student
   * financial summary derives balance from this — NOT a reduce over the 100-row
   * findAll display array — so a student with >100 lifetime invoices does not
   * understate (or negate) the amount owed, while totalPaid is already an
   * unbounded completed-payments aggregate. Mirrors getStats' invoices.aggregate.
   */
  async sumTotalForStudent(userId: string, studentId: string): Promise<number> {
    const user = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    if (!user?.tenant_id) return 0;

    const agg = await this.prisma.invoices.aggregate({
      where: {
        tenant_id: user.tenant_id,
        student_id: studentId,
        deleted_at: null,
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

    // R62-pattern: sum amount_paid over EVERY paid/partial invoice (unbounded),
    // grouped by the student's latest enrolled grade. A bounded `take: 100`
    // findMany silently undercounted collection for any school with >100
    // paid/partial invoices. The grade lives on a relation (invoices ->
    // students -> student_enrollments), so this is a raw LATERAL aggregate
    // rather than a prisma groupBy on a scalar column.
    const rows = await this.prisma.$queryRaw<
      Array<{ grade: string; amount: unknown }>
    >(Prisma.sql`
      SELECT COALESCE(gl.name, 'Unknown') AS grade,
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
      GROUP BY COALESCE(gl.name, 'Unknown')
    `);

    return rows.map((r) => ({ grade: r.grade, amount: Number(r.amount ?? 0) }));
  }
}
