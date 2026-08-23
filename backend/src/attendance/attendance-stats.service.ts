import { ForbiddenException, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';
import { resolveTenantLocalDate } from '../common/tenant-timezone.util';
import {
  attendanceRecordOrganizationWhere,
  resolveAttendanceScope,
} from './attendance-organization-scope.helper';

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

  // INV-TENANCY-003: "school-wide" follows class.organization_id.
  async getSchoolStats(userId: string, date?: Date) {
    const { tenantId, organizationId } = await resolveAttendanceScope(
      this.prisma,
      userId,
      NO_TENANT,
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

  async getTeacherStats(userId: string, teacherId: string) {
    const tenantId = await this.resolveTenant(userId);

    // attendance_records.date is @db.Date. Resolve the tenant's end day once,
    // then derive an exact 30-day inclusive label window from it. Server UTC
    // chose the adjacent school day near midnight and `-30` scanned 31 dates
    // for a "30 day" figure (INV-TIME-001 / INV-VERIFY-013).
    const endDay = await resolveTenantLocalDate(this.prisma, tenantId);
    const start = new Date(`${endDay}T00:00:00.000Z`);
    start.setUTCDate(start.getUTCDate() - 29);
    const startDay = start.toISOString().slice(0, 10);

    // A session is marked only when the write transaction reached `completed`
    // AND contains one entry for every currently enrolled, live student in the
    // class. Draft, empty, and partially populated records remain pending. Keep
    // the classification and attendance-rate inputs in one uncapped DB aggregate.
    const [stats] = await this.prisma.$queryRaw<
      Array<{
        total_sessions: bigint | number;
        marked_sessions: bigint | number;
        present_entries: bigint | number;
        total_entries: bigint | number;
      }>
    >(Prisma.sql`
      WITH teacher_records AS (
        SELECT ar.id, ar.status, ar.class_id
        FROM public.attendance_records ar
        WHERE ar.tenant_id = ${tenantId}::uuid
          AND ar.marked_by = ${teacherId}::uuid
          AND ar.date >= ${startDay}::date
          AND ar.date <= ${endDay}::date
      ), session_counts AS (
        SELECT tr.id, tr.status,
          (SELECT COUNT(*) FROM public.attendance_entries ae
           WHERE ae.tenant_id = ${tenantId}::uuid
             AND ae.attendance_record_id = tr.id) AS entry_count,
          (SELECT COUNT(DISTINCT se.student_id)
           FROM public.class_sections cs
           JOIN public.student_enrollments se
             ON se.class_section_id = cs.id
            AND se.tenant_id = ${tenantId}::uuid
            AND se.deleted_at IS NULL
            AND se.status IN ('active', 'enrolled')
           JOIN public.students s
             ON s.id = se.student_id
            AND s.tenant_id = ${tenantId}::uuid
            AND s.deleted_at IS NULL
           WHERE cs.tenant_id = ${tenantId}::uuid
             AND (cs.class_id = tr.class_id OR cs.id = tr.class_id)
          ) AS required_count
        FROM teacher_records tr
      )
      SELECT COUNT(*) AS total_sessions,
        COUNT(*) FILTER (WHERE sc.status = 'completed'
          AND sc.required_count > 0 AND sc.entry_count = sc.required_count) AS marked_sessions,
        COALESCE(SUM(CASE WHEN sc.status = 'completed'
          AND sc.required_count > 0 AND sc.entry_count = sc.required_count
          THEN (SELECT COUNT(*) FROM public.attendance_entries ae
                WHERE ae.tenant_id = ${tenantId}::uuid
                  AND ae.attendance_record_id = sc.id
                  AND ae.status = 'present') ELSE 0 END), 0) AS present_entries,
        COALESCE(SUM(CASE WHEN sc.status = 'completed'
          AND sc.required_count > 0 AND sc.entry_count = sc.required_count
          THEN sc.entry_count ELSE 0 END), 0) AS total_entries
      FROM session_counts sc
    `);
    const totalSessions = Number(stats?.total_sessions ?? 0);
    const markedSessions = Number(stats?.marked_sessions ?? 0);
    const presentCount = Number(stats?.present_entries ?? 0);
    const totalEntries = Number(stats?.total_entries ?? 0);

    return {
      totalSessions,
      pendingSessions: totalSessions - markedSessions,
      markedSessions,
      attendanceRate:
        totalEntries > 0 ? (presentCount / totalEntries) * 100 : 0,
    };
  }
}
