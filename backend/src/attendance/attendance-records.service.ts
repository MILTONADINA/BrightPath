import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';
import { ATTENDANCE_ENTRIES_INCLUDE } from './attendance-entries-include';
import {
  assertAttendanceRecordMutable,
  assertAttendanceRecordUpdatable,
} from './attendance-record-authz.helper';
import {
  createAttendanceRecord,
  assertCanMarkEntries,
} from './attendance-write-authz.helper';
import { assertSingleEntryEnrolled } from './attendance-entries-enrollment.helper';
import { upsertSingleAttendanceEntryWithVersion } from './attendance-record-version.helper';
import {
  findAttendanceRecord,
  findAttendanceRecords,
  findStudentAttendanceRecords,
} from './attendance-record-read.helper';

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
    return this.prisma.$transaction((tx) =>
      upsertSingleAttendanceEntryWithVersion(tx, data, tenantId),
    );
  }
  async findAllRecords(
    userId: string,
    classId?: string,
    date?: Date,
    startDate?: Date,
    endDate?: Date,
    page = 1,
    limit = 25,
    roles: string[] = [],
  ) {
    return findAttendanceRecords(this.prisma, userId, {
      classId,
      date,
      startDate,
      endDate,
      page,
      limit,
      roles,
    });
  }
  async findStudentRecords(
    userId: string,
    studentId: string,
    fromDate?: Date,
    toDate?: Date,
    page = 1,
    limit = 25,
    roles: string[] = [],
  ) {
    return findStudentAttendanceRecords(this.prisma, userId, studentId, {
      fromDate,
      toDate,
      page,
      limit,
      roles,
    });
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
  async findOneRecord(
    id: string,
    tenantId: string,
    userId: string,
    roles: string[] = [],
  ) {
    const record = await findAttendanceRecord(
      this.prisma,
      id,
      tenantId,
      userId,
      roles,
    );
    if (!record) throw new NotFoundException('Attendance record not found');
    return record;
  }
}
