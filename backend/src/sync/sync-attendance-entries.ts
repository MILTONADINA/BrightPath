import { Prisma } from '@prisma/client';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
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
): Promise<void> {
  if (entries.length === 0) return;

  const studentIds = [...new Set(entries.map((e) => e.student_id))];
  const owned = await tx.students.findMany({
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

  const existing = await tx.attendance_entries.findMany({
    where: { attendance_record_id: recordId, tenant_id: tenantId },
    select: { id: true, student_id: true },
    take: 500,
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
