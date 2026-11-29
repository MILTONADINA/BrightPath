import { ForbiddenException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { assertClassInTenant } from './attendance-record-fk-guard';
import {
  assertCanMarkClass,
  resolveAuthorizedAttendanceClassOrganization,
} from './attendance-class-ownership.helper';
import {
  assertAttendanceLeaf,
  requireAttendanceClassLeaf,
} from './attendance-leaf-scope.helper';
import { assertNotFutureTenantDay } from './attendance-tenant-day.helper';
import { requireAttendanceCaptureGrants } from './attendance-capture-grant.helper';

/**
 * POST /attendance/records — full authz + insert (extracted so the records
 * service stays under the 200-line service cap). Resolves the caller's tenant,
 * confirms the class is in-tenant (404), and enforces the SAME object-level gate
 * the online mark path uses (assertCanMarkClass): a plain teacher may only create
 * a record for a class ASSIGNED to them; privileged roles bypass. Without the
 * ownership check a plain teacher could fabricate ANOTHER teacher's official
 * class attendance under tenant-scope alone.
 */
export async function createAttendanceRecord(
  prisma: PrismaService,
  userId: string,
  data: Prisma.attendance_recordsUncheckedCreateInput,
  roles?: string[],
) {
  const user = await prisma.profiles.findUnique({
    where: { id: userId },
    select: { tenant_id: true },
  });
  if (!user || !user.tenant_id)
    throw new ForbiddenException('User not found or no tenant associated');
  // FR-002: the capture grant before any class or day read (same refusal for
  // every class); the class-level grant check runs in assertCanMarkClass.
  await requireAttendanceCaptureGrants(prisma, userId, user.tenant_id);
  // The `YYYY-MM-DD` the DTO guarantees, as the UTC-midnight instant that IS
  // that calendar day. Parsed once here so the day guard below and the insert
  // below cannot disagree about which day was actually submitted.
  const recordDate = new Date(data.date);
  // R113-37 (completion): the real "no future day" bound, previously wired into
  // the BULK path only. @IsReasonableDate now admits UTC-today + 1 so a UTC+
  // tenant's legitimate local today is not 400'd and dropped — which means the
  // DTO alone lets a genuinely-future day reach THIS path too. Reject anything
  // past the TENANT's own calendar day before the class is even resolved and
  // long before a row is written; a record dated tomorrow is the container the
  // entry writes (and their guardian absence alerts) later hang off.
  await assertNotFutureTenantDay(prisma, user.tenant_id, recordDate);
  await assertClassInTenant(prisma, user.tenant_id, data.class_id);
  // Object-level authz — mirrors AttendanceMarkService.markBulkAttendance.
  await assertCanMarkClass(
    prisma,
    userId,
    data.class_id,
    user.tenant_id,
    roles,
  );
  // FR-016: the register is stamped with its class's school leaf (server
  // derived; the DTO carries no organization_id).
  const organizationId = await requireAttendanceClassLeaf(
    prisma,
    user.tenant_id,
    data.class_id,
  );
  return prisma.attendance_records.create({
    data: {
      class_id: data.class_id,
      date: recordDate,
      notes: data.notes,
      tenant_id: user.tenant_id,
      organization_id: organizationId,
      marked_by: userId,
      marked_at: new Date(),
    },
  });
}

/**
 * Cross-tenant FK guard for the direct attendance-entry write endpoints
 * (POST /attendance/entries[/bulk]). The body carries client-supplied
 * attendance_record_id + student_id, and the Prisma DB role bypasses RLS, so an
 * unguarded create would stamp the caller's tenant onto an entry that points at
 * another tenant's record/student — later leaking that student's PII through the
 * entry's students include join. Confirm every referenced record and student
 * belongs to the caller's tenant before any write (AUTH_TENANT_MISMATCH).
 */
export async function checkEntryRefsInTenant(
  prisma: PrismaService,
  entries: Prisma.attendance_entriesUncheckedCreateInput[],
  tenantId: string,
): Promise<void> {
  if (!entries.length) return;
  const recordIds = [...new Set(entries.map((e) => e.attendance_record_id))];
  const studentIds = [...new Set(entries.map((e) => e.student_id))];

  const records = await prisma.attendance_records.findMany({
    where: { id: { in: recordIds }, tenant_id: tenantId },
    select: { id: true },
    take: recordIds.length,
  });
  const ownedRecords = new Set(records.map((r) => r.id));
  const foreignRecords = recordIds.filter((id) => !ownedRecords.has(id));
  if (foreignRecords.length > 0) {
    throw new DomainException(
      ErrorCode.AUTH_TENANT_MISMATCH,
      'One or more attendance records are not in your tenant',
      { attendanceRecordIds: foreignRecords },
    );
  }

  const students = await prisma.students.findMany({
    where: { id: { in: studentIds }, tenant_id: tenantId, deleted_at: null },
    select: { id: true },
    take: studentIds.length,
  });
  const ownedStudents = new Set(students.map((s) => s.id));
  const foreignStudents = studentIds.filter((id) => !ownedStudents.has(id));
  if (foreignStudents.length > 0) {
    throw new DomainException(
      ErrorCode.AUTH_TENANT_MISMATCH,
      'One or more students are not in your tenant',
      { studentIds: foreignStudents },
    );
  }
}

/**
 * Object-level authz for the direct bulk-entry write path
 * (POST /attendance/entries/bulk). The online mark path asserts the caller may
 * mark the class BEFORE writing; the direct-entry path only tenant-scoped its
 * refs, so a plain teacher could upsert entries into a class they are NOT
 * assigned to and overwrite another teacher's marks. Resolve the class(es) from
 * the referenced attendance_records and assert the caller may mark each (same
 * assertCanMarkClass gate; privileged roles bypass). userId is optional because
 * the internal mark path pre-asserts ownership and passes none — skip → no-op.
 * FR-016: each register's own school leaf must equal the school the class
 * authorization resolved; a register stamped with another school is refused.
 */
export async function assertCanMarkEntries(
  prisma: Prisma.TransactionClient,
  entries: Prisma.attendance_entriesUncheckedCreateInput[],
  tenantId: string,
  userId?: string,
  roles?: string[],
): Promise<void> {
  if (!userId || entries.length === 0) return;
  // FR-002: the capture grant before any register read; the class-level grant
  // check runs in resolveAuthorizedAttendanceClassOrganization.
  await requireAttendanceCaptureGrants(prisma, userId, tenantId);
  const recordIds = [...new Set(entries.map((e) => e.attendance_record_id))];
  const records = await prisma.attendance_records.findMany({
    where: { id: { in: recordIds }, tenant_id: tenantId },
    select: { class_id: true, organization_id: true },
    take: recordIds.length,
  });
  const authorized = new Map<string, string | undefined>();
  for (const record of records) {
    if (!authorized.has(record.class_id)) {
      authorized.set(
        record.class_id,
        await resolveAuthorizedAttendanceClassOrganization(
          prisma,
          userId,
          record.class_id,
          tenantId,
          roles,
        ),
      );
    }
    assertAttendanceLeaf(
      authorized.get(record.class_id),
      record.organization_id,
    );
  }
}
