import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

/**
 * Enrolment guard for the DIRECT attendance-entry write endpoints
 * (POST /attendance/entries and POST /attendance/entries/bulk).
 *
 * The mark path (POST /attendance/records/bulk) pre-validates enrolment via
 * AttendanceBulkService.validateStudentEnrollments, but the direct endpoints
 * only tenant-scoped their refs — so attendance could be recorded for an
 * in-tenant student who is NOT enrolled in the record's class (transferred /
 * withdrawn / wrong class), silently corrupting attendance stats. Resolve each
 * referenced record's class (attendance_records.class_id is NOT NULL) and
 * re-run the SAME validateStudentEnrollments guard — injected by the service
 * so the two paths cannot drift apart again.
 *
 * A record id that resolves to no in-tenant row is skipped here:
 * checkEntryRefsInTenant has already rejected foreign/unknown records with
 * AUTH_TENANT_MISMATCH before this guard runs.
 *
 * Extracted to its own file to keep AttendanceBulkService under the 200-line
 * service cap.
 */
export async function assertEntriesEnrolledInRecordClasses(
  prisma: PrismaService,
  entries: Prisma.attendance_entriesUncheckedCreateInput[],
  tenantId: string,
  validateStudentEnrollments: (
    studentIds: string[],
    classId: string,
    tenantId: string,
  ) => Promise<void>,
): Promise<void> {
  if (entries.length === 0) return;
  const recordIds = [...new Set(entries.map((e) => e.attendance_record_id))];
  const records = await prisma.attendance_records.findMany({
    where: { id: { in: recordIds }, tenant_id: tenantId },
    select: { id: true, class_id: true },
    take: recordIds.length,
  });
  const classOfRecord = new Map(records.map((r) => [r.id, r.class_id]));
  const studentsByClass = new Map<string, Set<string>>();
  for (const entry of entries) {
    const classId = classOfRecord.get(entry.attendance_record_id);
    if (!classId) continue; // foreign record: already rejected upstream
    let set = studentsByClass.get(classId);
    if (!set) studentsByClass.set(classId, (set = new Set()));
    set.add(entry.student_id);
  }
  for (const [classId, studentIds] of studentsByClass) {
    await validateStudentEnrollments([...studentIds], classId, tenantId);
  }
}
