import { ConflictException } from '@nestjs/common';
import { Prisma } from '@prisma/client';

/**
 * Lock the selected tenant academic year at the write boundary. The service's
 * current-year lookup can go stale while the request waits; without this lock
 * a rollover can make the write land in a prior year and disappear from the
 * operational roster immediately after a successful response.
 */
export async function lockCurrentBoardingAcademicYear(
  tx: Pick<Prisma.TransactionClient, '$queryRaw'>,
  academicYearId: string,
  tenantId: string,
) {
  const [year] = await tx.$queryRaw<Array<{ id: string }>>(Prisma.sql`
    SELECT id
    FROM public.academic_years
    WHERE id = ${academicYearId}::uuid
      AND tenant_id = ${tenantId}::uuid
      AND is_current = true
    FOR UPDATE
  `);
  if (!year) {
    throw new ConflictException('Academic year changed; retry the request');
  }
}
