import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  MISSING_TIMETABLE_ACTOR,
  resolveTimetableOrganizationScope,
  timetableEntryOrganizationWhere,
  timetableOrganizationWhere,
} from './timetable-organization-scope.helper';
import { TIMETABLE_WRITE_ROLES } from './timetable-policy.roles';

// Aggregate stats extracted from TimetableService for Q-10. Reads
// totals + active-timetable summary for the dashboard surface. Pure
// read path — only PrismaService.

@Injectable()
export class TimetableStatsService {
  constructor(private prisma: PrismaService) {}

  async getStats(tenantId: string, actorUserId = MISSING_TIMETABLE_ACTOR) {
    const scope = await resolveTimetableOrganizationScope(
      this.prisma,
      tenantId,
      actorUserId,
      TIMETABLE_WRITE_ROLES,
    );
    const [totalTimetables, activeTimetable, totalEntries] = await Promise.all([
      this.prisma.timetables.count({
        where: { tenant_id: tenantId, ...timetableOrganizationWhere(scope) },
      }),
      this.prisma.timetables.findFirst({
        where: {
          tenant_id: tenantId,
          is_active: true,
          ...timetableOrganizationWhere(scope),
        },
        select: { id: true, name: true },
      }),
      this.prisma.timetable_entries.count({
        where: {
          tenant_id: tenantId,
          ...timetableEntryOrganizationWhere(scope),
        },
      }),
    ]);

    return {
      totalTimetables,
      hasActive: !!activeTimetable,
      activeTimetableName: activeTimetable?.name ?? null,
      totalEntries,
    };
  }
}
