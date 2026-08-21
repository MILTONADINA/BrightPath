import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { resolveTenantTimezone } from '../common/tenant-timezone.util';
import { studentLifecycleStats } from './student-lifecycle-stats.helper';

@Injectable()
export class AdvancedPerformanceService {
  constructor(private prisma: PrismaService) {}

  async getPerformanceTrends(
    userId: string,
    studentId?: string,
    _termId?: string,
  ) {
    const user = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    if (!user?.tenant_id) return [];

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
    const rows = await this.prisma.$queryRaw<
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
      JOIN assessments a ON a.id = g.assessment_id
      LEFT JOIN courses c ON c.id = a.course_id
      WHERE g.tenant_id = ${user.tenant_id}::uuid
        AND g.deleted_at IS NULL
        AND a.course_id IS NOT NULL
        ${studentFilter}
      GROUP BY a.course_id, c.course_name,
               to_char(g.created_at AT TIME ZONE ${tz}, 'YYYY-MM')
    `);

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

  async getAdvancedAnalytics(userId: string) {
    const user = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    if (!user?.tenant_id) return null;

    const [totalStudents, lifecycle] = await Promise.all([
      this.prisma.students.count({
        where: {
          tenant_id: user.tenant_id,
          deleted_at: null,
          current_status: 'active',
        },
      }),
      // Intake/attrition for the Students tab, which used to render four
      // literals typed into the JSX instead of the tenant's own figures.
      studentLifecycleStats(this.prisma, user.tenant_id),
    ]);

    // Attendance, grades and collection rates are headline KPIs: aggregate the
    // FULL matching set DB-side. Never sample a capped/unordered page — a 100-row
    // slice of a 50k-entry school yields a random, often 100%, percentage.
    const [presentCount, totalAttendance] = await Promise.all([
      this.prisma.attendance_entries.count({
        where: { tenant_id: user.tenant_id, status: 'present' },
      }),
      this.prisma.attendance_entries.count({
        where: { tenant_id: user.tenant_id },
      }),
    ]);
    const attendanceRate =
      totalAttendance > 0 ? (presentCount / totalAttendance) * 100 : 0;

    // GPA/pass-rate depend on the per-row marks_obtained/max_marks ratio, so
    // compute the AVG and counts over every grade in one pass instead of pulling
    // rows into JS. grades.max_marks is the authoritative non-null snapshot.
    const gradeAgg = await this.prisma.$queryRaw<
      { valid_grades: bigint; avg_gpa: number | null; passing_grades: bigint }[]
    >`
      SELECT
        COUNT(*) FILTER (WHERE marks_obtained >= 0 AND max_marks > 0)
          AS valid_grades,
        AVG(LEAST(4.0, GREATEST(0, (marks_obtained / NULLIF(max_marks, 0)) * 4)))
          FILTER (WHERE marks_obtained >= 0 AND max_marks > 0) AS avg_gpa,
        COUNT(*) FILTER (
          WHERE marks_obtained >= 0 AND max_marks > 0
            AND (marks_obtained / NULLIF(max_marks, 0)) * 100 >= 50
        ) AS passing_grades
      FROM grades
      WHERE tenant_id = ${user.tenant_id}::uuid AND deleted_at IS NULL
    `;
    const validGrades = Number(gradeAgg[0]?.valid_grades ?? 0);
    const averageGPA = Number(gradeAgg[0]?.avg_gpa ?? 0);
    const passingCount = Number(gradeAgg[0]?.passing_grades ?? 0);
    const passRate = validGrades > 0 ? (passingCount / validGrades) * 100 : 0;

    // Ledger-based collection rate: SUM(amount_paid) / SUM(total_amount) over
    // the SAME invoice population. Summing only total_amount of status='paid'
    // rows dropped every PARTIAL payment (a 'partial' invoice with
    // amount_paid=900/1000 contributed 0), reporting ~0% when money was in fact
    // collected. Mirrors stats-dashboard + owner-analytics (both use amount_paid).
    const invoiceTotals = await this.prisma.invoices.aggregate({
      _sum: { total_amount: true, amount_paid: true },
      where: { tenant_id: user.tenant_id, deleted_at: null },
    });
    const totalAmount = Number(invoiceTotals._sum.total_amount ?? 0);
    const paidAmount = Number(invoiceTotals._sum.amount_paid ?? 0);
    const collectionRate =
      totalAmount > 0 ? (paidAmount / totalAmount) * 100 : 0;

    return {
      overview: {
        totalStudents,
        newEnrollments: lifecycle.newEnrollments,
        withdrawals: lifecycle.withdrawals,
        graduationRate: lifecycle.graduationRate,
        completedCohort: lifecycle.completedCohort,
        attendanceRate: Math.round(attendanceRate * 10) / 10,
        averageGPA: Math.round(averageGPA * 100) / 100,
        collectionRate: Math.round(collectionRate * 10) / 10,
        topPerformers: 0,
        passRate: Math.round(passRate * 10) / 10,
      },
      studentRankings: [],
    };
  }
}
