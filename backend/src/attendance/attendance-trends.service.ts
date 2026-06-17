import { Injectable, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { resolveTenantTimezone } from '../common/tenant-timezone.util';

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

    // R75: the day-bucket matching below is already UTC-consistent (both sides
    // use toISOString day keys); only the human weekday LABEL needs the tenant
    // timezone so an EAT tenant near midnight isn't shown the previous weekday.
    const tz = await resolveTenantTimezone(this.prisma, user.tenant_id);

    const endDate = new Date();
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - days);

    const records = await this.prisma.attendance_records.findMany({
      where: {
        tenant_id: user.tenant_id,
        date: { gte: startDate, lte: endDate },
      },
      include: { attendance_entries: { select: { status: true } } },
      take: 10000,
    });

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
        displayDate: d.toLocaleDateString('en-US', {
          weekday: 'short',
          timeZone: tz,
        }),
        attendanceRate: Math.round(rate * 10) / 10,
        present,
        absent,
      });
    }
    return trends;
  }
}
