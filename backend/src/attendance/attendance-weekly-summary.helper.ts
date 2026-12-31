import { PrismaService } from '../prisma/prisma.service';
import { resolveTenantLocalDate } from '../common/tenant-timezone.util';
import { Prisma } from '@prisma/client';
import {
  correctedMarkShifts,
  effectiveGroups,
} from './attendance-effective-mark.helper';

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
  recordScope: Prisma.attendance_recordsWhereInput = { tenant_id: tenantId },
): Promise<AttendanceWeeklySummary> {
  // `attendance_records.date` is @db.Date: the seven-day window starts six
  // calendar days before the tenant's today. Server UTC picked the adjacent
  // school day near midnight and subtracting seven admitted eight dates
  // (INV-TIME-001 / INV-VERIFY-013).
  const endDay = await resolveTenantLocalDate(prisma, tenantId);
  const weekStart = new Date(`${endDay}T00:00:00.000Z`);
  weekStart.setUTCDate(weekStart.getUTCDate() - 6);

  const where: Prisma.attendance_entriesWhereInput = {
    tenant_id: tenantId,
    attendance_records: {
      ...recordScope,
      date: { gte: weekStart, lte: new Date(`${endDay}T00:00:00.000Z`) },
    },
  };
  const stored = await prisma.attendance_entries.groupBy({
    by: ['status'],
    where,
    _count: { status: true },
  });
  const grouped = effectiveGroups(
    stored.map((g) => ({ status: g.status, marks: g._count.status })),
    await correctedMarkShifts(prisma, tenantId, where),
  );

  let totalPresent = 0;
  let totalAbsent = 0;
  let totalLate = 0;
  let totalRecords = 0;
  // FR-002: the named denominator (totalRecords) is marked entries only. A
  // missing learner has no row and an UNMARKED/blank status is excluded, so
  // neither ever counts as absent or drags the rate down.
  for (const g of grouped) {
    const n = g.marks;
    if (!g.status || g.status.toLowerCase() === 'unmarked') continue;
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
