import { canonicalId } from '../common/validation/canonical-uuid';
import { Prisma } from '@prisma/client';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  membershipRoster,
  schoolOfClass,
} from '../enrolment-read/membership-roster.helper';
import type { MembershipReader } from '../enrolment-read/membership-store';
import { excludingSuperseded } from '../enrolment-read/superseded.helper';

type AttendanceRecordReader = Pick<
  Prisma.TransactionClient,
  'attendance_records'
>;
type AttendanceEnrollmentReader = Pick<
  Prisma.TransactionClient,
  'student_enrollments'
> &
  MembershipReader;

/**
 * Enrolment guard for the DIRECT attendance-entry write endpoints
 * (POST /attendance/entries and POST /attendance/entries/bulk).
 *
 * The mark path (POST /attendance/records/bulk) validates enrolment inside its
 * serializable commit, but the direct endpoints only tenant-scoped their refs
 * — so attendance could be recorded for an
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
  prisma: AttendanceRecordReader,
  entries: Prisma.attendance_entriesUncheckedCreateInput[],
  tenantId: string,
  validateStudentEnrollments: (
    studentIds: string[],
    classId: string,
    tenantId: string,
    attendanceDate: Date,
  ) => Promise<void>,
): Promise<void> {
  if (entries.length === 0) return;
  const recordIds = [...new Set(entries.map((e) => e.attendance_record_id))];
  const records = await prisma.attendance_records.findMany({
    // prisma-scan-allow-unbounded -- INV-TRUTH-004: id is the primary key and
    // recordIds is the de-duplicated input set, so this exact cap cannot hide a
    // second matching row for any requested record.
    // FR-016: a register with an unresolved (NULL) school leaf is unreachable.
    where: {
      id: { in: recordIds },
      tenant_id: tenantId,
      organization_id: { not: null },
    },
    select: { id: true, class_id: true, date: true },
    take: recordIds.length,
  });
  const recordScope = new Map(
    records.map((record) => [
      record.id,
      { classId: record.class_id, attendanceDate: record.date },
    ]),
  );
  const cohorts = new Map<
    string,
    { classId: string; attendanceDate: Date; studentIds: Set<string> }
  >();
  for (const entry of entries) {
    const scope = recordScope.get(entry.attendance_record_id);
    if (!scope) continue; // foreign record: already rejected upstream
    const key = `${scope.classId}\0${scope.attendanceDate.toISOString()}`;
    let cohort = cohorts.get(key);
    if (!cohort) {
      cohort = { ...scope, studentIds: new Set() };
      cohorts.set(key, cohort);
    }
    cohort.studentIds.add(entry.student_id);
  }
  for (const cohort of cohorts.values()) {
    await validateStudentEnrollments(
      [...cohort.studentIds],
      cohort.classId,
      tenantId,
      cohort.attendanceDate,
    );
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
  prisma: AttendanceEnrollmentReader,
  studentIds: string[],
  classId: string,
  tenantId: string,
  attendanceDate: Date,
): Promise<void> {
  if (!studentIds.length) return;
  const organizationId = await schoolOfClass(prisma, tenantId, classId);
  const members = organizationId
    ? await membershipRoster(
        prisma,
        {
          tenantId,
          organizationId,
          learnerIds: studentIds,
          asOf: attendanceDate,
        },
        (m) => m.classId === canonicalId(classId),
      )
    : { superseded: [], placed: [] };
  const enrolled = await prisma.student_enrollments.findMany({
    // INV-TRUTH-004: constrain the final enrolments through class_sections in
    // SQL; taking 200 section ids first silently lost students enrolled beyond
    // that arbitrary prefix and turned a valid write into STUDENT_NOT_ENROLLED.
    where: excludingSuperseded(
      {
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
      members.superseded,
    ),
    select: { student_id: true },
    // prisma-scan-allow-unbounded -- INV-TRUTH-004: Prisma's client-side
    // `distinct` runs after SQL row limiting. A `take` let duplicate enrolment
    // candidates consume the request cap and hide another requested student,
    // so this tenant/class-scoped input read must be complete.
    distinct: ['student_id'],
  });
  const found = new Set([
    ...enrolled.map((e) => e.student_id),
    ...members.placed.map((m) => m.learnerId),
  ]);
  const missing = studentIds.filter((id) => !found.has(canonicalId(id)));
  if (missing.length) {
    throw new DomainException(
      ErrorCode.STUDENT_NOT_ENROLLED,
      `Students not enrolled in this class: ${missing.join(', ')}`,
      { unenrolledStudentIds: missing },
    );
  }
}

/**
 * Single-entry convenience wrapper. Keeps AttendanceRecordsService under the
 * 200-line cap while running exactly the same check as the bulk path.
 */
export async function assertSingleEntryEnrolled(
  prisma: AttendanceRecordReader & AttendanceEnrollmentReader,
  entry: Prisma.attendance_entriesUncheckedCreateInput,
  tenantId: string,
): Promise<void> {
  await assertEntriesEnrolledInRecordClasses(
    prisma,
    [entry],
    tenantId,
    (ids, classId, tenant, attendanceDate) =>
      validateStudentEnrollmentsForClass(
        prisma,
        ids,
        classId,
        tenant,
        attendanceDate,
      ),
  );
}
