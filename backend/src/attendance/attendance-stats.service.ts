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

    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    const records = await this.prisma.attendance_records.findMany({
      where: {
        tenant_id: tenantId,
        marked_by: teacherId,
        date: { gte: thirtyDaysAgo },
      },
      include: { attendance_entries: { select: { status: true } } },
      take: 200,
    });

    const totalSessions = records.length;
    let presentCount = 0;
    let totalEntries = 0;

    records.forEach((record) => {
      record.attendance_entries.forEach((entry) => {
        totalEntries++;
        if (entry.status === 'present') presentCount++;
      });
    });

    return {
      totalSessions,
      pendingSessions: 0,
      markedSessions: totalSessions,
      attendanceRate:
        totalEntries > 0 ? (presentCount / totalEntries) * 100 : 0,
    };
  }

  async getTrends(userId: string, days = 7) {
    const user = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    if (!user || !user.tenant_id)
      throw new ForbiddenException('Tenant not found');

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
        displayDate: d.toLocaleDateString('en-US', { weekday: 'short' }),
        attendanceRate: Math.round(rate * 10) / 10,
        present,
        absent,
      });
    }
    return trends;
  }
}
