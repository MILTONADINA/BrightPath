import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { resolveTenantTimezone } from '../common/tenant-timezone.util';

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

    // grades.created_at is @db.Timestamptz; bucket by the tenant-local month so
    // a record near a month boundary isn't mis-attributed to the UTC month for
    // non-UTC tenants.
    const tz = await resolveTenantTimezone(this.prisma, user.tenant_id);
    const monthFmt = new Intl.DateTimeFormat('en-CA', {
      timeZone: tz,
      year: 'numeric',
      month: '2-digit',
    });

    const whereClause: Record<string, unknown> = {
      tenant_id: user.tenant_id,
      deleted_at: null,
    };
    if (studentId) whereClause.student_id = studentId;

    const grades = await this.prisma.grades.findMany({
      where: whereClause,
      include: { assessments: { include: { courses: true } } },
      // DESC so the 100-row cap samples the MOST RECENT grades — an asc cap
      // permanently shows the oldest 100 (stale trend) once a tenant crosses
      // 100 grades. The month buckets are re-sorted ascending downstream.
      orderBy: { created_at: 'desc' },
      take: 100,
    });

    const courseData: Record<
      string,
      {
        courseName: string;
        courseId: string;
        monthlyScores: Record<string, number[]>;
      }
    > = {};

    for (const g of grades) {
      const courseId = g.assessments?.course_id;
      if (!courseId) continue;
      const courseName = g.assessments?.courses?.course_name || 'Unknown';
      const month = g.created_at
        ? monthFmt.format(new Date(g.created_at)).slice(0, 7)
        : 'unknown';
      const score = Number(g.marks_obtained) || 0;

      if (!courseData[courseId])
        courseData[courseId] = { courseName, courseId, monthlyScores: {} };
      if (!courseData[courseId].monthlyScores[month])
        courseData[courseId].monthlyScores[month] = [];
      courseData[courseId].monthlyScores[month].push(score);
    }

    return Object.values(courseData).map((course) => {
      const months = Object.keys(course.monthlyScores).sort();
      const scores = months.map((month) => {
        const ms = course.monthlyScores[month];
        return ms.reduce((sum, s) => sum + s, 0) / ms.length;
      });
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

    const totalStudents = await this.prisma.students.count({
      where: {
        tenant_id: user.tenant_id,
        deleted_at: null,
        current_status: 'active',
      },
    });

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
            AND (marks_obtained / NULLIF(max_marks, 0)) * 100 >= 60
        ) AS passing_grades
      FROM grades
      WHERE tenant_id = ${user.tenant_id}::uuid AND deleted_at IS NULL
    `;
    const validGrades = Number(gradeAgg[0]?.valid_grades ?? 0);
    const averageGPA = Number(gradeAgg[0]?.avg_gpa ?? 0);
    const passingCount = Number(gradeAgg[0]?.passing_grades ?? 0);
    const passRate = validGrades > 0 ? (passingCount / validGrades) * 100 : 0;

    const [invoiceTotal, invoicePaid] = await Promise.all([
      this.prisma.invoices.aggregate({
        _sum: { total_amount: true },
        where: { tenant_id: user.tenant_id, deleted_at: null },
      }),
      this.prisma.invoices.aggregate({
        _sum: { total_amount: true },
        where: { tenant_id: user.tenant_id, deleted_at: null, status: 'paid' },
      }),
    ]);
    const totalAmount = Number(invoiceTotal._sum.total_amount ?? 0);
    const paidAmount = Number(invoicePaid._sum.total_amount ?? 0);
    const collectionRate =
      totalAmount > 0 ? (paidAmount / totalAmount) * 100 : 0;

    return {
      overview: {
        totalStudents,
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
