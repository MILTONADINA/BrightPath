import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { resolveTenantLocalDate } from '../common/tenant-timezone.util';
import { requireAppliedSchema } from '../common/pending-schema.helper';
import {
  effectiveMarkSql,
  REGISTER_CORRECTIONS,
} from './attendance-effective-mark.helper';
import {
  attendanceOrganizationSqlFilter,
  resolveAttendanceScope,
} from './attendance-organization-scope.helper';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';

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

  async getTrends(userId: string, days = 7, scope?: ActorOrganizationScope) {
    // INV-TENANCY-003: the portal documents this as "school-wide attendance
    // trends for a date range", but the aggregate grouped every register in the
    // TENANT by date — a school-A day at 100% was blended with school-B
    // absences. attendance_records has no organization_id of its own; the
    // school is reached through its class (classes.organization_id, NOT NULL).
    const { tenantId, organizationId } = await resolveAttendanceScope(
      this.prisma,
      userId,
      'Tenant not found',
      scope,
    );

    // attendance_records.date is @db.Date (date-only), so both SQL bounds and
    // output buckets must share the tenant's calendar-day authority. Server UTC
    // otherwise returns yesterday near midnight in UTC+ African zones. A
    // `days`-wide inclusive range begins `days - 1` days back; subtracting
    // `days` silently scanned an extra day (INV-TIME-001 / INV-VERIFY-013).
    const endDay = await resolveTenantLocalDate(this.prisma, tenantId);
    const endDate = new Date(`${endDay}T00:00:00.000Z`);
    const startDate = new Date(endDate);
    startDate.setUTCDate(startDate.getUTCDate() - (days - 1));
    const startDay = startDate.toISOString().slice(0, 10);

    // R121-20 — INV-TRUTH-006 / INV-VERIFY-013. R120 repaired a truncated
    // answer by paging the entire tenant/year (including every nested entry)
    // into memory with no ceiling. Aggregate in PostgreSQL instead: completeness
    // is retained while memory scales with day buckets, not attendance volume.
    const aggregates = await requireAppliedSchema(...REGISTER_CORRECTIONS, () =>
      this.prisma.$queryRaw<AttendanceTrendAggregate[]>(
        Prisma.sql`
            SELECT
              r.date,
              -- FR-002: named denominator = marked entries only. A missing
              -- learner has no row and an UNMARKED/blank status is excluded,
              -- so neither is ever counted as absent or as a non-present mark.
              COUNT(*) FILTER (
                WHERE m.status IS NOT NULL
                  AND m.status <> ''
                  AND lower(m.status) <> 'unmarked'
              ) AS total_entries,
              COUNT(*) FILTER (WHERE m.status = 'present') AS present_entries,
              COUNT(*) FILTER (WHERE m.status = 'absent') AS absent_entries
            FROM public.attendance_records AS r
            INNER JOIN public.attendance_entries AS e
              ON e.attendance_record_id = r.id
            CROSS JOIN LATERAL (SELECT ${effectiveMarkSql('e')} AS status) AS m
            WHERE r.tenant_id = ${tenantId}::uuid
              AND e.tenant_id = ${tenantId}::uuid
              AND r.date >= ${startDay}::date
              AND r.date <= ${endDay}::date
              ${attendanceOrganizationSqlFilter(organizationId)}
            GROUP BY r.date
          `,
      ),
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
      attendanceRate: number | null;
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

      const rate = total > 0 ? (present / total) * 100 : null;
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
        // INV-TENANCY-020: a day with no marked entries is no data, never 0%.
        attendanceRate: rate === null ? null : Math.round(rate * 10) / 10,
        present,
        absent,
      });
    }
    return trends;
  }
}
