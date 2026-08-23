import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  dashboardAttendanceOrganizationWhere,
  dashboardOrganizationWhere,
  resolveAnalyticsDashboardScope,
} from './analytics-dashboard-scope.helper';
import { analyticsMoneyDecimal } from './analytics-finance-scope.helper';
import { studentLifecycleStats } from './student-lifecycle-stats.helper';

/**
 * Build the advanced overview from the authenticated caller's trusted scope.
 * A profile assigned to one organization gets school figures; a deliberately
 * tenant-wide profile gets tenant figures, and the response says which it is.
 */
export async function getScopedAdvancedAnalyticsOverview(
  prisma: PrismaService,
  userId: string,
) {
  const { tenantId, organizationId } = await resolveAnalyticsDashboardScope(
    prisma,
    userId,
  );
  if (!tenantId) return null;

  const organizationWhere = dashboardOrganizationWhere(organizationId);
  const [totalStudents, lifecycle] = await Promise.all([
    prisma.students.count({
      where: {
        tenant_id: tenantId,
        deleted_at: null,
        current_status: 'active',
        ...organizationWhere,
      },
    }),
    studentLifecycleStats(prisma, tenantId, new Date(), organizationId),
  ]);

  const attendanceWhere = {
    tenant_id: tenantId,
    ...dashboardAttendanceOrganizationWhere(organizationId),
  };
  const [presentCount, totalAttendance] = await Promise.all([
    prisma.attendance_entries.count({
      where: { ...attendanceWhere, status: 'present' },
    }),
    prisma.attendance_entries.count({ where: attendanceWhere }),
  ]);
  const attendanceRate =
    totalAttendance > 0 ? (presentCount / totalAttendance) * 100 : 0;

  const organizationGradeFilter = organizationId
    ? Prisma.sql`AND s.organization_id = ${organizationId}::uuid`
    : Prisma.empty;
  const gradeAgg = await prisma.$queryRaw<
    { valid_grades: bigint; avg_gpa: number | null; passing_grades: bigint }[]
  >(Prisma.sql`
    SELECT
      COUNT(*) FILTER (WHERE g.marks_obtained >= 0 AND g.max_marks > 0)
        AS valid_grades,
      AVG(LEAST(4.0, GREATEST(0, (g.marks_obtained / NULLIF(g.max_marks, 0)) * 4)))
        FILTER (WHERE g.marks_obtained >= 0 AND g.max_marks > 0) AS avg_gpa,
      COUNT(*) FILTER (
        WHERE g.marks_obtained >= 0 AND g.max_marks > 0
          AND (g.marks_obtained / NULLIF(g.max_marks, 0)) * 100 >= 50
      ) AS passing_grades
    FROM grades g
    JOIN students s ON s.id = g.student_id AND s.tenant_id = g.tenant_id
    WHERE g.tenant_id = ${tenantId}::uuid
      AND g.deleted_at IS NULL
      ${organizationGradeFilter}
  `);
  const validGrades = Number(gradeAgg[0]?.valid_grades ?? 0);
  const averageGPA = Number(gradeAgg[0]?.avg_gpa ?? 0);
  const passingCount = Number(gradeAgg[0]?.passing_grades ?? 0);
  const passRate = validGrades > 0 ? (passingCount / validGrades) * 100 : 0;

  const invoiceTotals = await prisma.invoices.aggregate({
    _sum: { total_amount: true, amount_paid: true },
    where: {
      tenant_id: tenantId,
      deleted_at: null,
      ...organizationWhere,
    },
  });
  const totalAmount = analyticsMoneyDecimal(invoiceTotals._sum.total_amount);
  const paidAmount = analyticsMoneyDecimal(invoiceTotals._sum.amount_paid);
  const collectionRate = totalAmount.gt(0)
    ? paidAmount
        .mul(1000)
        .div(totalAmount)
        .toDecimalPlaces(0)
        .div(10)
        .toNumber()
    : 0;

  return {
    scope: {
      level: organizationId ? ('organization' as const) : ('tenant' as const),
      organizationId,
    },
    overview: {
      totalStudents,
      newEnrollments: lifecycle.newEnrollments,
      withdrawals: lifecycle.withdrawals,
      graduationRate: lifecycle.graduationRate,
      completedCohort: lifecycle.completedCohort,
      attendanceRate: Math.round(attendanceRate * 10) / 10,
      averageGPA: Math.round(averageGPA * 100) / 100,
      collectionRate,
      topPerformers: 0,
      passRate: Math.round(passRate * 10) / 10,
    },
    studentRankings: [],
  };
}
