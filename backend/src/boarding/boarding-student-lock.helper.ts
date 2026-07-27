import { NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';

/**
 * Lock the live student row at the write boundary. A preflight deleted_at
 * check can go stale while the request waits on another lock; without this
 * row lock the write can succeed after withdrawal and leave a hidden occupied
 * bed, boarding allocation, or pending exeat behind.
 */
export async function lockLiveBoardingStudent(
  tx: Pick<Prisma.TransactionClient, '$queryRaw'>,
  studentId: string,
  tenantId: string,
) {
  const [student] = await tx.$queryRaw<Array<{ id: string }>>(Prisma.sql`
    SELECT id
    FROM public.students
    WHERE id = ${studentId}::uuid
      AND tenant_id = ${tenantId}::uuid
      AND deleted_at IS NULL
    FOR UPDATE
  `);
  if (!student) throw new NotFoundException('Student not found');
}
