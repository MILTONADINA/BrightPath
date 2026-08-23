import { PrismaService } from '../prisma/prisma.service';
import {
  analyticsInvoiceCurrencyScope,
  analyticsMoneyDecimal,
  exactCollectionRate,
} from './analytics-finance-scope.helper';

/** Complete tenant data snapshot supplied to Gemini and the local fallback. */
export async function gatherInsightsTenantData(
  prisma: PrismaService,
  tenantId: string,
) {
  const { currency, currencyWhere } = await analyticsInvoiceCurrencyScope(
    prisma,
    tenantId,
  );
  const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
  const attendanceWindow = {
    tenant_id: tenantId,
    created_at: { gte: thirtyDaysAgo },
  };
  const gradeWhere = {
    deleted_at: null,
    tenant_id: tenantId,
    created_at: { gte: thirtyDaysAgo },
  };
  const invoiceWhere = {
    tenant_id: tenantId,
    deleted_at: null,
    ...currencyWhere,
  };

  // Every figure is aggregated over the complete matching set DB-side. A
  // capped findMany page would be an unordered, biased sample.
  const [
    studentCount,
    totalPresent,
    totalAbsent,
    gradeStats,
    failingStudents,
    invoiceStats,
    overdueCount,
  ] = await Promise.all([
    prisma.students.count({
      where: {
        tenant_id: tenantId,
        deleted_at: null,
        current_status: 'active',
      },
    }),
    prisma.attendance_entries.count({
      where: { ...attendanceWindow, status: 'present' },
    }),
    prisma.attendance_entries.count({
      where: { ...attendanceWindow, status: 'absent' },
    }),
    prisma.grades.aggregate({
      where: gradeWhere,
      _avg: { percentage: true },
      _count: { _all: true },
    }),
    prisma.grades.count({
      where: { ...gradeWhere, percentage: { lt: 50 } },
    }),
    prisma.invoices.aggregate({
      where: invoiceWhere,
      _sum: { total_amount: true, amount_paid: true },
    }),
    prisma.invoices.count({
      where: { ...invoiceWhere, status: 'overdue' },
    }),
  ]);

  const attendanceRate =
    totalPresent + totalAbsent > 0
      ? Math.round((totalPresent / (totalPresent + totalAbsent)) * 100)
      : 0;
  const gradeCount = gradeStats._count._all;
  const avgScore =
    gradeCount > 0 ? Math.round(Number(gradeStats._avg.percentage || 0)) : 0;
  const totalInvoiced = analyticsMoneyDecimal(invoiceStats._sum.total_amount);
  const totalCollected = analyticsMoneyDecimal(invoiceStats._sum.amount_paid);

  return {
    currency,
    studentCount,
    attendanceRate,
    totalPresent,
    totalAbsent,
    avgScore,
    gradeCount,
    collectionRate: exactCollectionRate(totalCollected, totalInvoiced),
    // Decimal arithmetic internally; numbers only at the established JSON
    // response boundary, with fractional invoice units retained.
    totalInvoiced: totalInvoiced.toNumber(),
    totalCollected: totalCollected.toNumber(),
    outstanding: totalInvoiced.minus(totalCollected).toNumber(),
    overdueCount,
    failingStudents,
  };
}
