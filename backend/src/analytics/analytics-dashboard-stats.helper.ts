import {
  correctedMarkShifts,
  effectiveCount,
} from '../attendance/attendance-effective-mark.helper';
import { PrismaService } from '../prisma/prisma.service';
import {
  dashboardAttendanceOrganizationWhere,
  dashboardGradeOrganizationWhere,
  dashboardInvitationOrganizationWhere,
  dashboardOrganizationWhere,
  resolveAnalyticsDashboardScope,
  dashboardRoleScopeAttendanceWhere,
  dashboardRoleScopeGradeWhere,
  dashboardRoleScopeInvitationWhere,
  dashboardRoleScopeOrganizationWhere,
} from './analytics-dashboard-scope.helper';
import {
  analyticsInvoiceCurrencyScope,
  analyticsMoneyDecimal,
  exactCollectionRate,
} from './analytics-finance-scope.helper';
import { FINANCE_VIEW_ROLES } from './dashboard-stats-roles';
import { ATTENDANCE_SCHOOL_WIDE_READ_ROLES } from '../attendance/attendance-access';
import {
  roleRowsAuthorizingCapabilities,
  scopeFromRoleRows,
} from '../common/organization-scope.helper';
import { AnalyticsAccessContext } from './analytics-access-scope.helper';
import { requireTenantId } from '../common/require-tenant-id';

/** School-scoped dashboard aggregate derived only from authenticated context. */
export async function getScopedDashboardStats(
  prisma: PrismaService,
  userId: string,
  roles: string[] = [],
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
  const [
    totalStudents,
    activeStudents,
    totalStaff,
    totalClasses,
    pendingInvites,
  ] = await Promise.all([
    prisma.students.count({
      where: { tenant_id: tenantId, deleted_at: null, ...organizationWhere },
    }),
    prisma.students.count({
      where: {
        tenant_id: tenantId,
        current_status: 'active',
        deleted_at: null,
        ...organizationWhere,
      },
    }),
    prisma.staff.count({
      where: { tenant_id: tenantId, deleted_at: null, ...organizationWhere },
    }),
    prisma.classes.count({
      where: { tenant_id: tenantId, is_active: true, ...organizationWhere },
    }),
    prisma.user_invitations_v2.count({
      where: {
        tenant_id: tenantId,
        status: 'pending',
        ...(context
          ? dashboardRoleScopeInvitationWhere(context.organizationScope)
          : dashboardInvitationOrganizationWhere(organizationId)),
      },
    }),
  ]);

  const thirtyDaysAgo = new Date();
  thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
  // INV-TENANCY-020: the school attendance rate is a leadership figure. It is
  // computed only from the rows of leadership roles, so a teacher row at
  // another school cannot widen it; every other caller receives null.
  const attendanceRows = context
    ? roleRowsAuthorizingCapabilities(
        context.authorizedRoleRows,
        ATTENDANCE_SCHOOL_WIDE_READ_ROLES,
      )
    : [];
  const canSeeSchoolAttendance = context
    ? attendanceRows.length > 0
    : roles.some((role) =>
        ATTENDANCE_SCHOOL_WIDE_READ_ROLES.some((allowed) => allowed === role),
      );
  let attendanceRate: number | null = null;
  if (canSeeSchoolAttendance) {
    const attendanceWhere = {
      tenant_id: tenantId,
      created_at: { gte: thirtyDaysAgo },
      ...(context
        ? dashboardRoleScopeAttendanceWhere(scopeFromRoleRows(attendanceRows))
        : dashboardAttendanceOrganizationWhere(organizationId)),
    };
    const [attendanceStats, storedPresent, shifts] = await Promise.all([
      prisma.attendance_entries.aggregate({
        where: attendanceWhere,
        _count: { id: true },
      }),
      prisma.attendance_entries.count({
        where: { ...attendanceWhere, status: 'present' },
      }),
      correctedMarkShifts(prisma, tenantId, attendanceWhere),
    ]);
    const presentStats = effectiveCount(storedPresent, shifts, 'present');
    attendanceRate =
      attendanceStats._count.id > 0
        ? Math.round((presentStats / attendanceStats._count.id) * 100)
        : null;
  }

  const { currency, currencyWhere } = await analyticsInvoiceCurrencyScope(
    prisma,
    tenantId,
  );
  const financeRows = context
    ? roleRowsAuthorizingCapabilities(
        context.authorizedRoleRows,
        FINANCE_VIEW_ROLES,
      )
    : [];
  const canSeeFinance = context
    ? financeRows.length > 0
    : roles.some((role) => FINANCE_VIEW_ROLES.includes(role));
  const financeOrganizationWhere = context
    ? dashboardRoleScopeOrganizationWhere(scopeFromRoleRows(financeRows))
    : organizationWhere;
  const invoiceStats = await prisma.invoices.aggregate({
    where: {
      tenant_id: tenantId,
      status: { not: 'cancelled' },
      deleted_at: null,
      ...financeOrganizationWhere,
      ...currencyWhere,
    },
    _sum: { total_amount: true, amount_paid: true },
  });
  const totalInvoiced = analyticsMoneyDecimal(invoiceStats._sum?.total_amount);
  const totalCollected = analyticsMoneyDecimal(invoiceStats._sum?.amount_paid);

  const gradeWhere = {
    tenant_id: tenantId,
    deleted_at: null,
    ...(context
      ? dashboardRoleScopeGradeWhere(context.organizationScope)
      : dashboardGradeOrganizationWhere(organizationId)),
  };
  const [gradedCount, passedCount] = await Promise.all([
    prisma.grades.count({
      where: { ...gradeWhere, percentage: { not: null } },
    }),
    prisma.grades.count({
      where: { ...gradeWhere, percentage: { gte: 50 } },
    }),
  ]);
  const passRate =
    gradedCount > 0 ? Math.round((passedCount / gradedCount) * 100) : 0;
  return {
    totalStudents,
    activeStudents,
    totalStaff,
    totalClasses,
    attendanceRate,
    passRate,
    pendingInvites,
    ...(canSeeFinance
      ? {
          collectionRate: exactCollectionRate(totalCollected, totalInvoiced),
          revenue: totalCollected.toFixed(2),
          currency,
        }
      : {}),
  };
}
