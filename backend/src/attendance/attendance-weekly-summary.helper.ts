import { PrismaService } from '../prisma/prisma.service';

// justified: `total*` here are attendance HEAD-COUNTS and a percentage, not
// money — no Decimal column is involved anywhere in this file.
export interface AttendanceWeeklySummary {
  totalRecords: number;
  totalPresent: number;
  totalAbsent: number;
  totalLate: number;
  attendanceRate: number;
}

/**
 * Weekly tenant attendance summary (last 7 days) for AttendanceSummaryCards.
 *
 * Extracted from AttendanceSessionsService verbatim so that service stays under
 * the 200-line service cap now that createSession carries the tenant-day guard
 * (R113-37 completion). Behaviour is unchanged: the caller resolves the tenant,
 * this only aggregates.
 *
 * Both the entries filter AND the joined records filter carry tenant_id — the
 * backend Prisma role is service_role and BYPASSES RLS, so the explicit scope on
 * each side is the only isolation this aggregate has.
 */
export async function computeWeeklySummary(
  prisma: PrismaService,
  tenantId: string,
): Promise<AttendanceWeeklySummary> {
  const weekAgo = new Date();
  weekAgo.setUTCHours(0, 0, 0, 0);
  weekAgo.setUTCDate(weekAgo.getUTCDate() - 7);

  const grouped = await prisma.attendance_entries.groupBy({
    by: ['status'],
    where: {
      tenant_id: tenantId,
      attendance_records: { tenant_id: tenantId, date: { gte: weekAgo } },
    },
    _count: { status: true },
  });

  let totalPresent = 0;
  let totalAbsent = 0;
  let totalLate = 0;
  let totalRecords = 0;
  for (const g of grouped) {
    const n = g._count.status;
    totalRecords += n;
    if (g.status === 'present') totalPresent += n;
    else if (g.status === 'absent') totalAbsent += n;
    else if (g.status === 'late') totalLate += n;
  }
  return {
    totalRecords,
    totalPresent,
    totalAbsent,
    totalLate,
    attendanceRate:
      totalRecords > 0
        ? Math.round((totalPresent / totalRecords) * 1000) / 10
        : 0,
  };
}
