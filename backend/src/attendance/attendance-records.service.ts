import { Injectable, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';
import { toTimeOfDay } from '../common/time-of-day.helper';
import {
  ATTENDANCE_ENTRIES_INCLUDE,
  ATTENDANCE_LIST_INCLUDE,
} from './attendance-entries-include';
import {
  assertAttendanceRecordMutable,
  assertAttendanceRecordUpdatable,
} from './attendance-record-authz.helper';
import {
  createAttendanceRecord,
  assertCanMarkEntries,
} from './attendance-write-authz.helper';
import { assertSingleEntryEnrolled } from './attendance-entries-enrollment.helper';

@Injectable()
export class AttendanceRecordsService {
  constructor(private prisma: PrismaService) {}
  // Delegates to the shared helper (tenant + object-level ownership authz +
  // insert) so this service stays under the 200-line cap; `roles` threads the
  // caller's roles for the assertCanMarkClass gate (privileged bypass).
  createRecord(
    userId: string,
    data: Prisma.attendance_recordsUncheckedCreateInput,
    roles?: string[],
  ) {
    return createAttendanceRecord(this.prisma, userId, data, roles);
  }
  async upsertEntry(
    data: Prisma.attendance_entriesUncheckedCreateInput,
    tenantId: string,
    userId?: string,
    roles?: string[],
  ) {
    // Object-level authz: a plain teacher may only upsert an entry into a class
    // they are assigned to (mirrors the bulk path via assertCanMarkEntries,
    // which resolves the class from the referenced attendance_record and asserts
    // ownership). Privileged roles bypass; userId absent = internal no-op. The
    // cross-tenant FK guard already ran in the facade before this call.
    await assertCanMarkEntries(this.prisma, [data], tenantId, userId, roles);
    // Enrolment check, same as the bulk path. Without it a single-entry write
    // can record attendance for a student who is not enrolled in the record's
    // class — the guard was added for the bulk endpoint and named this one in
    // its own docstring, but was never wired here.
    await assertSingleEntryEnrolled(this.prisma, data, tenantId);
    return this.prisma.$transaction(async (tx) => {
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
            arrival_time: toTimeOfDay(data.arrival_time),
          },
        });
      }
      return tx.attendance_entries.create({
        data: {
          ...data,
          tenant_id: tenantId,
          arrival_time: toTimeOfDay(data.arrival_time),
        },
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
    if (!user || !user.tenant_id)
      throw new ForbiddenException('User not found or no tenant associated');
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
        take,
        skip,
        include: ATTENDANCE_LIST_INCLUDE,
        orderBy: [{ date: 'desc' }, { id: 'desc' }],
      }),
      this.prisma.attendance_records.count({ where }),
    ]);
    return {
      data,
      meta: { total, page, limit: take, hasMore: page * take < total },
    };
  }
  async findStudentRecords(
    userId: string,
    studentId: string,
    fromDate?: Date,
    toDate?: Date,
  ) {
    const user = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    if (!user?.tenant_id)
      throw new ForbiddenException('User not found or no tenant associated');
    // Daily rows are attendance_entries under the class record; standalone `attendance` table is never written.
    const records: Prisma.attendance_recordsWhereInput = {
      tenant_id: user.tenant_id,
    };
    if (fromDate || toDate)
      records.date = {
        ...(fromDate ? { gte: fromDate } : {}),
        ...(toDate ? { lte: toDate } : {}),
      };
    const entries = await this.prisma.attendance_entries.findMany({
      where: { student_id: studentId, attendance_records: records },
      take: 366,
      select: { status: true, attendance_records: { select: { date: true } } },
      orderBy: { attendance_records: { date: 'desc' } },
    });
    return entries.map((e) => ({
      status: e.status,
      date: e.attendance_records.date.toISOString().slice(0, 10),
    }));
  }
  // Narrow allowlist (no spread) — a phantom field can never reach Prisma.
  async updateRecord(
    id: string,
    data: { date?: string; status?: string; notes?: string },
    tenantId: string,
    userId?: string,
    roles?: string[],
  ) {
    // Mutability AND the tenant-calendar day bound (INV-VERIFY-013).
    await assertAttendanceRecordUpdatable(this.prisma, id, tenantId, data, userId, roles); // prettier-ignore
    return this.prisma.attendance_records.update({
      where: { id },
      data: {
        ...(data.date !== undefined ? { date: new Date(data.date) } : {}),
        ...(data.status !== undefined ? { status: data.status } : {}),
        ...(data.notes !== undefined ? { notes: data.notes } : {}),
      },
      include: {
        classes: true,
        attendance_entries: ATTENDANCE_ENTRIES_INCLUDE,
      },
    });
  }
  async removeRecord(
    id: string,
    tenantId: string,
    userId?: string,
    roles?: string[],
  ) {
    await assertAttendanceRecordMutable(
      this.prisma,
      id,
      tenantId,
      userId,
      roles,
    );
    return this.prisma.attendance_records.deleteMany({
      where: { id, tenant_id: tenantId },
    });
  }
  async findOneRecord(id: string, tenantId: string) {
    return this.prisma.attendance_records.findFirst({
      where: { id, tenant_id: tenantId },
      include: { attendance_entries: ATTENDANCE_ENTRIES_INCLUDE },
    });
  }
}
