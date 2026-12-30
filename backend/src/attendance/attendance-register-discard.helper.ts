import { ConflictException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { ATTENDANCE_RECORD_STATUS } from './attendance-record-status';
import { runAttendanceSerializableTransaction } from './attendance-serializable-transaction.helper';

export const ATTENDANCE_REGISTER_NOT_DISCARDABLE =
  'Only a draft attendance register can be discarded; a committed register is corrected, never deleted';

/**
 * The audit fact of a discarded draft register (INV-SEC-010: written on the
 * same transaction client as the DELETE, awaited, never swallowed).
 */
export async function auditRegisterDiscard(
  tx: Pick<Prisma.TransactionClient, 'audit_logs'>,
  facts: {
    recordId: string;
    tenantId: string;
    organizationId: string;
    userId: string | undefined;
    classId: string;
    date: Date;
  },
): Promise<void> {
  await tx.audit_logs.create({
    data: {
      tenant_id: facts.tenantId,
      user_id: facts.userId ?? null,
      school_id: facts.organizationId,
      action: 'DELETE',
      resource_type: 'AttendanceRecord',
      resource_id: facts.recordId,
      changes: {
        discarded_status: ATTENDANCE_RECORD_STATUS.DRAFT,
        class_id: facts.classId,
        date: facts.date.toISOString().slice(0, 10),
      },
      status: 'success',
    },
  });
}

/**
 * Discards one DRAFT register. Every other status is committed (submitted,
 * completed, approved): it is corrected, never deleted. The status predicate is
 * in the DELETE itself, so a commit landing after the read still blocks it, and
 * the audit fact commits or rolls back with the delete.
 */
export function discardDraftAttendanceRegister(
  prisma: Pick<PrismaService, '$transaction'>,
  scope: { recordId: string; tenantId: string; organizationId: string },
  userId: string | undefined,
): Promise<{ count: number }> {
  const where = {
    id: scope.recordId,
    tenant_id: scope.tenantId,
    organization_id: scope.organizationId,
    status: ATTENDANCE_RECORD_STATUS.DRAFT,
  };
  return runAttendanceSerializableTransaction(prisma, async (tx) => {
    const draft = await tx.attendance_records.findFirst({
      where,
      select: { class_id: true, date: true },
    });
    if (!draft)
      throw new ConflictException(ATTENDANCE_REGISTER_NOT_DISCARDABLE);
    const removed = await tx.attendance_records.deleteMany({ where });
    if (removed.count === 0) {
      throw new ConflictException(ATTENDANCE_REGISTER_NOT_DISCARDABLE);
    }
    await auditRegisterDiscard(tx, {
      recordId: scope.recordId,
      tenantId: scope.tenantId,
      organizationId: scope.organizationId,
      userId,
      classId: draft.class_id,
      date: draft.date,
    });
    return removed;
  });
}
