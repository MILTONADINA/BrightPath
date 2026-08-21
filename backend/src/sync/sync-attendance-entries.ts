import { Prisma } from '@prisma/client';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { ENROLLED_STATUSES } from '../students/enrollment-status';
import { SyncAttendanceEntryDto } from './dto/sync-push-attendance.dto';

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
 */
export async function upsertSyncedAttendanceEntries(
  tx: Prisma.TransactionClient,
  entries: SyncAttendanceEntryDto[],
  recordId: string,
  tenantId: string,
  classId: string,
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

  // Mirror the online path's enrollment guard (validateStudentEnrollments): a
  // synced mark must not attach to a student who is in-tenant but NOT enrolled
  // in this class (e.g. transferred/withdrawn) — the online markBulkAttendance
  // 4xxs that, so without this the offline route silently corrupts attendance
  // stats. classId is a classes.id; enrollments key on class_section_id.
  const enrolled = await tx.student_enrollments.findMany({
    // INV-TRUTH-004: filter through the parent class in SQL; the old capped
    // section pre-read hid later enrolments from valid offline submissions.
    where: {
      student_id: { in: studentIds },
      class_sections: { class_id: classId, tenant_id: tenantId },
      tenant_id: tenantId,
      status: { in: ENROLLED_STATUSES },
      deleted_at: null,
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
      'One or more students are not enrolled in this class',
      { studentIds: notEnrolled },
    );
  }

  const existing = await tx.attendance_entries.findMany({
    // INV-TRUTH-004: narrow to the incoming students in SQL rather than taking
    // 500 arbitrary record entries and treating their Map as complete.
    // prisma-scan-allow-unbounded -- @@unique(record, student) in the applied
    // schema proves at most one row per de-duplicated input student id.
    where: {
      attendance_record_id: recordId,
      student_id: { in: studentIds },
      tenant_id: tenantId,
    },
    select: { id: true, student_id: true },
  });
  const existingByStudent = new Map(existing.map((e) => [e.student_id, e.id]));

  const toCreate: Prisma.attendance_entriesUncheckedCreateInput[] = [];
  const toUpdate: { id: string; status: string }[] = [];
  for (const entry of entries) {
    const id = existingByStudent.get(entry.student_id);
    if (id) {
      toUpdate.push({ id, status: entry.status });
    } else {
      toCreate.push({
        attendance_record_id: recordId,
        student_id: entry.student_id,
        status: entry.status,
        tenant_id: tenantId,
      });
    }
  }

  if (toUpdate.length > 0) {
    await Promise.all(
      toUpdate.map((u) =>
        tx.attendance_entries.update({
          where: { id: u.id },
          data: { status: u.status, updated_at: new Date() },
        }),
      ),
    );
  }
  if (toCreate.length > 0) {
    await tx.attendance_entries.createMany({ data: toCreate });
  }
}
