import { ForbiddenException, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';
import {
  attendanceRecordOrganizationWhere,
  resolveAttendanceScope,
} from './attendance-organization-scope.helper';
import { attendanceRecordReadWhere } from './attendance-read-scope.helper';
import { computeAttendanceTeacherStats } from './attendance-teacher-stats.helper';
import { resolveAttendanceTeacherSchools } from './attendance-teacher-scope.helper';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';

const NO_TENANT = 'User not found or no tenant associated';

@Injectable()
export class AttendanceStatsService {
  constructor(private prisma: PrismaService) {}
  private async resolveTenant(userId: string): Promise<string> {
    const user = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    if (!user?.tenant_id) throw new ForbiddenException(NO_TENANT);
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
    roles: string[] = [],
  ) {
    const tenantId = await this.resolveTenant(userId);

    const endUserOnly =
      roles.length > 0 &&
      roles.every((role) => role === 'parent' || role === 'student');
    const recordScope = endUserOnly
      ? { tenant_id: tenantId }
      : await attendanceRecordReadWhere(this.prisma, tenantId, userId, roles);
    const whereClause: Prisma.attendance_entriesWhereInput = {
      student_id: studentId,
      attendance_records: recordScope,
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

  async getClassStats(
    userId: string,
    classId: string,
    date?: Date,
    roles: string[] = [],
  ) {
    const tenantId = await this.resolveTenant(userId);

    const where: Prisma.attendance_entriesWhereInput = {
      attendance_records: {
        ...(await attendanceRecordReadWhere(
          this.prisma,
          tenantId,
          userId,
          roles,
        )),
        class_id: classId,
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

  // INV-TENANCY-003: "school-wide" follows class.organization_id.
  async getSchoolStats(
    userId: string,
    date?: Date,
    scope?: ActorOrganizationScope,
  ) {
    const { tenantId, organizationId } = await resolveAttendanceScope(
      this.prisma,
      userId,
      NO_TENANT,
      scope,
    );
    const where: Prisma.attendance_entriesWhereInput = {
      attendance_records: {
        tenant_id: tenantId,
        ...attendanceRecordOrganizationWhere(organizationId),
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

  async getTeacherStats(
    userId: string,
    teacherId: string,
    scope?: ActorOrganizationScope,
  ) {
    const tenantId = await this.resolveTenant(userId);
    const organizationIds = await resolveAttendanceTeacherSchools(
      this.prisma,
      tenantId,
      userId,
      teacherId,
      scope,
    );
    return computeAttendanceTeacherStats(
      this.prisma,
      tenantId,
      teacherId,
      organizationIds,
    );
  }
}
