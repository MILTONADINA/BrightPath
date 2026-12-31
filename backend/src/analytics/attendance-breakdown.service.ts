import { Injectable } from '@nestjs/common';
import {
  correctedMarkShifts,
  effectiveGroups,
} from '../attendance/attendance-effective-mark.helper';
import { PrismaService } from '../prisma/prisma.service';
import { StatsDashboardService } from './stats-dashboard.service';
import { AnalyticsAccessContext } from './analytics-access-scope.helper';

export interface AttendanceBreakdownSlice {
  status: string;
  label: string;
  count: number;
  /** Share of all recorded attendance entries, 0–100 (one decimal). */
  percentage: number;
}

export interface AttendanceBreakdown {
  total: number;
  slices: AttendanceBreakdownSlice[];
}

// The three statuses the Attendance Breakdown card surfaces, in display order.
const BREAKDOWN_STATUSES: ReadonlyArray<{ status: string; label: string }> = [
  { status: 'present', label: 'Present' },
  { status: 'absent', label: 'Absent' },
  { status: 'late', label: 'Late' },
];

/**
 * Aggregates real attendance entries into the present/absent/late breakdown
 * shown by apps/portal/src/components/analytics/AttendanceStatsCard.tsx.
 * Replaces the card's previously hardcoded 92.3/5.2/2.5 percentages. The
 * tenant is resolved from the caller's JWT (profiles.tenant_id), never trusted
 * from the request.
 */
@Injectable()
export class AttendanceBreakdownService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly dashboard: StatsDashboardService,
  ) {}

  async getAttendanceBreakdown(
    userId: string,
    context?: AnalyticsAccessContext,
  ): Promise<AttendanceBreakdown> {
    const tenantId =
      context?.tenantId ?? (await this.dashboard.getTenantId(userId));
    if (!tenantId) return { total: 0, slices: [] };

    const where = {
      tenant_id: tenantId,
      ...(context && !context.organizationScope.tenantWide
        ? {
            attendance_records: {
              classes: {
                organization_id: {
                  in: context.organizationScope.organizationIds,
                },
              },
            },
          }
        : {}),
    };
    const stored = await this.prisma.attendance_entries.groupBy({
      by: ['status'],
      where,
      _count: { _all: true },
    });
    const grouped = effectiveGroups(
      stored.map((g) => ({ status: g.status, marks: g._count._all })),
      await correctedMarkShifts(this.prisma, tenantId, where),
    );

    const counts = new Map<string, number>();
    let total = 0;
    grouped.forEach((g) => {
      const status = (g.status ?? 'unknown').trim().toLowerCase();
      const n = g.marks;
      counts.set(status, (counts.get(status) ?? 0) + n);
      total += n;
    });

    const slices = BREAKDOWN_STATUSES.map(({ status, label }) => {
      const count = counts.get(status) ?? 0;
      return {
        status,
        label,
        count,
        percentage: total > 0 ? Math.round((count / total) * 1000) / 10 : 0,
      };
    });

    return { total, slices };
  }
}
