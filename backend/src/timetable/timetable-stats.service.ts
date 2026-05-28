import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

// Aggregate stats extracted from TimetableService for Q-10. Reads
// totals + active-timetable summary for the dashboard surface. Pure
// read path — only PrismaService.

@Injectable()
export class TimetableStatsService {
  constructor(private prisma: PrismaService) {}

  async getStats(tenantId: string) {
    const [totalTimetables, activeTimetable, totalEntries] = await Promise.all([
      this.prisma.timetables.count({ where: { tenant_id: tenantId } }),
      this.prisma.timetables.findFirst({
        where: { tenant_id: tenantId, is_active: true },
        select: { id: true, name: true },
      }),
      this.prisma.timetable_entries.count({ where: { tenant_id: tenantId } }),
    ]);

    return {
      totalTimetables,
      hasActive: !!activeTimetable,
      activeTimetableName: activeTimetable?.name ?? null,
      totalEntries,
    };
  }
}
