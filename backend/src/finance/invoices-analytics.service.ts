import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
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

  async getCollectionByGrade(userId: string) {
    const user = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    if (!user?.tenant_id) return [];

    const invoices = await this.prisma.invoices.findMany({
      where: {
        tenant_id: user.tenant_id,
        status: { in: ['paid', 'partial'] },
      },
      take: 100,
      include: {
        students: {
          select: {
            student_enrollments: {
              where: { status: 'enrolled' },
              take: 1,
              orderBy: { enrollment_date: 'desc' },
              select: { grade_level_id: true },
            },
          },
        },
      },
    });

    const grades = await this.prisma.grade_levels.findMany({
      where: { tenant_id: user.tenant_id },
      select: { id: true, name: true },
      take: 200,
    });
    const gradeMap = new Map(grades.map((g) => [g.id, g.name]));

    const byGrade: Record<string, number> = {};
    for (const inv of invoices) {
      const enroll = inv.students?.student_enrollments?.[0];
      const gradeId = enroll?.grade_level_id;
      const gradeName = gradeId
        ? gradeMap.get(gradeId) || 'Unknown'
        : 'Unknown';

      byGrade[gradeName] =
        (byGrade[gradeName] || 0) + Number(inv.amount_paid || 0);
    }

    return Object.entries(byGrade).map(([grade, amount]) => ({
      grade,
      amount,
    }));
  }
}
