import { ConflictException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { upsertAttendanceEntriesInTransaction } from './attendance-entry-transaction.helper';
import { resolveAttendanceClassOrganizationFromSnapshot } from './attendance-class-ownership.helper';
import { ATTENDANCE_RECORD_STATUS } from './attendance-record-status';
import type { AttendanceMarkAuthorization } from './attendance-mark-authorization.helper';
import { validateStudentEnrollmentsForClass } from './attendance-entries-enrollment.helper';
import { runAttendanceSerializableTransaction } from './attendance-serializable-transaction.helper';
import { assertAttendanceLeaf } from './attendance-leaf-scope.helper';
import { isAttendanceGuardianAbsenceNoticeApproved } from './attendance-guardian-notice-policy.helper';
import { enqueueAbsenceAlerts } from './attendance-absence-alert.helper';

export async function commitBulkAttendance(
  prisma: PrismaService,
  args: {
    authorization: AttendanceMarkAuthorization;
    classId: string;
    organizationId: string;
    date: Date;
    studentIds: string[];
    status: string;
  },
) {
  // The assignment proof and attendance writes must have one serial order.
  // If an assignment is removed concurrently, PostgreSQL either serializes
  // this mark before that removal or aborts one transaction; it cannot commit
  // a mark based on a mixed READ COMMITTED view. Serialization aborts are
  // replayed (bounded) because every step below is replay-safe.
  return runAttendanceSerializableTransaction(prisma, async (tx) => {
    const { tenantId, userId, authorizedRoleRows } = args.authorization;
    const currentOrganizationId =
      await resolveAttendanceClassOrganizationFromSnapshot(
        tx,
        userId,
        args.classId,
        tenantId,
        authorizedRoleRows,
      );
    if (currentOrganizationId !== args.organizationId) {
      throw new ConflictException(
        'Attendance class scope changed concurrently',
      );
    }
    // INV-TIME-004: authorize the submitted school day, not the student's
    // current status. Keep this check inside the same serializable unit as
    // the attendance writes so eligibility cannot change between proof and
    // commit.
    await validateStudentEnrollmentsForClass(
      tx,
      args.studentIds,
      args.classId,
      tenantId,
      args.date,
    );
    // A new/existing class-day row remains draft inside this transaction until
    // every entry is durable. Any entry failure rolls the parent upsert back.
    const record = await tx.attendance_records.upsert({
      where: {
        tenant_id_class_id_date: {
          tenant_id: tenantId,
          class_id: args.classId,
          date: args.date,
        },
      },
      create: {
        tenant_id: tenantId,
        organization_id: args.organizationId,
        class_id: args.classId,
        date: args.date,
        marked_by: userId,
        marked_at: new Date(),
        status: ATTENDANCE_RECORD_STATUS.DRAFT,
      },
      update: {},
    });
    // FR-016: an existing class-day register whose school leaf is not the
    // authorized school (or is unresolved) is refused before any entry read.
    assertAttendanceLeaf(args.organizationId, record.organization_id);
    const leaf = { tenant_id: tenantId, organization_id: args.organizationId };
    // An approved register is the official record. Re-marking it would
    // silently reset it to 'completed', so the mark is refused instead.
    if (record.status === ATTENDANCE_RECORD_STATUS.APPROVED) {
      throw new ConflictException(
        'Attendance register is approved and cannot be re-marked',
      );
    }
    // BP-ATTENDANCE-BULK-001: a bulk mark never overwrites a learner already
    // marked on this register. Any prior mark refuses the whole batch, and the
    // response names no learner (count only).
    const priorMarks = await tx.attendance_entries.findMany({
      where: {
        ...leaf,
        attendance_record_id: record.id,
        student_id: { in: args.studentIds },
      },
      select: { student_id: true },
      take: 1,
    });
    if (priorMarks.length > 0) {
      throw new DomainException(
        ErrorCode.ATTENDANCE_BULK_ALREADY_MARKED,
        'One or more learners are already marked in this register',
      );
    }
    const entries: Prisma.attendance_entriesUncheckedCreateInput[] =
      args.studentIds.map((studentId) => ({
        ...leaf,
        attendance_record_id: record.id,
        student_id: studentId,
        status: args.status,
      }));
    const alreadyAbsent =
      args.status === 'absent'
        ? await tx.attendance_entries.findMany({
            // prisma-scan-allow-unbounded: the validated request DTO caps this
            // exact student_id IN-list at 100 and every prior absence is needed.
            where: {
              ...leaf,
              attendance_record_id: record.id,
              student_id: { in: args.studentIds },
              status: 'absent',
            },
            select: { student_id: true },
          })
        : [];
    const priorAbsentIds = new Set(alreadyAbsent.map((row) => row.student_id));
    const newlyAbsentStudentIds =
      args.status === 'absent'
        ? args.studentIds.filter((id) => !priorAbsentIds.has(id))
        : [];
    const results = await upsertAttendanceEntriesInTransaction(
      tx,
      entries,
      tenantId,
      args.organizationId,
    );
    const completed = await tx.attendance_records.updateMany({
      where: { id: record.id, ...leaf },
      data: {
        status: ATTENDANCE_RECORD_STATUS.COMPLETED,
        marked_by: userId,
        marked_at: new Date(),
        updated_at: new Date(),
      },
    });
    if (completed.count !== 1) {
      throw new ConflictException('Attendance session changed concurrently');
    }
    // attendance-8: the guardian absence alert is a durable outbox write in
    // THIS transaction (FR-002 / LB-08: still denied until a notice source is
    // approved). It rolls back with the mark and never rides a floating promise.
    if (
      isAttendanceGuardianAbsenceNoticeApproved() &&
      newlyAbsentStudentIds.length > 0
    ) {
      await enqueueAbsenceAlerts(tx, {
        tenantId,
        organizationId: args.organizationId,
        actorId: userId,
        recordId: record.id,
        date: args.date,
        studentIds: newlyAbsentStudentIds,
      });
    }
    return { record, results, newlyAbsentStudentIds };
  });
}
