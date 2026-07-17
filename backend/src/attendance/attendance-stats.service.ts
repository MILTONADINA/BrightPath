import { Injectable, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';

@Injectable()
export class AttendanceStatsService {
  constructor(private prisma: PrismaService) {}

  private async resolveTenant(userId: string): Promise<string> {
    const user = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    if (!user || !user.tenant_id)
      throw new ForbiddenException('User not found or no tenant associated');
    return user.tenant_id;
  }

  private buildStatsFromGroupBy(
    entries: { status: string | null; _count: { status: number } }[],
  ) {
    const stats: Record<string, number> = {
      present: 0,
      absent: 0,
      late: 0,
      excused: 0,
      total: 0,
    };
    entries.forEach((entry) => {
      if (entry.status) {
        stats[entry.status] = (stats[entry.status] ?? 0) + entry._count.status;
        stats.total += entry._count.status;
      }
    });
    return {
      ...stats,
      attendanceRate: stats.total > 0 ? (stats.present / stats.total) * 100 : 0,
    };
  }

  async getStudentStats(
    userId: string,
    studentId: string,
    startDate?: Date,
    endDate?: Date,
  ) {
    const tenantId = await this.resolveTenant(userId);

    const whereClause: Prisma.attendance_entriesWhereInput = {
      student_id: studentId,
      attendance_records: { tenant_id: tenantId },
    };
    if (startDate || endDate) {
      whereClause.attendance_records = {
        ...(whereClause.attendance_records as Prisma.attendance_recordsWhereInput),
        date: {
          ...(startDate ? { gte: startDate } : {}),
          ...(endDate ? { lte: endDate } : {}),
        },
      };
    }

    const entries = await this.prisma.attendance_entries.groupBy({
      by: ['status'],
      where: whereClause,
      _count: { status: true },
    });

    return this.buildStatsFromGroupBy(entries);
  }

  async getClassStats(userId: string, classId: string, date?: Date) {
    const tenantId = await this.resolveTenant(userId);

    const where: Prisma.attendance_entriesWhereInput = {
      attendance_records: {
        class_id: classId,
        tenant_id: tenantId,
        ...(date ? { date } : {}),
      },
    };

    const entries = await this.prisma.attendance_entries.groupBy({
      by: ['status'],
      where,
      _count: { status: true },
    });

    return this.buildStatsFromGroupBy(entries);
  }

  async getSchoolStats(userId: string, date?: Date) {
    const tenantId = await this.resolveTenant(userId);

    const where: Prisma.attendance_entriesWhereInput = {
      attendance_records: {
        tenant_id: tenantId,
        ...(date ? { date } : {}),
      },
    };

    const entries = await this.prisma.attendance_entries.groupBy({
      by: ['status'],
      where,
      _count: { status: true },
    });

    return this.buildStatsFromGroupBy(entries);
  }

  async getTeacherStats(userId: string, teacherId: string) {
    const tenantId = await this.resolveTenant(userId);

    // attendance_records.date is @db.Date (date-only). Build the 30-day-ago
    // boundary in UTC so the gte filter doesn't drift by a day for non-UTC
    // tenants (a server-local time component would compare against a
    // date-only column inconsistently near midnight).
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setUTCHours(0, 0, 0, 0);
    thirtyDaysAgo.setUTCDate(thirtyDaysAgo.getUTCDate() - 30);

    const recordsWhere: Prisma.attendance_recordsWhereInput = {
      tenant_id: tenantId,
      marked_by: teacherId,
      date: { gte: thirtyDaysAgo },
    };

    // Aggregate DB-side over the FULL 30-day window (no row cap). A teacher who
    // marked >200 classes in the window would otherwise be undercounted and
    // handed a biased attendance rate derived from only the first page.
    const [totalSessions, entries] = await Promise.all([
      this.prisma.attendance_records.count({ where: recordsWhere }),
      this.prisma.attendance_entries.groupBy({
        by: ['status'],
        where: { attendance_records: recordsWhere },
        _count: { status: true },
      }),
    ]);

    let presentCount = 0;
    let totalEntries = 0;

    entries.forEach((entry) => {
      const n = Number(entry._count.status) || 0;
      totalEntries += n;
      if (entry.status === 'present') presentCount += n;
    });

    return {
      totalSessions,
      pendingSessions: 0,
      markedSessions: totalSessions,
      attendanceRate:
        totalEntries > 0 ? (presentCount / totalEntries) * 100 : 0,
    };
  }
}
