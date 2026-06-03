import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class StatsClassService {
  constructor(private prisma: PrismaService) {}

  async getClassComparisons(userId: string) {
    const profile = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    const tenantId = profile?.tenant_id;
    if (!tenantId) return [];

    const sections = await this.prisma.class_sections.findMany({
      where: { tenant_id: tenantId },
      select: { id: true, name: true },
      take: 100,
    });

    const sectionIds = sections.map((s) => s.id);

    const [allGrades, allEnrollments] = await Promise.all([
      this.prisma.grades.findMany({
        where: { class_section_id: { in: sectionIds }, tenant_id: tenantId },
        select: { class_section_id: true, percentage: true },
        take: 10000,
      }),
      this.prisma.student_enrollments.groupBy({
        by: ['class_section_id'],
        where: { class_section_id: { in: sectionIds }, status: 'enrolled' },
        _count: { student_id: true },
      }),
    ]);

    const gradesBySection = new Map<string, number[]>();
    for (const g of allGrades) {
      const score = Number(g.percentage || 0);
      if (score <= 0) continue;
      if (!gradesBySection.has(g.class_section_id)) {
        gradesBySection.set(g.class_section_id, []);
      }
      gradesBySection.get(g.class_section_id)!.push(score);
    }

    const enrollmentCountBySection = new Map<string, number>();
    for (const e of allEnrollments) {
      enrollmentCountBySection.set(e.class_section_id, e._count.student_id);
    }

    const comparisons = sections.map((section) => {
      const scores = gradesBySection.get(section.id) || [];
      const studentCount = enrollmentCountBySection.get(section.id) || 0;

      const averageScore =
        scores.length > 0
          ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length)
          : 0;
      const passRate =
        scores.length > 0
          ? Math.round(
              (scores.filter((s) => s >= 50).length / scores.length) * 100,
            )
          : 0;

      return {
        classId: section.id,
        className: section.name,
        studentCount,
        averageScore,
        passRate,
        totalGrades: scores.length,
      };
    });

    return comparisons.sort((a, b) => b.averageScore - a.averageScore);
  }
}
