import { NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';

/**
 * Acquire the canonical student-row lock shared by relationship mutations and
 * parent-only boarding writes. The live predicate is part of the locking
 * statement, so a caller that waited behind a soft-delete cannot continue
 * using the pre-lock `deleted_at IS NULL` observation.
 */
export async function lockLiveStudent(
  tx: Pick<Prisma.TransactionClient, '$queryRaw'>,
  studentId: string,
  tenantId: string,
): Promise<void> {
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
