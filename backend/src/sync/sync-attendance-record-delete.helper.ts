import { ConflictException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

/**
 * Offline delete of an attendance register (hard DELETE: the table has no
 * soft-delete column). An approved register is the official record and is
 * never hard-deleted, on the offline path either. The status predicate sits
 * in the DELETE itself, so an approval committed after the read still blocks
 * it and surfaces as a conflict instead of a silent no-op. An unknown or
 * foreign id stays a silent no-op, as before.
 */
export async function deleteUnapprovedAttendanceRecord(
  prisma: Pick<PrismaService, 'attendance_records' | '$executeRaw'>,
  id: string,
  tenantId: string,
): Promise<void> {
  const existing = await prisma.attendance_records.findFirst({
    where: { id, tenant_id: tenantId },
    select: { status: true },
  });
  if (!existing) return;
  if (existing.status === 'approved') {
    throw new ConflictException(
      'Attendance register is approved and cannot be deleted',
    );
  }
  const deleted =
    await prisma.$executeRaw`DELETE FROM attendance_records WHERE id = ${id}::uuid AND tenant_id = ${tenantId}::uuid AND status <> 'approved'`;
  if (deleted === 0) {
    throw new ConflictException(
      'Attendance register is approved or changed concurrently and cannot be deleted',
    );
  }
}
