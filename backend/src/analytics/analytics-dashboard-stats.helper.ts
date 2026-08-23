import { PrismaService } from '../prisma/prisma.service';
import {
  dashboardAttendanceOrganizationWhere,
  dashboardGradeOrganizationWhere,
  dashboardInvitationOrganizationWhere,
  dashboardOrganizationWhere,
  resolveAnalyticsDashboardScope,
} from './analytics-dashboard-scope.helper';
import {
  analyticsInvoiceCurrencyScope,
  analyticsMoneyDecimal,
  exactCollectionRate,
} from './analytics-finance-scope.helper';
import { FINANCE_VIEW_ROLES } from './dashboard-stats-roles';

/** School-scoped dashboard aggregate derived only from authenticated context. */
export async function getScopedDashboardStats(
  prisma: PrismaService,
  userId: string,
  roles: string[] = [],
) {
  const { tenantId, organizationId } = await resolveAnalyticsDashboardScope(
    prisma,
    userId,
  );
  const organizationWhere = dashboardOrganizationWhere(organizationId);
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
        ...dashboardInvitationOrganizationWhere(organizationId),
      },
    }),
  ]);

  const thirtyDaysAgo = new Date();
  thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
  const attendanceWhere = {
    tenant_id: tenantId,
    created_at: { gte: thirtyDaysAgo },
    ...dashboardAttendanceOrganizationWhere(organizationId),
  };
  const [attendanceStats, presentStats] = await Promise.all([
    prisma.attendance_entries.aggregate({
      where: attendanceWhere,
      _count: { id: true },
    }),
    prisma.attendance_entries.count({
      where: { ...attendanceWhere, status: 'present' },
    }),
  ]);
  const attendanceRate =
    attendanceStats._count.id > 0
      ? Math.round((presentStats / attendanceStats._count.id) * 100)
      : null;

  const { currency, currencyWhere } = await analyticsInvoiceCurrencyScope(
    prisma,
    tenantId,
  );
  const invoiceStats = await prisma.invoices.aggregate({
    where: {
      tenant_id: tenantId,
      status: { not: 'cancelled' },
      deleted_at: null,
      ...organizationWhere,
      ...currencyWhere,
    },
    _sum: { total_amount: true, amount_paid: true },
  });
  const totalInvoiced = analyticsMoneyDecimal(invoiceStats._sum.total_amount);
  const totalCollected = analyticsMoneyDecimal(invoiceStats._sum.amount_paid);

  const gradeWhere = {
    tenant_id: tenantId,
    deleted_at: null,
    ...dashboardGradeOrganizationWhere(organizationId),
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
  const canSeeFinance = roles.some((role) => FINANCE_VIEW_ROLES.includes(role));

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
          revenue: totalCollected.toNumber(),
          currency,
        }
      : {}),
  };
}
