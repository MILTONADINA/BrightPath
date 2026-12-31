import { Prisma } from '@prisma/client';
import {
  effectiveEntry,
  effectiveRegister,
  latestCorrection,
  REGISTER_CORRECTIONS,
  writesStoredMark,
} from '../attendance/attendance-effective-mark.helper';
import { requireAppliedSchema } from '../common/pending-schema.helper';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { ATTENDANCE_RECORD_STATUS } from '../attendance/attendance-record-status';
import { SyncAttendanceEntryDto } from './dto/sync-push-attendance.dto';

/**
 * A register as sync answers it: tenant-scoped by `where`, its entries carrying
 * the effective marks (BP-ATTENDANCE-CORRECT-001).
 */
export async function readSyncRegister(
  db: Pick<Prisma.TransactionClient, 'attendance_records'>,
  tenantId: string,
  where: Prisma.attendance_recordsWhereInput,
) {
  const register = await requireAppliedSchema(...REGISTER_CORRECTIONS, () =>
    db.attendance_records.findFirst({
      where,
      include: {
        attendance_entries: {
          select: {
            student_id: true,
            status: true,
            notes: true,
            updated_at: true,
            attendance_entry_corrections: latestCorrection(tenantId),
          },
        },
      },
    }),
  );
  return register && effectiveRegister(register);
}

/**
 * Upsert the per-student present/absent marks of an offline attendance
 * submission into `attendance_entries`, inside the caller's transaction.
 *
 * Mirrors the online bulk path (diff existing vs incoming, keyed idempotently
 * on the `[attendance_record_id, student_id]` unique constraint) so a synced
 * submission produces the same end state as one made while connected. Every
 * referenced student MUST belong to the caller's tenant — without this an
 * offline client could attach marks to another tenant's students
 * (cross-tenant injection). Status is already whitelisted by the DTO.
 *
 * FR-016: `organizationId` is the register's resolved school leaf; every entry
 * read and write below carries tenant_id AND organization_id.
 */
export async function upsertSyncedAttendanceEntries(
  tx: Prisma.TransactionClient,
  entries: SyncAttendanceEntryDto[],
  recordId: string,
  tenantId: string,
  organizationId: string,
  classId: string,
  attendanceDate: Date,
): Promise<void> {
  if (entries.length === 0) return;

  const studentIds = [...new Set(entries.map((e) => e.student_id))];
  const owned = await tx.students.findMany({
    // prisma-scan-allow-unbounded -- INV-TRUTH-004: students.id is the primary
    // key and studentIds is the de-duplicated request set, so this cap is the
    // exact maximum possible final row count.
    where: { id: { in: studentIds }, tenant_id: tenantId, deleted_at: null },
    select: { id: true },
    take: studentIds.length,
  });
  const ownedIds = new Set(owned.map((s) => s.id));
  const foreign = studentIds.filter((id) => !ownedIds.has(id));
  if (foreign.length > 0) {
    throw new DomainException(
      ErrorCode.SYNC_DEPENDENCY_MISSING,
      'One or more students not found in your tenant',
      { studentIds: foreign },
    );
  }

  // Authorize the captured school day, not today's membership. A legitimate
  // offline register may replay after a transfer/withdrawal changed status.
  const enrolled = await tx.student_enrollments.findMany({
    // INV-TRUTH-004: filter through the parent class in SQL; the old capped
    // section pre-read hid later enrolments from valid offline submissions.
    where: {
      student_id: { in: studentIds },
      class_sections: { class_id: classId, tenant_id: tenantId },
      tenant_id: tenantId,
      enrollment_date: { lte: attendanceDate },
      OR: [
        { completion_date: null },
        { completion_date: { gte: attendanceDate } },
      ],
      AND: [
        {
          OR: [{ deleted_at: null }, { deleted_at: { gte: attendanceDate } }],
        },
      ],
    },
    select: { student_id: true },
    // prisma-scan-allow-unbounded -- INV-TRUTH-004: Prisma de-duplicates in
    // JavaScript unless nativeDistinct is enabled. A `take` capped duplicate
    // candidates before that step and could hide another student from this
    // <=500-entry sync request, so the scoped candidate read must be complete.
    distinct: ['student_id'],
  });
  const enrolledIds = new Set(enrolled.map((e) => e.student_id));
  const notEnrolled = studentIds.filter((id) => !enrolledIds.has(id));
  if (notEnrolled.length > 0) {
    throw new DomainException(
      ErrorCode.STUDENT_NOT_ENROLLED,
      'One or more students were not enrolled in this class on that date',
      { studentIds: notEnrolled },
    );
  }

  const existing = await requireAppliedSchema(...REGISTER_CORRECTIONS, () =>
    tx.attendance_entries.findMany({
      // INV-TRUTH-004: narrow to the incoming students in SQL rather than taking
      // 500 arbitrary record entries and treating their Map as complete.
      // prisma-scan-allow-unbounded -- @@unique(record, student) in the applied
      // schema proves at most one row per de-duplicated input student id.
      where: {
        attendance_record_id: recordId,
        student_id: { in: studentIds },
        tenant_id: tenantId,
        organization_id: organizationId,
      },
      select: {
        id: true,
        student_id: true,
        status: true,
        attendance_entry_corrections: latestCorrection(tenantId),
      },
    }),
  );
  const existingByStudent = new Map(existing.map((e) => [e.student_id, e]));

  const toCreate: Prisma.attendance_entriesUncheckedCreateInput[] = [];
  const toUpdate: { id: string; status: string }[] = [];
  for (const entry of entries) {
    const prior = existingByStudent.get(entry.student_id);
    if (prior) {
      // A replay never rewrites a corrected mark (feature 31, rule 13).
      if (
        writesStoredMark(effectiveEntry(prior, organizationId), entry.status)
      ) {
        toUpdate.push({ id: prior.id, status: entry.status });
      }
    } else {
      toCreate.push({
        attendance_record_id: recordId,
        student_id: entry.student_id,
        status: entry.status,
        tenant_id: tenantId,
        organization_id: organizationId,
      });
    }
  }

  if (toUpdate.length > 0) {
    await Promise.all(
      toUpdate.map((u) =>
        tx.attendance_entries.update({
          where: {
            id: u.id,
            tenant_id: tenantId,
            organization_id: organizationId,
          },
          data: { status: u.status, updated_at: new Date() },
        }),
      ),
    );
  }
  if (toCreate.length > 0) {
    await tx.attendance_entries.createMany({ data: toCreate });
  }
}

/**
 * attendance-9: after commit (any register status but draft) a change to an
 * existing mark is a correction that needs a reason and keeps the prior value.
 * An offline entry carries no reason, so a replay that would change an existing
 * mark of a committed register is refused as a sync conflict; the same marks
 * before commit, and unchanged marks, are written as before.
 */
export function rewritesCommittedMark(
  register: {
    status: string;
    attendance_entries: { student_id: string; status: string }[];
  },
  entries: readonly { student_id: string; status: string }[],
): boolean {
  if (register.status === ATTENDANCE_RECORD_STATUS.DRAFT) return false;
  const stored = new Map(
    register.attendance_entries.map((e) => [e.student_id, e.status]),
  );
  return entries.some((e) => {
    const prior = stored.get(e.student_id);
    return prior !== undefined && prior !== e.status;
  });
}

/**
 * A committed register never returns to draft, where a later replay (or a
 * direct edit) would overwrite its marks with no reason and no prior value.
 */
export function returnsCommittedRegisterToDraft(
  current: string,
  next: string | undefined,
): boolean {
  return (
    next === ATTENDANCE_RECORD_STATUS.DRAFT &&
    current !== ATTENDANCE_RECORD_STATUS.DRAFT
  );
}
