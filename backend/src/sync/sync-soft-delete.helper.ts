import { softDeleteClassCascade } from '../classes/class-soft-delete.helper';
import { JoinableDbClient } from '../common/joined-transaction.helper';
import { softDeleteStudentCascade } from '../students/student-soft-delete.helper';
import { deleteUnapprovedAttendanceRecord } from './sync-attendance-record-delete.helper';
import type { SyncableTable } from './sync-helper.service';

/**
 * Safe delete of an offline-synced record using Prisma tagged template
 * literals (parameterized, no table-name interpolation). Every statement is
 * tenant-scoped and runs on the caller's client so it can share a transaction.
 */
export async function softDeleteSyncRecord(
  db: JoinableDbClient,
  table: SyncableTable,
  id: string,
  tenantId: string,
  actorUserId: string,
): Promise<void> {
  switch (table) {
    case 'grades':
      // verified_at IS NULL: a LIVE verified grade is immutable — an atomic
      // CAS (not a separate authz read) so a concurrent publish can't be raced
      // past into a silent tombstone (GRADE_LOCKED parity with grades-crud).
      await db.$executeRaw`UPDATE grades SET deleted_at = NOW() WHERE id = ${id}::uuid AND tenant_id = ${tenantId}::uuid AND verified_at IS NULL`;
      break;
    case 'students': {
      // Parity with the REST sibling StudentsCoreService.remove(): a bare
      // deleted_at UPDATE left the student's ACTIVE MEMBERSHIPS live forever
      // — enrolments stayed on rosters/attendance-eligible, an occupied
      // boarding bed could never be reallocated, transport assignments kept
      // inflating route rosters (those readers filter the membership rows,
      // not students.deleted_at). softDeleteStudentCascade is the canonical
      // cascade; financial and academic history is retained BY DESIGN.
      // Its students.update({ where: { id } }) is NOT tenant-scoped, so
      // verify ownership first — an unknown/foreign id stays a silent no-op,
      // exactly like the old 0-row tenant-scoped UPDATE.
      const owned = await db.students.findFirst({
        where: { id, tenant_id: tenantId },
        select: { id: true },
      });
      if (owned) await softDeleteStudentCascade(db, id, tenantId, actorUserId);
      break;
    }
    case 'attendance_records':
      // Approved registers are official records: never hard-deleted offline.
      await deleteUnapprovedAttendanceRecord(db, id, tenantId);
      break;
    case 'clinic_visits':
      // BDB-5: medical record — soft delete (tenant-scoped), never hard
      // DELETE. The deleted_at column was added in migration 20260610184814,
      // so the native/offline delete path must tombstone like the REST one.
      await db.$executeRaw`UPDATE clinic_visits SET deleted_at = NOW() WHERE id = ${id}::uuid AND tenant_id = ${tenantId}::uuid AND deleted_at IS NULL`;
      break;
    case 'security_rounds':
      await db.$executeRaw`DELETE FROM security_rounds WHERE id = ${id}::uuid AND tenant_id = ${tenantId}::uuid`;
      break;
    case 'classes':
      // classes is soft-DEACTIVATED (is_active=false), never hard-deleted —
      // mirror the REST path ClassesService.remove(), which only flips
      // is_active. A hard DELETE here is strictly more destructive: it FK-500s
      // on attendance.class_id (onDelete:NoAction → the offline op retries
      // forever) and cascades away attendance_records / student_enrollments /
      // class_subjects / timetable_entries (via class_sections) the
      // soft-deactivate preserves. classes has no deleted_at; is_active IS its
      // domain soft-delete flag.
      // Use the SAME cascade the REST path uses. The comment above claimed
      // parity with ClassesService.remove(), but that method calls
      // softDeleteClassCascade, which also deactivates the class's sections —
      // reads filter class_sections.is_active, so flipping only the parent
      // left the "deleted" class still live through an orphaned active
      // section. An offline delete and an online delete must not leave the
      // tenant in two different states.
      {
        const owned = await db.classes.findFirst({
          where: { id, tenant_id: tenantId },
          select: { id: true },
        });
        if (owned) await softDeleteClassCascade(db, id, tenantId);
      }
      break;
  }
}
