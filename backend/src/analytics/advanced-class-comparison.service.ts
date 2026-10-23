import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  createdAtCursorArgs,
  type CreatedAtCursor,
} from '../common/keyset-pagination.helper';
import { assertMaterializationWithinLimit } from '../common/materialization-limit.helper';
import { requireAssessmentSoftDeleteSchema } from '../assessments/assessment-soft-delete.proxy';
import { AnalyticsAccessContext } from './analytics-access-scope.helper';

// Cross-class performance comparison extracted from
// AdvancedPerformanceService for Q-10. Builds a ranked leaderboard
// of class sections by average grade percentage. Self-contained —
// only PrismaService.

@Injectable()
export class AdvancedClassComparisonService {
  constructor(private prisma: PrismaService) {}

  async getClassPerformanceComparison(
    userId: string,
    academicYearId?: string,
    context?: AnalyticsAccessContext,
  ) {
    // Resolve the caller's tenant and scope BOTH queries to it — the route
    // takes a client-supplied academicYearId, so without this filter an admin
    // could read another tenant's class/grade aggregates (cross-tenant leak).
    const profile = context
      ? null
      : await this.prisma.profiles.findUnique({
          where: { id: userId },
          select: { tenant_id: true, organization_id: true, school_id: true },
        });
    const tenantId = context?.tenantId ?? profile?.tenant_id;
    if (!tenantId) return [];
    const organizationId =
      profile?.organization_id ?? profile?.school_id ?? null;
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
      : organizationId
        ? {
            OR: [
              { classes: { organization_id: organizationId } },
              { programs: { organization_id: organizationId } },
            ],
          }
        : {};

    const classSections: Array<{ id: string; name: string }> = [];
    let sectionCursor: CreatedAtCursor | null = null;
    for (;;) {
      const page: Array<{ id: string; name: string }> =
        await this.prisma.class_sections.findMany({
          // INV-TRUTH-004: the leaderboard ranks after aggregation, so an
          // arbitrary first page cannot define the complete candidate set.
          where: {
            academic_year_id: academicYearId,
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
        classSections.length,
        page.length,
        'class-performance comparison',
      );
      classSections.push(...page);
      if (page.length < 100) break;
      sectionCursor = { id: page[page.length - 1].id };
    }
    const sectionIds = classSections.map((cs) => cs.id);
    if (sectionIds.length === 0) return [];

    // Aggregate the FULL grade set DB-side, grouped by the assessment's
    // class_section_id (a relation column). A take:500 findMany was an arbitrary,
    // unordered page: once a tenant crossed 500 grades it biased every average
    // and undercounted students/assessments. AVG of the per-row marks/max ratio
    // mirrors the old JS mean; COUNT(DISTINCT student_id) is the distinct-student
    // headcount; COUNT(*) is the assessment (grade-row) count. Fallbacks match
    // the previous `|| 0` (marks->0) and `|| 100` (max_marks 0/null->100).
    const rows = await requireAssessmentSoftDeleteSchema(() =>
      this.prisma.$queryRaw<
        Array<{
          class_section_id: string;
          average_performance: number | null;
          student_count: bigint;
          assessment_count: bigint;
        }>
      >(Prisma.sql`
      SELECT a.class_section_id AS class_section_id,
             AVG((COALESCE(g.marks_obtained, 0) / COALESCE(NULLIF(a.max_marks, 0), 100)) * 100) AS average_performance,
             COUNT(DISTINCT g.student_id) AS student_count,
             COUNT(*) AS assessment_count
      FROM grades g
      JOIN assessments a
        ON a.id = g.assessment_id
       AND a.tenant_id = g.tenant_id
       AND a.deleted_at IS NULL
      WHERE g.tenant_id = ${tenantId}::uuid
        AND g.deleted_at IS NULL
        AND a.class_section_id IN (${Prisma.join(sectionIds)})
      GROUP BY a.class_section_id
    `),
    );

    const statsBySection = new Map<
      string,
      {
        averagePerformance: number;
        studentCount: number;
        assessmentCount: number;
      }
    >();
    for (const r of rows) {
      statsBySection.set(r.class_section_id, {
        averagePerformance: Number(r.average_performance) || 0,
        studentCount: Number(r.student_count) || 0,
        assessmentCount: Number(r.assessment_count) || 0,
      });
    }

    const classPerformance = classSections.map((classSection) => {
      const stats = statsBySection.get(classSection.id);
      return {
        classId: classSection.id,
        className: classSection.name,
        averagePerformance: stats?.averagePerformance ?? 0,
        studentCount: stats?.studentCount ?? 0,
        assessmentCount: stats?.assessmentCount ?? 0,
      };
    });

    return classPerformance.sort(
      (a, b) => b.averagePerformance - a.averagePerformance,
    );
  }
}
