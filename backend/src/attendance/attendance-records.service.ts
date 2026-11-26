import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';
import { ATTENDANCE_ENTRIES_INCLUDE } from './attendance-entries-include';
import { runAttendanceSerializableTransaction } from './attendance-serializable-transaction.helper';
import { ATTENDANCE_RECORD_STATUS } from './attendance-record-status';
import {
  resolveMutableAttendanceRecordLeaf,
  resolveUpdatableAttendanceRecordLeaf,
} from './attendance-record-authz.helper';
import {
  createAttendanceRecord,
  assertCanMarkEntries,
} from './attendance-write-authz.helper';
import { assertSingleEntryEnrolled } from './attendance-entries-enrollment.helper';
import {
  assertRegisterEntriesEnrolledOnDate,
  auditRegisterApproval,
} from './attendance-register-update.helper';
import { assertCanApproveAttendanceRecord } from './attendance-approval-authz.helper';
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
    // Object-level authz and enrolment run inside the Serializable unit with the
    // write (INV-CONC-001), so a concurrent revocation or unenrolment cannot slip
    // between check and upsert. Privileged roles bypass; userId absent = internal
    // no-op. The cross-tenant FK guard already ran in the facade.
    return runAttendanceSerializableTransaction(this.prisma, async (tx) => {
      await assertCanMarkEntries(tx, [data], tenantId, userId, roles);
      await assertSingleEntryEnrolled(tx, data, tenantId);
      return upsertSingleAttendanceEntryWithVersion(tx, data, tenantId);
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
    // FR-016: the register's school leaf; every statement below predicates it.
    const organization_id = await resolveUpdatableAttendanceRecordLeaf(this.prisma, id, tenantId, data, userId, roles); // prettier-ignore
    const leaf = { tenant_id: tenantId, organization_id };
    // INV-AUTHZ-037: approving is a leadership act in the register's own school.
    await assertCanApproveAttendanceRecord(this.prisma, id, leaf, userId, data.status, roles); // prettier-ignore
    // An approved register is the official record and is never edited. The
    // status predicate sits in the UPDATE itself and reads the pre-update status,
    // so the transition INTO approved stays allowed. A moved day re-runs the
    // enrolment check (INV-TIME-004) in the same Serializable unit (INV-CONC-001).
    const updated = await runAttendanceSerializableTransaction(
      this.prisma,
      async (tx) => {
        if (data.date !== undefined) await assertRegisterEntriesEnrolledOnDate(tx, id, leaf, new Date(data.date)); // prettier-ignore
        const result = await tx.attendance_records.updateMany({
          where: {
            id,
            ...leaf,
            status: { not: ATTENDANCE_RECORD_STATUS.APPROVED },
          },
          data: {
            ...(data.date !== undefined ? { date: new Date(data.date) } : {}),
            ...(data.status !== undefined ? { status: data.status } : {}),
            ...(data.notes !== undefined ? { notes: data.notes } : {}),
          },
        });
        if (result.count > 0) await auditRegisterApproval(tx, id, tenantId, data.status, userId); // prettier-ignore
        return result;
      },
    );
    if (updated.count === 0) {
      throw new ConflictException(
        'Attendance register is approved or changed concurrently and cannot be changed',
      );
    }
    const record = await this.prisma.attendance_records.findFirst({
      where: { id, ...leaf },
      include: {
        classes: true,
        attendance_entries: ATTENDANCE_ENTRIES_INCLUDE,
      },
    });
    if (!record) {
      throw new ConflictException('Attendance register changed concurrently');
    }
    return record;
  }
  async removeRecord(
    id: string,
    tenantId: string,
    userId?: string,
    roles?: string[],
  ) {
    const organization_id = await resolveMutableAttendanceRecordLeaf(this.prisma, id, tenantId, userId, roles); // prettier-ignore
    // An approved register is the official record and is never hard-deleted.
    // The status predicate sits in the DELETE itself, so an approval committed
    // after the mutability check still blocks the delete.
    const removed = await this.prisma.attendance_records.deleteMany({
      where: {
        id,
        tenant_id: tenantId,
        organization_id,
        status: { not: ATTENDANCE_RECORD_STATUS.APPROVED },
      },
    });
    if (removed.count === 0) {
      throw new ConflictException(
        'Attendance register is approved or changed concurrently and cannot be deleted',
      );
    }
    return removed;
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
