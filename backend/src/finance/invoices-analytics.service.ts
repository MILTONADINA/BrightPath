import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

/**
 * InvoicesAnalyticsService — analytics queries split from InvoicesQueryService.
 */
@Injectable()
export class InvoicesAnalyticsService {
  constructor(private prisma: PrismaService) {}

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
