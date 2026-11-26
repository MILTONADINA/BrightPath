import { ConflictException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { requireAttendanceRecordLeaves } from './attendance-leaf-scope.helper';

/**
 * An approved attendance register is the official record. No entry may be
 * written into it, on any entry path (single, bulk, mark). The caller passes
 * its own transaction client so the status read and the entry write form one
 * Serializable unit: an approval committed after this read conflicts with the
 * write instead of slipping past it.
 *
 * Every referenced register is checked, not only the first. FR-016: this is
 * also the resolving lookup of each register's school leaf; a missing, foreign
 * or unresolved (NULL-leaf) register refuses the whole write, and the returned
 * leaves are the tenant + organization_id every later entry read/write carries.
 */
export async function assertParentRegistersNotApproved(
  tx: Pick<Prisma.TransactionClient, 'attendance_records'>,
  recordIds: string[],
  tenantId: string,
  expectedOrganizationId?: string,
) {
  const leaves = await requireAttendanceRecordLeaves(
    tx,
    tenantId,
    recordIds,
    expectedOrganizationId,
  );
  if ([...leaves.values()].some((record) => record.status === 'approved')) {
    throw new ConflictException(
      'Attendance register is approved and cannot be changed',
    );
  }
  return leaves;
}
