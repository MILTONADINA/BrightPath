import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  assertEntriesEnrolledInRecordClasses,
  validateStudentEnrollmentsForClass,
} from './attendance-entries-enrollment.helper';
import { upsertAttendanceEntriesInTransaction } from './attendance-entry-transaction.helper';
import {
  assertCanMarkEntries,
  checkEntryRefsInTenant,
} from './attendance-write-authz.helper';

@Injectable()
export class AttendanceBulkService {
  constructor(private prisma: PrismaService) {}

  async validateStudentEnrollments(
    studentIds: string[],
    classId: string,
    tenantId: string,
    attendanceDate: Date,
  ): Promise<void> {
    return validateStudentEnrollmentsForClass(
      this.prisma,
      studentIds,
      classId,
      tenantId,
      attendanceDate,
    );
  }

  async assertEntryRefsInTenant(
    entries: Prisma.attendance_entriesUncheckedCreateInput[],
    tenantId: string,
  ): Promise<void> {
    return checkEntryRefsInTenant(this.prisma, entries, tenantId);
  }

  async bulkUpsertEntries(
    data: Prisma.attendance_entriesUncheckedCreateInput[],
    tenantId: string,
    userId?: string,
    roles?: string[],
  ) {
    if (data.length === 0) return [];
    await this.assertEntryRefsInTenant(data, tenantId);
    await assertCanMarkEntries(this.prisma, data, tenantId, userId, roles);
    if (userId) {
      await assertEntriesEnrolledInRecordClasses(
        this.prisma,
        data,
        tenantId,
        (ids, classId, tenant, attendanceDate) =>
          this.validateStudentEnrollments(ids, classId, tenant, attendanceDate),
      );
    }
    return this.prisma.$transaction((tx) =>
      upsertAttendanceEntriesInTransaction(tx, data, tenantId),
    );
  }
}
