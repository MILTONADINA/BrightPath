import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { StatsDashboardService } from './stats-dashboard.service';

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
  ): Promise<StudentPerformanceChartPoint[]> {
    const tenantId = await this.dashboard.getTenantId(userId);
    if (!tenantId) return [];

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
          where: { id: { in: subjectIds } },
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
  ): Promise<GradeDistributionPoint[]> {
    const tenantId = await this.dashboard.getTenantId(userId);
    if (!tenantId) return [];

    // Bucket the FULL grade set DB-side. The CASE mirrors the old JS
    // normalization: a stored letter_grade (trimmed, upper-cased) wins, else a
    // percentage-derived letter (>=80 A … <40 F). take:5000 dropped rows past
    // the cap, undercounting buckets for any large tenant.
    const subjectFilter = filters?.subjectId
      ? Prisma.sql`AND subject_id = ${filters.subjectId}::uuid`
      : Prisma.empty;
    const classFilter = filters?.classId
      ? Prisma.sql`AND class_section_id = ${filters.classId}::uuid`
      : Prisma.empty;
    const rows = await this.prisma.$queryRaw<
      Array<{ grade: string; count: number }>
    >(Prisma.sql`
      SELECT CASE
               WHEN btrim(coalesce(letter_grade, '')) <> ''
                 THEN upper(btrim(letter_grade))
               WHEN coalesce(percentage, 0) >= 80 THEN 'A'
               WHEN coalesce(percentage, 0) >= 70 THEN 'B'
               WHEN coalesce(percentage, 0) >= 60 THEN 'C'
               WHEN coalesce(percentage, 0) >= 50 THEN 'D'
               WHEN coalesce(percentage, 0) >= 40 THEN 'E'
               ELSE 'F'
             END AS grade,
             COUNT(*)::int AS count
      FROM grades
      WHERE tenant_id = ${tenantId}::uuid AND deleted_at IS NULL
        ${subjectFilter} ${classFilter}
      GROUP BY 1
    `);

    return rows
      .map((r) => ({ grade: r.grade, count: Number(r.count) || 0 }))
      .sort((a, b) => {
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
  ): Promise<EnrollmentChartPoint[]> {
    const tenantId = await this.dashboard.getTenantId(userId);
    if (!tenantId) return [];

    const startDate = new Date();
    startDate.setMonth(startDate.getMonth() - (months - 1));
    startDate.setDate(1);
    // enrollment_date is @db.Date; zero the time-of-day so the >= bound is not a
    // mid-day timestamp that drops students enrolled on the 1st of the earliest
    // window month (mirrors owner-aggregated-report.service.ts).
    startDate.setHours(0, 0, 0, 0);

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
      GROUP BY 1
      ORDER BY 1
    `);

    return rows.map((r) => ({
      month: r.month,
      enrollments: Number(r.enrollments) || 0,
    }));
  }
}
