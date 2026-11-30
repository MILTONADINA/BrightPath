import { ConflictException, ForbiddenException } from '@nestjs/common';
import { ATTENDANCE_LEAF_MISMATCH } from '../attendance/attendance-leaf-scope.helper';
import {
  ATTENDANCE_REGISTER_NOT_DISCARDABLE,
  auditRegisterDiscard,
} from '../attendance/attendance-register-discard.helper';
import { ATTENDANCE_RECORD_STATUS } from '../attendance/attendance-record-status';
import { PrismaService } from '../prisma/prisma.service';

/**
 * Offline delete of an attendance register (hard DELETE: the table has no
 * soft-delete column). Only a DRAFT register is discarded; a committed one
 * (submitted, completed, approved) is the official record and is corrected,
 * never deleted, on the offline path either (attendance-5). The status
 * predicate sits in the DELETE itself, so a commit landing after the read
 * still blocks it and surfaces as a conflict instead of a silent no-op. An
 * unknown or foreign id stays a silent no-op, as before. The audit fact is
 * written on the same client, so it shares the replay's transaction.
 *
 * FR-016: the DELETE predicates the register's resolved school leaf; a register
 * with an unresolved (NULL) leaf is refused, never deleted tenant-wide.
 */
export async function deleteUnapprovedAttendanceRecord(
  prisma: Pick<
    PrismaService,
    'attendance_records' | '$executeRaw' | 'audit_logs'
  >,
  id: string,
  tenantId: string,
  actorUserId?: string,
): Promise<void> {
  const existing = await prisma.attendance_records.findFirst({
    where: { id, tenant_id: tenantId },
    select: {
      status: true,
      organization_id: true,
      class_id: true,
      date: true,
    },
  });
  if (!existing) return;
  if (existing.status !== ATTENDANCE_RECORD_STATUS.DRAFT) {
    throw new ConflictException(ATTENDANCE_REGISTER_NOT_DISCARDABLE);
  }
  const organizationId = existing.organization_id;
  if (!organizationId) throw new ForbiddenException(ATTENDANCE_LEAF_MISMATCH);
  const deleted =
    await prisma.$executeRaw`DELETE FROM attendance_records WHERE id = ${id}::uuid AND tenant_id = ${tenantId}::uuid AND organization_id = ${organizationId}::uuid AND status = 'draft'`;
  if (deleted === 0) {
    throw new ConflictException(ATTENDANCE_REGISTER_NOT_DISCARDABLE);
  }
  await auditRegisterDiscard(prisma, {
    recordId: id,
    tenantId,
    organizationId,
    userId: actorUserId,
    classId: existing.class_id,
    date: existing.date,
  });
}
