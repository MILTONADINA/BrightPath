import { Prisma } from '@prisma/client';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';

/** Lock assessment parents so grade writes serialize with release. */
export async function assertAssessmentsAcceptGradeWrites(
  tx: Prisma.TransactionClient,
  tenantId: string,
  assessmentIds: string[],
): Promise<void> {
  const ids = [...new Set(assessmentIds)];
  if (ids.length === 0) return;
  const rows = await tx.$queryRaw<Array<{ id: string; status: string | null }>>(
    Prisma.sql`
      SELECT id, status
      FROM assessments
      WHERE tenant_id = ${tenantId}::uuid
        AND id IN (${Prisma.join(ids)})
      FOR UPDATE
    `,
  );
  const released = rows.find((row) => row.status === 'released');
  if (released) {
    throw new DomainException(
      ErrorCode.GRADE_LOCKED,
      'Grades for a released assessment cannot be modified',
      { assessmentId: released.id },
    );
  }
}
