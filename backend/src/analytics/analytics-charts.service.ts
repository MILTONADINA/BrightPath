import { Injectable } from '@nestjs/common';
import { computeGradeDistribution } from './grade-distribution.helper';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { StatsDashboardService } from './stats-dashboard.service';
import { tenantLocalMonthBounds } from '../common/tenant-timezone.util';
import {
  AnalyticsAccessContext,
  analyticsOrganizationSql,
  assertAnalyticsClassSectionAccess,
} from './analytics-access-scope.helper';

export interface StudentPerformanceChartPoint {
  name: string;
  average: number;
}

export interface EnrollmentChartPoint {
  month: string;
  enrollments: number;
}

export interface GradeDistributionPoint {
  grade: string;
  count: number;
}

const GRADE_ORDER = ['A', 'B', 'C', 'D', 'E', 'F'];

/**
 * Chart-data aggregators for the portal Analytics dashboard charts
 * (apps/portal/src/components/analytics/StudentPerformanceChart.tsx and
 * EnrollmentChart.tsx). Both resolve the tenant from the caller's JWT via
 * the dashboard service's getTenantId helper (profiles.tenant_id) and never
 * trust a tenant supplied in the request. Every figure is aggregated over the
 * FULL matching set DB-side — never a capped, unordered findMany page.
 */
@Injectable()
export class AnalyticsChartsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly dashboard: StatsDashboardService,
  ) {}

  /**
   * Per-subject average percentage, shaped for the bar chart
   * ({ name, average }). Optionally narrowed by class or subject.
   */
  async getStudentPerformanceChart(
    userId: string,
    filters?: { classId?: string; subjectId?: string },
    context?: AnalyticsAccessContext,
  ): Promise<StudentPerformanceChartPoint[]> {
    const tenantId =
      context?.tenantId ?? (await this.dashboard.getTenantId(userId));
    if (!tenantId) return [];
    if (context && filters?.classId) {
      await assertAnalyticsClassSectionAccess(
        this.prisma,
        context,
        filters.classId,
      );
    }

    // Average the FULL grade set DB-side (groupBy _avg), not a take:1000 sample
    // — a capped page drops subjects and biases the per-subject average once a
    // tenant crosses the cap. Subject names are joined via a separate lookup.
    const grouped = await this.prisma.grades.groupBy({
      by: ['subject_id'],
      where: {
        tenant_id: tenantId,
        deleted_at: null,
        ...(filters?.subjectId ? { subject_id: filters.subjectId } : {}),
        ...(filters?.classId ? { class_section_id: filters.classId } : {}),
        ...(context && !context.organizationScope.tenantWide
          ? {
              students: {
                organization_id: {
                  in: context.organizationScope.organizationIds,
                },
              },
            }
          : {}),
      },
      _avg: { percentage: true },
    });

    const subjectIds = grouped
      .map((g) => g.subject_id)
      .filter((id): id is string => !!id);
    const subjects = subjectIds.length
      ? await this.prisma.subjects.findMany({
          // prisma-scan-allow-unbounded: bounded by the in:subjectIds set (the
          // distinct subject_ids from the grouped-grade aggregate above).
          where: { id: { in: subjectIds }, tenant_id: tenantId },
          select: { id: true, name: true },
        })
      : [];
    const nameById = new Map(subjects.map((s) => [s.id, s.name]));

    return grouped
      .filter((g) => !!g.subject_id)
      .map((g) => ({
        name: nameById.get(g.subject_id) ?? 'Unknown',
        average: Math.round(Number(g._avg.percentage ?? 0) * 100) / 100,
      }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }

  /**
   * Letter-grade distribution for the tenant, shaped for the bar chart
   * ({ grade, count }). Buckets grades by their stored letter_grade, falling
   * back to a percentage-derived letter when none was recorded. Optionally
   * narrowed by class or subject.
   */
  async getGradeDistributionChart(
    userId: string,
    filters?: { classId?: string; subjectId?: string },
    context?: AnalyticsAccessContext,
  ): Promise<GradeDistributionPoint[]> {
    const tenantId =
      context?.tenantId ?? (await this.dashboard.getTenantId(userId));
    if (!tenantId) return [];
    if (context && filters?.classId) {
      await assertAnalyticsClassSectionAccess(
        this.prisma,
        context,
        filters.classId,
      );
    }

    // Bucket the FULL grade set DB-side, but letter it through the ONE
    // canonical ladder. The CASE here used to re-implement percentage->letter
    // with DIFFERENT boundaries (>=80 'A' against the canonical >=90) and no
    // reference to the tenant's configured grade_ranges, so this chart
    // disagreed with transcripts and student stats about the same grades.
    const rows = await computeGradeDistribution(
      this.prisma,
      tenantId,
      filters,
      context,
    );

    return rows.slice().sort((a, b) => {
      const ia = GRADE_ORDER.indexOf(a.grade);
      const ib = GRADE_ORDER.indexOf(b.grade);
      if (ia !== -1 && ib !== -1) return ia - ib;
      if (ia !== -1) return -1;
      if (ib !== -1) return 1;
      return a.grade.localeCompare(b.grade);
    });
  }

  /**
   * Monthly enrollment counts for the trailing window, shaped for the area
   * chart ({ month, enrollments }). Buckets students by enrollment_date.
   */
  async getEnrollmentChart(
    userId: string,
    months = 12,
    context?: AnalyticsAccessContext,
  ): Promise<EnrollmentChartPoint[]> {
    const tenantId =
      context?.tenantId ?? (await this.dashboard.getTenantId(userId));
    if (!tenantId) return [];

    const { monthStart } = await tenantLocalMonthBounds(this.prisma, tenantId);
    const startDate = new Date(monthStart);
    startDate.setUTCMonth(startDate.getUTCMonth() - (months - 1));
    const organizationFilter = context
      ? analyticsOrganizationSql(
          context.organizationScope,
          'students.organization_id',
        )
      : Prisma.empty;

    // Count enrollments per month over the FULL set DB-side; a take:5000 sample
    // silently undercounts a large tenant's trailing-window enrollment curve.
    // to_char on the @db.Date column yields the same 'YYYY-MM' key the JS did.
    const rows = await this.prisma.$queryRaw<
      Array<{ month: string; enrollments: number }>
    >(Prisma.sql`
      SELECT to_char(enrollment_date, 'YYYY-MM') AS month,
             COUNT(*)::int AS enrollments
      FROM students
      WHERE tenant_id = ${tenantId}::uuid AND deleted_at IS NULL
        AND enrollment_date >= ${startDate}
        ${organizationFilter}
      GROUP BY 1
      ORDER BY 1
    `);

    return rows.map((r) => ({
      month: r.month,
      enrollments: Number(r.enrollments) || 0,
    }));
  }
}
