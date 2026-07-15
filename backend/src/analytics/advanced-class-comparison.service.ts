import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

// Cross-class performance comparison extracted from
// AdvancedPerformanceService for Q-10. Builds a ranked leaderboard
// of class sections by average grade percentage. Self-contained —
// only PrismaService.

@Injectable()
export class AdvancedClassComparisonService {
  constructor(private prisma: PrismaService) {}

  async getClassPerformanceComparison(userId: string, academicYearId?: string) {
    // Resolve the caller's tenant and scope BOTH queries to it — the route
    // takes a client-supplied academicYearId, so without this filter an admin
    // could read another tenant's class/grade aggregates (cross-tenant leak).
    const profile = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    const tenantId = profile?.tenant_id;
    if (!tenantId) return [];

    const classSections = await this.prisma.class_sections.findMany({
      // is_active:true — keep soft-deleted classes off the performance leaderboard.
      where: {
        academic_year_id: academicYearId,
        tenant_id: tenantId,
        is_active: true,
      },
      select: { id: true, name: true },
      take: 100,
    });
    const sectionIds = classSections.map((cs) => cs.id);

    const allSectionGrades = await this.prisma.grades.findMany({
      where: {
        deleted_at: null,
        tenant_id: tenantId,
        assessments: { class_section_id: { in: sectionIds } },
      },
      include: { assessments: true },
      take: 500,
    });

    const gradesBySection = new Map<string, typeof allSectionGrades>();
    for (const grade of allSectionGrades) {
      const sectionId = grade.assessments?.class_section_id;
      if (!sectionId) continue;
      if (!gradesBySection.has(sectionId)) gradesBySection.set(sectionId, []);
      gradesBySection.get(sectionId)!.push(grade);
    }

    const classPerformance = classSections.map((classSection) => {
      const grades = gradesBySection.get(classSection.id) || [];
      const averagePercentage =
        grades.length > 0
          ? grades.reduce((sum, g) => {
              const score = Number(g.marks_obtained) || 0;
              const totalMarks = Number(g.assessments?.max_marks) || 100;
              return sum + (score / totalMarks) * 100;
            }, 0) / grades.length
          : 0;
      return {
        classId: classSection.id,
        className: classSection.name,
        averagePerformance: averagePercentage,
        studentCount: new Set(grades.map((g) => g.student_id)).size,
        assessmentCount: grades.length,
      };
    });

    return classPerformance.sort(
      (a, b) => b.averagePerformance - a.averagePerformance,
    );
  }
}
