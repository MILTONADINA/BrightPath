import { Prisma } from '@prisma/client';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { ATTENDANCE_RECORD_STATUS } from './attendance-record-status';
import { validateStudentEnrollmentsForClass } from './attendance-entries-enrollment.helper';

/**
 * INV-TIME-004: moving a register to another day re-runs the enrolment check
 * for every student already entered on it, evaluated against the NEW day. The
 * PATCH path previously checked only the future-day bound, so an entry could be
 * dated before its student's enrolment began. Runs on the caller's Serializable
 * transaction client, so the check and the register UPDATE are one unit.
 */
export async function assertRegisterEntriesEnrolledOnDate(
  tx: Prisma.TransactionClient,
  recordId: string,
  leaf: { tenant_id: string; organization_id: string },
  attendanceDate: Date,
): Promise<void> {
  const tenantId = leaf.tenant_id;
  // FR-016: tenant AND the register's resolved school leaf.
  const record = await tx.attendance_records.findFirst({
    where: { id: recordId, ...leaf },
    select: { class_id: true, status: true },
  });
  if (!record) {
    throw new DomainException(
      ErrorCode.RESOURCE_NOT_FOUND,
      'Attendance record not found or access denied',
      { recordId },
    );
  }
  // An approved register is refused with 409 by the status-guarded UPDATE, so
  // there is no change to validate; skipping keeps that conflict as the answer.
  if (record.status === ATTENDANCE_RECORD_STATUS.APPROVED) return;
  const entries = await tx.attendance_entries.findMany({
    // prisma-scan-allow-unbounded -- INV-TIME-004: the enrolment check must see
    // every student entered on this register; a cap would let a later student
    // move to the new day unvalidated.
    where: { attendance_record_id: recordId, ...leaf },
    select: { student_id: true },
  });
  const studentIds = [...new Set(entries.map((e) => e.student_id))];
  await validateStudentEnrollmentsForClass(
    tx,
    studentIds,
    record.class_id,
    tenantId,
    attendanceDate,
  );
}

/**
 * The statuses a PATCH may write over, for the predicate of the UPDATE itself:
 * an approved register is never edited, and only a draft is saved as a draft. A
 * committed register returned to draft would take marks with no reason and no
 * prior value (attendance-9), a reopened one among them.
 */
export function overwritableRegisterStatus(next: string | undefined) {
  return next === ATTENDANCE_RECORD_STATUS.DRAFT
    ? ATTENDANCE_RECORD_STATUS.DRAFT
    : { not: ATTENDANCE_RECORD_STATUS.APPROVED };
}

/**
 * INV-AUTHZ-038 / INV-SEC-010: approving a register writes the official-record
 * status, so the approval writes its audit row attributed to the approving actor
 * on the SAME transaction client as the status UPDATE. A failed audit insert
 * rolls the approval back (fail closed); a committed approval always has its row.
 * Other status changes are not audited here.
 */
export async function auditRegisterApproval(
  tx: Prisma.TransactionClient,
  recordId: string,
  tenantId: string,
  status: string | undefined,
  userId: string | undefined,
): Promise<void> {
  if (status !== ATTENDANCE_RECORD_STATUS.APPROVED) return;
  await tx.audit_logs.create({
    data: {
      tenant_id: tenantId,
      user_id: userId ?? null,
      action: 'UPDATE',
      resource_type: 'AttendanceRecord',
      resource_id: recordId,
      changes: { status: ATTENDANCE_RECORD_STATUS.APPROVED },
      status: 'success',
    },
  });
}
