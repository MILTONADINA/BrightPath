import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { ENROLLED_STATUSES } from '../students/enrollment-status';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';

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
    // prisma-scan-allow-unbounded -- INV-TRUTH-004: id is the primary key and
    // recordIds is the de-duplicated input set, so this exact cap cannot hide a
    // second matching row for any requested record.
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

/**
 * Prisma-only enrolment validation, so a caller that does not (and should not)
 * depend on AttendanceBulkService can run the SAME check. Mirrors
 * AttendanceBulkService.validateStudentEnrollments exactly: the class relation
 * is constrained in the enrollment query because classId is a classes.id while
 * student_enrollments keys on class_section_id.
 */
export async function validateStudentEnrollmentsForClass(
  prisma: PrismaService,
  studentIds: string[],
  classId: string,
  tenantId: string,
): Promise<void> {
  if (!studentIds.length) return;
  const enrolled = await prisma.student_enrollments.findMany({
    // INV-TRUTH-004: constrain the final enrolments through class_sections in
    // SQL; taking 200 section ids first silently lost students enrolled beyond
    // that arbitrary prefix and turned a valid write into STUDENT_NOT_ENROLLED.
    where: {
      student_id: { in: studentIds },
      class_sections: { class_id: classId, tenant_id: tenantId },
      tenant_id: tenantId,
      status: { in: ENROLLED_STATUSES },
      deleted_at: null,
    },
    select: { student_id: true },
    // prisma-scan-allow-unbounded -- INV-TRUTH-004: Prisma's client-side
    // `distinct` runs after SQL row limiting. A `take` let duplicate enrolment
    // candidates consume the request cap and hide another requested student,
    // so this tenant/class-scoped input read must be complete.
    distinct: ['student_id'],
  });
  const found = new Set(enrolled.map((e) => e.student_id));
  const missing = studentIds.filter((id) => !found.has(id));
  if (missing.length) {
    throw new DomainException(
      ErrorCode.STUDENT_NOT_ENROLLED,
      `Student(s) not enrolled in this class: ${missing.join(', ')}`,
    );
  }
}

/**
 * Single-entry convenience wrapper. Keeps AttendanceRecordsService under the
 * 200-line cap while running exactly the same check as the bulk path.
 */
export async function assertSingleEntryEnrolled(
  prisma: PrismaService,
  entry: Prisma.attendance_entriesUncheckedCreateInput,
  tenantId: string,
): Promise<void> {
  await assertEntriesEnrolledInRecordClasses(
    prisma,
    [entry],
    tenantId,
    (ids, classId, tenant) =>
      validateStudentEnrollmentsForClass(prisma, ids, classId, tenant),
  );
}
