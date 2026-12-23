/**
 * BM-085: a terms, subjects or grade_levels row written from a published record
 * names its source. The label routes change typed rows only; a sourced row
 * changes by publishing a new version of its record.
 */
import type { Prisma } from '@prisma/client';
import { DomainException } from './errors/domain.exception';
import { ErrorCode } from './errors/error-codes';

/** The subject writers name a row by id; a derived one is refused. */
export async function refuseDerivedSubject(
  db: Pick<Prisma.TransactionClient, 'subjects'>,
  id: string,
  tenantId: string,
): Promise<void> {
  const held = await db.subjects.findFirst({
    where: { id, tenant_id: tenantId },
    select: { source_subject_key: true },
  });
  refuseDerivedRow(held?.source_subject_key);
}

export function refuseDerivedRow(source: string | null | undefined): void {
  if (!source) return;
  throw new DomainException(
    ErrorCode.ACADEMIC_ROW_DERIVED,
    'This was written by a published record. Publish a new version to change it.',
  );
}
