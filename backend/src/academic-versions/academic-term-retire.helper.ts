/**
 * BM-230 (PROVISIONAL), feature 31 FR-003: the school's active terms of a year
 * whose numbers the new version no longer names. One that any row references
 * refuses the whole publish.
 */
import type { Prisma } from '@prisma/client';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { findReferencedTerm } from './academic-term-references.helper';

export async function findDroppedTerms(
  tx: Prisma.TransactionClient,
  scope: {
    tenantId: string;
    organizationId: string;
    academicYearId: string;
  },
  numbers: number[],
): Promise<string[]> {
  const dropped = await tx.terms.findMany({
    where: {
      tenant_id: scope.tenantId,
      academic_year_id: scope.academicYearId,
      source_calendar_organization_id: scope.organizationId,
      retired_at: null,
      number: { notIn: numbers },
    },
    select: { id: true, number: true },
    orderBy: { number: 'asc' },
    take: 100,
  });
  if (dropped.length === 0) return [];
  const ids = dropped.map((t) => t.id);
  const used = await findReferencedTerm(tx, scope.tenantId, ids);
  if (used) {
    const number = dropped.find((t) => t.id === used)?.number;
    throw new DomainException(
      ErrorCode.ACADEMIC_TERM_IN_USE,
      `Term ${number} is already used by school records, so this calendar cannot drop it. Keep term ${number} and publish again.`,
      { number },
    );
  }
  return ids;
}
