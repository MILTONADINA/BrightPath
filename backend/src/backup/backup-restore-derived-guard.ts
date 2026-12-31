/**
 * BM-085 (PROVISIONAL): a derived row changes only by publishing. A restore
 * replaces whole tables with typed rows, and replacing the years would erase
 * the terms under them, so it is refused before any write when a table it
 * would rewrite holds a derived row. The database guard stands behind this.
 */
import type { Prisma } from '@prisma/client';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { requireTenantId } from '../common/require-tenant-id';

export async function assertNoDerivedRows(
  tx: Pick<Prisma.TransactionClient, 'terms' | 'subjects'>,
  tenantId: string,
  targets: readonly string[],
): Promise<void> {
  requireTenantId(tenantId);
  const termsRewritten =
    targets.includes('terms') || targets.includes('academic_years');
  const term =
    termsRewritten &&
    (await tx.terms.findFirst({
      where: {
        tenant_id: tenantId,
        source_calendar_organization_id: { not: null },
      },
      select: { id: true },
    }));
  const subject =
    targets.includes('subjects') &&
    (await tx.subjects.findFirst({
      where: { tenant_id: tenantId, source_subject_key: { not: null } },
      select: { id: true },
    }));
  if (term || subject) {
    throw new DomainException(
      ErrorCode.ACADEMIC_ROW_DERIVED,
      'Restore is refused: published records wrote some of the terms or subjects it would replace. No changes were made.',
    );
  }
}
