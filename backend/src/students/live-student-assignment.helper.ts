import { NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';

export async function lockLiveStudentForAssignment(
  tx: Prisma.TransactionClient,
  tenantId: string,
  studentId: string,
): Promise<void> {
  // A conditional no-op touch takes a row lock. A concurrent soft-delete
  // either waits until this assignment commits (then closes it) or wins first,
  // making this predicate affect zero rows.
  const liveStudent = await tx.students.updateMany({
    where: { id: studentId, tenant_id: tenantId, deleted_at: null },
    data: { updated_at: new Date() },
  });
  if (liveStudent.count !== 1) {
    throw new NotFoundException('Student was deleted during assignment');
  }
}
