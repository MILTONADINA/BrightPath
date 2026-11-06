import { ConflictException } from '@nestjs/common';
import { Prisma } from '@prisma/client';

/**
 * An approved attendance register is the official record. No entry may be
 * written into it, on any entry path (single, bulk, mark). The caller passes
 * its own transaction client so the status read and the entry write form one
 * Serializable unit: an approval committed after this read conflicts with the
 * write instead of slipping past it.
 *
 * Every referenced register is checked, not only the first. A missing or
 * foreign register is not reported here; the tenant-scoped version bump that
 * follows the write already rejects it.
 */
export async function assertParentRegistersNotApproved(
  tx: Pick<Prisma.TransactionClient, 'attendance_records'>,
  recordIds: string[],
  tenantId: string,
): Promise<void> {
  if (recordIds.length === 0) return;
  const records = await tx.attendance_records.findMany({
    where: { id: { in: recordIds }, tenant_id: tenantId },
    select: { id: true, status: true },
    take: recordIds.length,
  });
  if (records.some((record) => record.status === 'approved')) {
    throw new ConflictException(
      'Attendance register is approved and cannot be changed',
    );
  }
}
