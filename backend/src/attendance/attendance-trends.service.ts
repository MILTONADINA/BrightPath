import { Injectable, ForbiddenException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { resolveTenantLocalDate } from '../common/tenant-timezone.util';

type AttendanceTrendAggregate = {
  date: Date;
  total_entries: bigint;
  present_entries: bigint;
  absent_entries: bigint;
};

// Daily attendance trend aggregator extracted from
// AttendanceStatsService for Q-10. Reads N days of attendance
// records, then walks day-by-day from oldest to newest building a
// presence/absence rate series for charts.

@Injectable()
export class AttendanceTrendsService {
  constructor(private prisma: PrismaService) {}

  async getTrends(userId: string, days = 7) {
    const user = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    if (!user || !user.tenant_id)
      throw new ForbiddenException('Tenant not found');

    // attendance_records.date is @db.Date (date-only), so both SQL bounds and
    // output buckets must share the tenant's calendar-day authority. Server UTC
    // otherwise returns yesterday near midnight in UTC+ African zones. A
    // `days`-wide inclusive range begins `days - 1` days back; subtracting
    // `days` silently scanned an extra day (INV-TIME-001 / INV-VERIFY-013).
    const endDay = await resolveTenantLocalDate(this.prisma, user.tenant_id);
    const endDate = new Date(`${endDay}T00:00:00.000Z`);
    const startDate = new Date(endDate);
    startDate.setUTCDate(startDate.getUTCDate() - (days - 1));
    const startDay = startDate.toISOString().slice(0, 10);

    // R121-20 — INV-TRUTH-006 / INV-VERIFY-013. R120 repaired a truncated
    // answer by paging the entire tenant/year (including every nested entry)
    // into memory with no ceiling. Aggregate in PostgreSQL instead: completeness
    // is retained while memory scales with day buckets, not attendance volume.
    const aggregates = await this.prisma.$queryRaw<AttendanceTrendAggregate[]>(
      Prisma.sql`
        SELECT
          r.date,
          COUNT(*) AS total_entries,
          COUNT(*) FILTER (WHERE e.status = 'present') AS present_entries,
          COUNT(*) FILTER (WHERE e.status = 'absent') AS absent_entries
        FROM public.attendance_records AS r
        INNER JOIN public.attendance_entries AS e
          ON e.attendance_record_id = r.id
        WHERE r.tenant_id = ${user.tenant_id}::uuid
          AND e.tenant_id = ${user.tenant_id}::uuid
          AND r.date >= ${startDay}::date
          AND r.date <= ${endDay}::date
        GROUP BY r.date
      `,
    );
    const byDate = new Map<
      string,
      { total: number; present: number; absent: number }
    >();
    for (const row of aggregates) {
      const date = row.date.toISOString().slice(0, 10);
      byDate.set(date, {
        total: Number(row.total_entries),
        present: Number(row.present_entries),
        absent: Number(row.absent_entries),
      });
    }

    const trends: {
      date: string;
      displayDate: string;
      attendanceRate: number;
      present: number;
      absent: number;
    }[] = [];
    for (let i = days - 1; i >= 0; i--) {
      const d = new Date(endDate);
      d.setUTCDate(endDate.getUTCDate() - i);
      const dateStr = d.toISOString().slice(0, 10);

      const { total, present, absent } = byDate.get(dateStr) ?? {
        total: 0,
        present: 0,
        absent: 0,
      };

      const rate = total > 0 ? (present / total) * 100 : 0;
      trends.push({
        date: dateStr,
        // R71: label by the weekday of the bar's OWN date bucket (dateStr, a UTC
        // calendar date whose weekday is absolute). The old code applied the
        // tenant tz to the live wall-clock instant `d`, shifting the label a day
        // ahead of its data during the local-pre-midnight UTC window.
        displayDate: new Date(`${dateStr}T12:00:00Z`).toLocaleDateString(
          'en-US',
          { weekday: 'short', timeZone: 'UTC' },
        ),
        attendanceRate: Math.round(rate * 10) / 10,
        present,
        absent,
      });
    }
    return trends;
  }
}
