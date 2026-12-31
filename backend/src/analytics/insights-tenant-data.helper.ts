import {
  correctedMarkShifts,
  effectiveCount,
} from '../attendance/attendance-effective-mark.helper';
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
    storedPresent,
    storedAbsent,
    gradeStats,
    failingStudents,
    invoiceStats,
    overdueCount,
    shifts,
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
    correctedMarkShifts(prisma, tenantId, attendanceWindow),
  ]);
  const totalPresent = effectiveCount(storedPresent, shifts, 'present');
  const totalAbsent = effectiveCount(storedAbsent, shifts, 'absent');

  const attendanceRate =
    totalPresent + totalAbsent > 0
      ? Math.round((totalPresent / (totalPresent + totalAbsent)) * 100)
      : null; // FR-019: no records is unmeasured, never 0%.
  const gradeCount = gradeStats._count._all;
  const avgScore =
    gradeCount > 0 ? Math.round(Number(gradeStats._avg.percentage || 0)) : null;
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
    collectionRate: totalInvoiced.greaterThan(0)
      ? exactCollectionRate(totalCollected, totalInvoiced)
      : null,
    totalInvoiced: totalInvoiced.toFixed(2),
    totalCollected: totalCollected.toFixed(2),
    outstanding: totalInvoiced.minus(totalCollected).toFixed(2),
    overdueCount,
    failingStudents,
  };
}
