import {
  correctedMarkShifts,
  effectiveCount,
} from '../attendance/attendance-effective-mark.helper';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  dashboardAttendanceOrganizationWhere,
  dashboardOrganizationWhere,
  resolveAnalyticsDashboardScope,
  dashboardRoleScopeAttendanceWhere,
  dashboardRoleScopeOrganizationWhere,
} from './analytics-dashboard-scope.helper';
import {
  analyticsInvoiceCurrencyScope,
  analyticsMoneyDecimal,
} from './analytics-finance-scope.helper';
import { studentLifecycleStats } from './student-lifecycle-stats.helper';
import {
  AnalyticsAccessContext,
  analyticsOrganizationSql,
} from './analytics-access-scope.helper';
import { requireTenantId } from '../common/require-tenant-id';
import { ATTENDANCE_SCHOOL_WIDE_READ_ROLES } from '../attendance/attendance-access';
import {
  roleRowsAuthorizingCapabilities,
  scopeFromRoleRows,
} from '../common/organization-scope.helper';

/**
 * INV-TENANCY-020: the school attendance rate is a school-leadership figure.
 * With a request context it is computed only from the caller's leadership
 * rows, and a covered caller with no entries gets null (no data is not 0%).
 * The legacy no-context path keeps its previous behavior.
 */
async function overviewAttendanceRate(
  prisma: PrismaService,
  tenantId: string,
  context: AnalyticsAccessContext | undefined,
  organizationId: string | null,
): Promise<number | null> {
  const attendanceRows = context
    ? roleRowsAuthorizingCapabilities(
        context.authorizedRoleRows,
        ATTENDANCE_SCHOOL_WIDE_READ_ROLES,
      )
    : [];
  if (context && attendanceRows.length === 0) return null;
  const attendanceWhere = {
    tenant_id: tenantId,
    ...(context
      ? dashboardRoleScopeAttendanceWhere(scopeFromRoleRows(attendanceRows))
      : dashboardAttendanceOrganizationWhere(organizationId)),
  };
  const [storedPresent, totalAttendance, shifts] = await Promise.all([
    prisma.attendance_entries.count({
      where: { ...attendanceWhere, status: 'present' },
    }),
    prisma.attendance_entries.count({ where: attendanceWhere }),
    correctedMarkShifts(prisma, tenantId, attendanceWhere),
  ]);
  if (totalAttendance === 0) return context ? null : 0;
  const presentCount = effectiveCount(storedPresent, shifts, 'present');
  return (presentCount / totalAttendance) * 100;
}

/**
 * Build the advanced overview from the authenticated caller's trusted scope.
 * A profile assigned to one organization gets school figures; a deliberately
 * tenant-wide profile gets tenant figures, and the response says which it is.
 */
export async function getScopedAdvancedAnalyticsOverview(
  prisma: PrismaService,
  userId: string,
  context?: AnalyticsAccessContext,
) {
  const legacyScope = context
    ? null
    : await resolveAnalyticsDashboardScope(prisma, userId);
  const tenantId = requireTenantId(context?.tenantId ?? legacyScope?.tenantId);
  const organizationId = legacyScope?.organizationId ?? null;

  const organizationWhere = context
    ? dashboardRoleScopeOrganizationWhere(context.organizationScope)
    : dashboardOrganizationWhere(organizationId);
  const lifecycleOrganizations = context
    ? context.organizationScope.tenantWide
      ? null
      : context.organizationScope.organizationIds
    : organizationId;
  const [totalStudents, lifecycle] = await Promise.all([
    prisma.students.count({
      where: {
        tenant_id: tenantId,
        deleted_at: null,
        current_status: 'active',
        ...organizationWhere,
      },
    }),
    studentLifecycleStats(prisma, tenantId, new Date(), lifecycleOrganizations),
  ]);

  const attendanceRate = await overviewAttendanceRate(
    prisma,
    tenantId,
    context,
    organizationId,
  );

  const organizationGradeFilter = context
    ? analyticsOrganizationSql(context.organizationScope, 's.organization_id')
    : organizationId
      ? Prisma.sql`AND s.organization_id = ${organizationId}::uuid`
      : Prisma.empty;
  type RankingRow = {
    id: string;
    name: string;
    score: number | string;
    rank: number | string;
  };
  const gradeAgg = await prisma.$queryRaw<
    {
      valid_grades: bigint;
      avg_gpa: number | null;
      passing_grades: bigint;
      top_performers: bigint;
      student_rankings: RankingRow[] | null;
    }[]
  >(Prisma.sql`
    WITH valid_grade_rows AS (
      SELECT
        g.student_id,
        COALESCE(
          NULLIF(TRIM(CONCAT_WS(' ', s.first_name, s.last_name)), ''),
          s.admission_number,
          'Unnamed student'
        ) AS student_name,
        (g.marks_obtained / NULLIF(g.max_marks, 0)) * 100 AS percentage,
        (g.marks_obtained / NULLIF(g.max_marks, 0)) * 100 >= 50 AS is_passing
      FROM grades g
      JOIN students s ON s.id = g.student_id AND s.tenant_id = g.tenant_id
      WHERE g.tenant_id = ${tenantId}::uuid
        AND g.deleted_at IS NULL
        AND g.marks_obtained >= 0
        AND g.max_marks > 0
        ${organizationGradeFilter}
    ),
    student_scores AS (
      SELECT
        student_id,
        MAX(student_name) AS student_name,
        AVG(percentage) AS average_score
      FROM valid_grade_rows
      GROUP BY student_id
    ),
    ranked_students AS (
      SELECT
        student_id,
        student_name,
        average_score,
        ROW_NUMBER() OVER (
          ORDER BY average_score DESC, student_id ASC
        ) AS rank
      FROM student_scores
    )
    SELECT
      COUNT(*)::bigint AS valid_grades,
      AVG(LEAST(4.0, GREATEST(0, percentage * 4 / 100))) AS avg_gpa,
      COUNT(*) FILTER (WHERE is_passing)::bigint AS passing_grades,
      (SELECT COUNT(*)::bigint FROM student_scores WHERE average_score >= 80)
        AS top_performers,
      COALESCE(
        (
          SELECT JSONB_AGG(
            JSONB_BUILD_OBJECT(
              'id', student_id,
              'name', student_name,
              'score', ROUND(average_score, 1),
              'rank', rank
            ) ORDER BY rank
          )
          FROM ranked_students
          WHERE rank <= 10
        ),
        '[]'::jsonb
      ) AS student_rankings
    FROM valid_grade_rows
  `);
  const validGrades = Number(gradeAgg[0]?.valid_grades ?? 0);
  const averageGPA = Number(gradeAgg[0]?.avg_gpa ?? 0);
  const passingCount = Number(gradeAgg[0]?.passing_grades ?? 0);
  const topPerformers = Number(gradeAgg[0]?.top_performers ?? 0);
  const rankingRows = gradeAgg[0]?.student_rankings ?? [];
  const studentRankings = rankingRows.map((row) => ({
    id: row.id,
    name: row.name,
    score: Number(row.score),
    rank: Number(row.rank),
  }));
  const passRate = validGrades > 0 ? (passingCount / validGrades) * 100 : 0;

  // INV-MONEY-003: historic invoices can retain a different currency after a
  // tenant changes configuration. A collection ratio across those units is as
  // meaningless as a cross-currency scalar, so use the dashboard's canonical
  // configured-currency scope before calculating numerator and denominator.
  const { currencyWhere } = await analyticsInvoiceCurrencyScope(
    prisma,
    tenantId,
  );
  const invoiceTotals = await prisma.invoices.aggregate({
    _sum: { total_amount: true, amount_paid: true },
    where: {
      tenant_id: tenantId,
      deleted_at: null,
      ...organizationWhere,
      ...currencyWhere,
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
        .toNumber() // justified: dimensionless one-decimal percentage emitted only after exact Decimal money division.
    : 0;

  return {
    scope: {
      level:
        context && !context.organizationScope.tenantWide
          ? ('organization' as const)
          : organizationId
            ? ('organization' as const)
            : ('tenant' as const),
      organizationId:
        context && !context.organizationScope.tenantWide
          ? (context.organizationScope.organizationIds[0] ?? null)
          : organizationId,
    },
    overview: {
      totalStudents,
      newEnrollments: lifecycle.newEnrollments,
      withdrawals: lifecycle.withdrawals,
      graduationRate: lifecycle.graduationRate,
      completedCohort: lifecycle.completedCohort,
      attendanceRate:
        attendanceRate === null ? null : Math.round(attendanceRate * 10) / 10,
      averageGPA: Math.round(averageGPA * 100) / 100,
      collectionRate,
      topPerformers,
      passRate: Math.round(passRate * 10) / 10,
    },
    studentRankings,
  };
}
