import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { ENROLLED_STATUSES } from '../students/enrollment-status';
import {
  createdAtCursorArgs,
  type CreatedAtCursor,
} from '../common/keyset-pagination.helper';
import { assertMaterializationWithinLimit } from '../common/materialization-limit.helper';
import { AnalyticsAccessContext } from './analytics-access-scope.helper';

@Injectable()
export class StatsClassService {
  constructor(private prisma: PrismaService) {}

  async getClassComparisons(userId: string, context?: AnalyticsAccessContext) {
    const profile = context
      ? null
      : await this.prisma.profiles.findUnique({
          where: { id: userId },
          select: { tenant_id: true },
        });
    const tenantId = context?.tenantId ?? profile?.tenant_id;
    if (!tenantId) return [];
    const organizationIds = context?.organizationScope.organizationIds ?? [];
    const organizationWhere = context
      ? context.organizationScope.tenantWide
        ? {}
        : {
            OR: [
              { classes: { organization_id: { in: organizationIds } } },
              { programs: { organization_id: { in: organizationIds } } },
            ],
          }
      : {};

    const sections: Array<{ id: string; name: string }> = [];
    let sectionCursor: CreatedAtCursor | null = null;
    for (;;) {
      const page: Array<{ id: string; name: string }> =
        await this.prisma.class_sections.findMany({
          // INV-TRUTH-004: average score is computed after this read; exhaust the
          // stable candidate set so a later page can still lead the ranking.
          where: {
            tenant_id: tenantId,
            is_active: true,
            ...organizationWhere,
          },
          select: { id: true, name: true },
          orderBy: { id: 'asc' },
          take: 100,
          ...createdAtCursorArgs(sectionCursor),
        });
      assertMaterializationWithinLimit(
        sections.length,
        page.length,
        'class-statistics comparison',
      );
      sections.push(...page);
      if (page.length < 100) break;
      sectionCursor = { id: page[page.length - 1].id };
    }

    const sectionIds = sections.map((s) => s.id);

    // Aggregate grades in SQL (avg + counts per section) instead of loading
    // every grade row into memory. The average + pass-rate DENOMINATOR span ALL
    // graded rows (percentage IS NOT NULL) so a genuine 0 stays counted — mirrors
    // stats-dashboard. Excluding zeros (the old `gt: 0`) dropped real fails from
    // the denominator, inflating passRate (2/3=67% not 2/4=50% for {80,80,30,0}).
    // A second grouped count of passing scores (>= 50) is the pass-rate numerator.
    const [gradeStats, passingStats, allEnrollments] = await Promise.all([
      this.prisma.grades.groupBy({
        by: ['class_section_id'],
        where: {
          deleted_at: null,
          class_section_id: { in: sectionIds },
          tenant_id: tenantId,
          percentage: { not: null },
        },
        _avg: { percentage: true },
        _count: { _all: true },
      }),
      this.prisma.grades.groupBy({
        by: ['class_section_id'],
        where: {
          deleted_at: null,
          class_section_id: { in: sectionIds },
          tenant_id: tenantId,
          percentage: { gte: 50 },
        },
        _count: { _all: true },
      }),
      this.prisma.student_enrollments.groupBy({
        by: ['class_section_id'],
        where: {
          deleted_at: null,
          class_section_id: { in: sectionIds },
          // INV-TENANCY-001: Prisma uses service_role, so even a scope-derived
          // ID set does not replace the mandatory explicit tenant predicate.
          tenant_id: tenantId,
          // Match BOTH 'active' (legacy prod rows) and 'enrolled' (canonical) — a
          // single literal undercounts, per the module-wide ENROLLED_STATUSES rule.
          status: { in: ENROLLED_STATUSES },
        },
        _count: { student_id: true },
      }),
    ]);

    const gradeStatsBySection = new Map<
      string,
      { average: number; total: number }
    >();
    for (const g of gradeStats) {
      gradeStatsBySection.set(g.class_section_id, {
        average: Number(g._avg.percentage || 0),
        total: g._count._all,
      });
    }

    const passingCountBySection = new Map<string, number>();
    for (const p of passingStats) {
      passingCountBySection.set(p.class_section_id, p._count._all);
    }

    const enrollmentCountBySection = new Map<string, number>();
    for (const e of allEnrollments) {
      enrollmentCountBySection.set(e.class_section_id, e._count.student_id);
    }

    const comparisons = sections.map((section) => {
      const stats = gradeStatsBySection.get(section.id);
      const totalGrades = stats?.total || 0;
      const passingCount = passingCountBySection.get(section.id) || 0;
      const studentCount = enrollmentCountBySection.get(section.id) || 0;

      const averageScore = stats ? Math.round(stats.average) : 0;
      const passRate =
        totalGrades > 0 ? Math.round((passingCount / totalGrades) * 100) : 0;

      return {
        classId: section.id,
        className: section.name,
        studentCount,
        averageScore,
        passRate,
        totalGrades,
      };
    });

    return comparisons.sort((a, b) => b.averageScore - a.averageScore);
  }
}
