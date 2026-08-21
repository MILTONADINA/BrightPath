import { Injectable, ForbiddenException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

const TREND_RECORD_PAGE_SIZE = 10000;

type AttendanceTrendRecord = Prisma.attendance_recordsGetPayload<{
  include: { attendance_entries: { select: { status: true } } };
}>;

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

    // attendance_records.date is @db.Date (date-only); the per-day buckets
    // below are UTC-keyed (toISOString). Anchor the query window start at UTC
    // midnight too so the gte boundary doesn't drift a day for non-UTC tenants.
    const endDate = new Date();
    const startDate = new Date();
    startDate.setUTCHours(0, 0, 0, 0);
    startDate.setUTCDate(startDate.getUTCDate() - days);

    const records: AttendanceTrendRecord[] = [];
    let cursor: string | undefined;
    for (;;) {
      const page: AttendanceTrendRecord[] =
        await this.prisma.attendance_records.findMany({
          // prisma-scan-allow-unbounded: the stable 10,000-row cursor is
          // exhausted. INV-TRUTH-004 forbids aggregating one capped page as
          // the complete daily trend when high-volume tenants exceed it.
          where: {
            tenant_id: user.tenant_id,
            date: { gte: startDate, lte: endDate },
          },
          include: { attendance_entries: { select: { status: true } } },
          orderBy: [{ created_at: 'asc' }, { id: 'asc' }],
          take: TREND_RECORD_PAGE_SIZE,
          ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
        });
      records.push(...page);
      if (page.length < TREND_RECORD_PAGE_SIZE) break;
      cursor = page[page.length - 1].id;
    }

    const trends: {
      date: string;
      displayDate: string;
      attendanceRate: number;
      present: number;
      absent: number;
    }[] = [];
    for (let i = days - 1; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const dateStr = d.toISOString().split('T')[0];

      let present = 0;
      let absent = 0;
      let total = 0;

      records.forEach((r) => {
        const rDateStr = new Date(r.date).toISOString().split('T')[0];
        if (rDateStr === dateStr) {
          r.attendance_entries.forEach((e) => {
            total++;
            if (e.status === 'present') present++;
            if (e.status === 'absent') absent++;
          });
        }
      });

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
