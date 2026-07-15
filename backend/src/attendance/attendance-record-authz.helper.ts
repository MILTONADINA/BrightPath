import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { assertCanMarkClass } from './attendance-class-ownership.helper';

/**
 * Tenant + object-level authorization for MUTATING/DELETING an attendance record
 * (PATCH/DELETE /attendance/records/:id). The record must be in the caller's
 * tenant (404 otherwise), and a plain teacher may only mutate a record for a
 * class ASSIGNED to them — the same assertCanMarkClass gate the online mark path
 * enforces. Without this a teacher could erase (hard delete) or falsify ANOTHER
 * class's official attendance tenant-wide. Privileged roles bypass the class check.
 */
export async function assertAttendanceRecordMutable(
  prisma: PrismaService,
  id: string,
  tenantId: string,
  userId?: string,
  roles?: string[],
): Promise<void> {
  const record = await prisma.attendance_records.findFirst({
    where: { id, tenant_id: tenantId },
    select: { id: true, class_id: true },
  });
  if (!record) {
    throw new DomainException(
      ErrorCode.RESOURCE_NOT_FOUND,
      'Attendance record not found or access denied',
      { recordId: id },
    );
  }
  await assertCanMarkClass(
    prisma,
    userId ?? '',
    record.class_id ?? '',
    tenantId,
    roles,
  );
}
