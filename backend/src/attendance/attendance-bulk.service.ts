import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  assertEntriesEnrolledInRecordClasses,
  validateStudentEnrollmentsForClass,
} from './attendance-entries-enrollment.helper';
import { upsertAttendanceEntriesInTransaction } from './attendance-entry-transaction.helper';
import { runAttendanceSerializableTransaction } from './attendance-serializable-transaction.helper';
import { requireAttendanceCaptureGrants } from './attendance-capture-grant.helper';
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
    userId?: string,
  ): Promise<void> {
    // FR-002: the capture grant before the refs are read, so a caller with
    // none gets one answer whether the register and learner ids exist or not.
    if (userId && entries.length > 0) {
      await requireAttendanceCaptureGrants(this.prisma, userId, tenantId);
    }
    return checkEntryRefsInTenant(this.prisma, entries, tenantId);
  }

  async bulkUpsertEntries(
    data: Prisma.attendance_entriesUncheckedCreateInput[],
    tenantId: string,
    userId?: string,
    roles?: string[],
  ) {
    if (data.length === 0) return [];
    await this.assertEntryRefsInTenant(data, tenantId, userId);
    // Assignment and enrolment checks run on the same Serializable transaction
    // client as the writes (INV-CONC-001): a check outside the unit could pass
    // against an assignment revoked before the write committed.
    return runAttendanceSerializableTransaction(this.prisma, async (tx) => {
      await assertCanMarkEntries(tx, data, tenantId, userId, roles);
      if (userId) {
        await assertEntriesEnrolledInRecordClasses(
          tx,
          data,
          tenantId,
          (ids, classId, tenant, attendanceDate) =>
            validateStudentEnrollmentsForClass(
              tx,
              ids,
              classId,
              tenant,
              attendanceDate,
            ),
        );
      }
      return upsertAttendanceEntriesInTransaction(
        tx,
        data,
        tenantId,
        undefined,
        userId,
      );
    });
  }
}
