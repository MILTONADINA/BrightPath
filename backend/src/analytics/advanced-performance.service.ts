import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { resolveTenantTimezone } from '../common/tenant-timezone.util';
import { requireAssessmentSoftDeleteSchema } from '../assessments/assessment-soft-delete.proxy';
import { getScopedAdvancedAnalyticsOverview } from './advanced-analytics-overview.helper';
import {
  AnalyticsAccessContext,
  analyticsOrganizationSql,
  assertAnalyticsStudentAccess,
} from './analytics-access-scope.helper';

@Injectable()
export class AdvancedPerformanceService {
  constructor(private prisma: PrismaService) {}

  async getPerformanceTrends(
    userId: string,
    studentId?: string,
    _termId?: string,
    context?: AnalyticsAccessContext,
  ) {
    const user = context
      ? { tenant_id: context.tenantId }
      : await this.prisma.profiles.findUnique({
          where: { id: userId },
          select: { tenant_id: true },
        });
    if (!user?.tenant_id) return [];
    if (context && studentId) {
      await assertAnalyticsStudentAccess(this.prisma, context, studentId);
    }

    // grades.created_at is @db.Timestamptz; bucket by the tenant-local month
    // (Postgres `AT TIME ZONE` uses the same IANA db as Intl) so a record near a
    // month boundary isn't mis-attributed to the UTC month for non-UTC tenants —
    // e.g. 2026-02-01T01:00Z is Jan for a UTC-10 tenant.
    const tz = await resolveTenantTimezone(this.prisma, user.tenant_id);

    // Aggregate the FULL matching set DB-side: GROUP BY course + tenant-local
    // month, AVG(marks_obtained). The old take:100 DESC page averaged only the
    // newest 100 grades across ALL students on a tenant-wide (studentId omitted)
    // call — courses silently vanished and `average` became one session's mean.
    // Mirrors getAdvancedAnalytics in this file, which aggregates DB-side.
    const studentFilter = studentId
      ? Prisma.sql`AND g.student_id = ${studentId}::uuid`
      : Prisma.empty;
    const organizationFilter = context
      ? analyticsOrganizationSql(
          context.organizationScope,
          'st.organization_id',
        )
      : Prisma.empty;
    const rows = await requireAssessmentSoftDeleteSchema(() =>
      this.prisma.$queryRaw<
        Array<{
          course_id: string;
          course_name: string;
          month: string;
          avg_marks: number | null;
        }>
      >(Prisma.sql`
      SELECT a.course_id AS course_id,
             COALESCE(c.course_name, 'Unknown') AS course_name,
             to_char(g.created_at AT TIME ZONE ${tz}, 'YYYY-MM') AS month,
             AVG(g.marks_obtained) AS avg_marks
      FROM grades g
      JOIN students st ON st.id = g.student_id AND st.tenant_id = g.tenant_id
      JOIN assessments a ON a.id = g.assessment_id AND a.tenant_id = g.tenant_id
       AND a.deleted_at IS NULL
      LEFT JOIN courses c ON c.id = a.course_id AND c.tenant_id = g.tenant_id
      WHERE g.tenant_id = ${user.tenant_id}::uuid
        AND g.deleted_at IS NULL
        AND a.course_id IS NOT NULL
        ${studentFilter}
        ${organizationFilter}
      GROUP BY a.course_id, c.course_name,
               to_char(g.created_at AT TIME ZONE ${tz}, 'YYYY-MM')
    `),
    );

    // Group the per-(course, month) averages back into one entry per course,
    // preserving first-seen order. monthly maps month -> that month's DB-side
    // average of marks_obtained.
    const courseData = new Map<
      string,
      { courseName: string; courseId: string; monthly: Map<string, number> }
    >();
    for (const r of rows ?? []) {
      if (!r.course_id) continue;
      let entry = courseData.get(r.course_id);
      if (!entry) {
        entry = {
          courseName: r.course_name || 'Unknown',
          courseId: r.course_id,
          monthly: new Map(),
        };
        courseData.set(r.course_id, entry);
      }
      entry.monthly.set(r.month, Number(r.avg_marks) || 0);
    }

    return Array.from(courseData.values()).map((course) => {
      const months = Array.from(course.monthly.keys()).sort();
      // scores = unrounded per-month means (in month order). `average` is the
      // mean of those monthly means (each month weighted equally), matching the
      // prior JS semantics; the returned scores are rounded to 1dp.
      const scores = months.map((month) => course.monthly.get(month) as number);
      const average =
        scores.length > 0
          ? scores.reduce((sum, s) => sum + s, 0) / scores.length
          : 0;
      let trend: 'improving' | 'declining' | 'stable' = 'stable';
      if (scores.length >= 2) {
        const recent = scores[scores.length - 1];
        const older = scores[scores.length - 2];
        if (recent > older + 5) trend = 'improving';
        else if (recent < older - 5) trend = 'declining';
      }
      return {
        courseName: course.courseName,
        courseId: course.courseId,
        average: Math.round(average * 10) / 10,
        dates: months,
        scores: scores.map((s) => Math.round(s * 10) / 10),
        trend,
      };
    });
  }

  async getAdvancedAnalytics(userId: string, context?: AnalyticsAccessContext) {
    return getScopedAdvancedAnalyticsOverview(this.prisma, userId, context);
  }
}
