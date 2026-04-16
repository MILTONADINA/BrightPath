import { Injectable, Logger, ForbiddenException, Inject, forwardRef } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { Prisma, attendance_entries } from '@prisma/client';
import { NotificationService } from '../notifications/notification.service';

@Injectable()
export class AttendanceService {
  private readonly logger = new Logger(AttendanceService.name);

  constructor(
    private prisma: PrismaService,
    private notificationService: NotificationService,
    @Inject(forwardRef(() => AuditService)) private auditService: AuditService,
  ) {}

  async createRecord(
    userId: string,
    data: Prisma.attendance_recordsUncheckedCreateInput,
  ) {
    const user = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });

    if (!user || !user.tenant_id) {
      throw new ForbiddenException('User not found or no tenant associated');
    }

    return this.prisma.attendance_records.create({
      data: {
        class_id: data.class_id,
        date: new Date(data.date as unknown as string),
        notes: data.notes,
        tenant_id: user.tenant_id,
        marked_by: userId,
        marked_at: new Date(),
      },
    });
  }

  async upsertEntry(data: Prisma.attendance_entriesUncheckedCreateInput, tenantId: string) {
    return this.prisma.$transaction(async (tx) => {
      // Check if entry exists for this record and student (tenant-scoped)
      const existing = await tx.attendance_entries.findFirst({
        where: {
          attendance_record_id: data.attendance_record_id,
          student_id: data.student_id,
          tenant_id: tenantId,
        },
      });

      if (existing) {
        return tx.attendance_entries.update({
          where: { id: existing.id },
          data: {
            status: data.status,
            notes: data.notes,
            arrival_time: data.arrival_time,
          },
        });
      }

      return tx.attendance_entries.create({ data: { ...data, tenant_id: tenantId } });
    });
  }

  async validateStudentEnrollments(studentIds: string[], classId: string, tenantId: string): Promise<void> {
    if (!studentIds.length) return;
    const enrollments = await this.prisma.student_enrollments.findMany({
      where: {
        student_id: { in: studentIds },
        class_section_id: classId,
        tenant_id: tenantId,
        status: 'enrolled',
        deleted_at: null,
      },
      select: { student_id: true },
      take: 500,
    });
    const enrolledIds = new Set(enrollments.map(e => e.student_id));
    const unenrolled = studentIds.filter(id => !enrolledIds.has(id));
    if (unenrolled.length > 0) {
      throw new DomainException(ErrorCode.STUDENT_NOT_ENROLLED, `Students not enrolled in this class: ${unenrolled.join(', ')}`, { unenrolledStudentIds: unenrolled });
    }
  }

  async bulkUpsertEntries(
    data: Prisma.attendance_entriesUncheckedCreateInput[],
    tenantId: string,
  ) {
    if (data.length === 0) return [];

    return this.prisma.$transaction(async (tx) => {
      // Batch-fetch all existing entries in a single query
      const studentIds = data.map((e) => e.student_id);
      const recordIds = [...new Set(data.map((e) => e.attendance_record_id))];

      const existingEntries = await tx.attendance_entries.findMany({
        where: {
          attendance_record_id: { in: recordIds },
          student_id: { in: studentIds },
          tenant_id: tenantId,
        },
        take: 500,
      });

      // Build a lookup map keyed by "recordId|studentId"
      const existingMap = new Map(
        existingEntries.map((e) => [`${e.attendance_record_id}|${e.student_id}`, e]),
      );

      // Partition into updates vs creates
      const toUpdate: { id: string; status: string | undefined; notes: string | undefined | null; arrival_time: unknown }[] = [];
      const toCreate: Prisma.attendance_entriesUncheckedCreateInput[] = [];

      for (const entry of data) {
        const key = `${entry.attendance_record_id}|${entry.student_id}`;
        const existing = existingMap.get(key);
        if (existing) {
          toUpdate.push({
            id: existing.id,
            status: entry.status as string | undefined,
            notes: entry.notes as string | undefined | null,
            arrival_time: entry.arrival_time,
          });
        } else {
          toCreate.push({ ...entry, tenant_id: tenantId });
        }
      }

      // Batch update existing entries
      if (toUpdate.length > 0) {
        await Promise.all(
          toUpdate.map((u) =>
            tx.attendance_entries.update({
              where: { id: u.id },
              data: { status: u.status, notes: u.notes as string | undefined, arrival_time: u.arrival_time as string | undefined },
            }),
          ),
        );
      }

      // Batch create new entries
      if (toCreate.length > 0) {
        await tx.attendance_entries.createMany({ data: toCreate });
      }

      // Return all entries for the given records
      return tx.attendance_entries.findMany({
        where: {
          attendance_record_id: { in: recordIds },
          student_id: { in: studentIds },
          tenant_id: tenantId,
        },
        take: 500,
      });
    });
  }

  async findAllRecords(
    userId: string,
    classId?: string,
    date?: Date,
    startDate?: Date,
    endDate?: Date,
    page = 1,
    limit = 25,
  ) {
    const user = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });

    if (!user || !user.tenant_id) {
      throw new ForbiddenException('User not found or no tenant associated');
    }

    const where: Prisma.attendance_recordsWhereInput = {
      tenant_id: user.tenant_id,
    };
    if (classId) where.class_id = classId;
    if (date) {
      where.date = date;
    } else if (startDate || endDate) {
      where.date = {
        ...(startDate ? { gte: startDate } : {}),
        ...(endDate ? { lte: endDate } : {}),
      };
    }

    const take = Math.min(limit, 100);
    const skip = (page - 1) * take;

    const [data, total] = await Promise.all([
      this.prisma.attendance_records.findMany({
        where,
        take: take,
        skip: skip,
        include: {
          classes: true,
          attendance_entries: {
            include: {
              students: { select: { id: true, first_name: true, last_name: true, admission_number: true } },
            },
          },
        },
        orderBy: { date: 'desc' },
      }),
      this.prisma.attendance_records.count({ where }),
    ]);

    return {
      data,
      meta: {
        total,
        page,
        limit: take,
        hasMore: page * take < total,
      },
    };
  }

  async updateRecord(
    id: string,
    data: Prisma.attendance_recordsUncheckedUpdateInput,
    tenantId: string,
  ) {
    // Verify the record belongs to the caller's tenant before updating
    const record = await this.prisma.attendance_records.findFirst({
      where: { id, tenant_id: tenantId },
    });
    if (!record) {
      throw new DomainException(ErrorCode.RESOURCE_NOT_FOUND, 'Attendance record not found or access denied', { recordId: id });
    }

    return this.prisma.attendance_records.update({
      where: { id },
      data,
      include: {
        classes: true,
        attendance_entries: {
          include: {
            students: true,
          },
        },
      },
    });
  }

  async removeRecord(id: string, tenantId: string) {
    // Verify the record belongs to the caller's tenant before deleting
    const record = await this.prisma.attendance_records.findFirst({
      where: { id, tenant_id: tenantId },
    });
    if (!record) {
      throw new DomainException(ErrorCode.RESOURCE_NOT_FOUND, 'Attendance record not found or access denied', { recordId: id });
    }

    return this.prisma.attendance_records.deleteMany({
      where: { id, tenant_id: tenantId },
    });
  }

  // Statistics
  async getStudentStats(
    userId: string,
    studentId: string,
    startDate?: Date,
    endDate?: Date,
  ) {
    const user = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });

    if (!user || !user.tenant_id) {
      throw new ForbiddenException('User not found or no tenant associated');
    }

    const whereClause: Prisma.attendance_entriesWhereInput = {
      student_id: studentId,
      attendance_records: {
        tenant_id: user.tenant_id,
      },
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

    const stats: Record<string, number> = {
      present: 0,
      absent: 0,
      late: 0,
      excused: 0,
      total: 0,
    };

    entries.forEach((entry) => {
      if (entry.status) {
        const status = entry.status;
        const count = entry._count.status;
        stats[status] = count;
        stats.total += count;
      }
    });

    return {
      ...stats,
      attendanceRate: stats.total > 0 ? (stats.present / stats.total) * 100 : 0,
    };
  }

  async getClassStats(userId: string, classId: string, date?: Date) {
    const user = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });

    if (!user || !user.tenant_id) {
      throw new ForbiddenException('User not found or no tenant associated');
    }

    const where: Prisma.attendance_entriesWhereInput = {
      attendance_records: {
        class_id: classId,
        tenant_id: user.tenant_id,
        ...(date ? { date } : {}),
      },
    };

    const entries = await this.prisma.attendance_entries.groupBy({
      by: ['status'],
      where,
      _count: { status: true },
    });

    const stats: Record<string, number> = {
      present: 0,
      absent: 0,
      late: 0,
      excused: 0,
      total: 0,
    };

    entries.forEach((entry) => {
      if (entry.status) {
        const status = entry.status;
        const count = entry._count.status;
        if (typeof stats[status] === 'undefined') stats[status] = 0;
        stats[status] = count;
        stats.total += count;
      }
    });

    return {
      ...stats,
      attendanceRate: stats.total > 0 ? (stats.present / stats.total) * 100 : 0,
    };
  }

  async getSchoolStats(userId: string, date?: Date) {
    const user = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });

    if (!user || !user.tenant_id) {
      throw new ForbiddenException('User not found or no tenant associated');
    }

    const where: Prisma.attendance_entriesWhereInput = {
      attendance_records: {
        tenant_id: user.tenant_id,
        ...(date ? { date } : {}),
      },
    };

    const entries = await this.prisma.attendance_entries.groupBy({
      by: ['status'],
      where,
      _count: { status: true },
    });

    const stats: Record<string, number> = {
      present: 0,
      absent: 0,
      late: 0,
      excused: 0,
      total: 0,
    };

    entries.forEach((entry) => {
      if (entry.status) {
        const status = entry.status;
        const count = entry._count.status;
        if (typeof stats[status] === 'undefined') stats[status] = 0;
        stats[status] = count;
        stats.total += count;
      }
    });

    return {
      ...stats,
      attendanceRate: stats.total > 0 ? (stats.present / stats.total) * 100 : 0,
    };
  }

  async getTeacherStats(userId: string, teacherId: string) {
    const user = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });

    if (!user || !user.tenant_id) {
      throw new ForbiddenException('User not found or no tenant associated');
    }

    // Get stats for sessions marked by this teacher in the last 30 days
    // We count 'attendance_records' where marked_by = teacherId
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    const records = await this.prisma.attendance_records.findMany({
      where: {
        tenant_id: user.tenant_id,
        marked_by: teacherId,
        date: { gte: thirtyDaysAgo },
      },
      include: {
        attendance_entries: {
          select: { status: true },
        },
      },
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

    // Average attendance rate of students in classes marked by this teacher
    // This is useful to see if students are showing up to their classes.
    const averageAttendanceRate =
      totalEntries > 0 ? (presentCount / totalEntries) * 100 : 0;

    // We can't easily calculate pendingSessions without a timetable model linking teachers to classes/times.
    // For now, we return 0.
    return {
      totalSessions,
      pendingSessions: 0,
      markedSessions: totalSessions,
      attendanceRate: averageAttendanceRate,
    };
  }

  async findOneRecord(id: string, tenantId: string) {
    return this.prisma.attendance_records.findFirst({
      where: { id, tenant_id: tenantId },
      include: {
        attendance_entries: {
          include: {
            students: true,
          },
        },
      },
    });
  }
  async markBulkAttendance(
    userId: string,
    classId: string,
    date: Date,
    studentIds: string[],
    status: string,
  ) {
    const user = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });

    if (!user || !user.tenant_id) {
      throw new ForbiddenException('User not found or no tenant associated');
    }

    // Validate all students are enrolled in this class
    await this.validateStudentEnrollments(studentIds, classId, user.tenant_id);

    // 1. Find or create record
    let record = await this.prisma.attendance_records.findUnique({
      where: {
        tenant_id_class_id_date: {
          tenant_id: user.tenant_id,
          class_id: classId,
          date: date,
        },
      },
    });

    if (!record) {
      record = await this.prisma.attendance_records.create({
        data: {
          tenant_id: user.tenant_id,
          class_id: classId,
          date: date,
          marked_by: userId,
          marked_at: new Date(),
          status: 'completed',
        },
      });
    }

    // 2. Upsert entries
    const entries: Prisma.attendance_entriesUncheckedCreateInput[] =
      studentIds.map((studentId) => ({
        tenant_id: user.tenant_id!,
        attendance_record_id: record.id,
        student_id: studentId,
        status: status,
      }));

    const results = await this.bulkUpsertEntries(entries, user.tenant_id!);

    // Fire-and-forget: audit log
    this.auditService.log({
      tenantId: user.tenant_id!,
      userId,
      action: 'CREATE',
      resourceType: 'BulkAttendance',
      resourceId: record.id,
      changes: { classId, date: date.toISOString(), studentCount: studentIds.length, status },
    });

    // 3. Fire-and-forget: notify parents of absent students
    // Notification failure must NEVER affect attendance save
    // Batch-fetch student names to avoid N+1 queries
    if (status === 'absent') {
      (async () => {
        try {
          const students = await this.prisma.students.findMany({
            where: { id: { in: studentIds }, tenant_id: user.tenant_id! },
            select: { id: true, first_name: true, last_name: true },
            take: 500,
          });
          const nameMap = new Map(students.map(s => [s.id, `${s.first_name} ${s.last_name}`]));

          await Promise.allSettled(
            studentIds.map(async (studentId) => {
              const name = nameMap.get(studentId);
              if (name) {
                await this.notificationService.notifyAbsence(
                  studentId,
                  user.tenant_id!,
                  { date: date.toISOString().split('T')[0], studentName: name },
                );
              }
            }),
          );
        } catch (e) {
          this.logger.warn(`Failed to notify absent students: ${e}`);
        }
      })(); // Fire-and-forget
    }

    return results;
  }
  async getTrends(userId: string, days: number = 7) {
    const user = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });

    if (!user || !user.tenant_id) throw new ForbiddenException('Tenant not found');

    const endDate = new Date();
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - days);

    const records = await this.prisma.attendance_records.findMany({
      where: {
        tenant_id: user.tenant_id,
        date: { gte: startDate, lte: endDate },
      },
      include: {
        attendance_entries: { select: { status: true } },
      },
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

      // Optimized in-memory aggregation
      records.forEach((r) => {
        const rDate = new Date(r.date);
        const rDateStr = rDate.toISOString().split('T')[0];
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
