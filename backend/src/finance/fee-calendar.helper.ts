import { NotFoundException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { billingPeriod } from './fee-billing-period.helper';

interface FeeCalendar {
  tenantId: string;
  organizationId: string;
  academicYearId: string;
  termId?: string | null;
}

function invalid(message: string): never {
  throw new DomainException(ErrorCode.FINANCE_SCOPE_INVALID, message);
}

/** FR-019.k. Years are tenant-wide; terms can belong to a leaf calendar. */
export async function resolveFeeCalendar(
  db: Pick<Prisma.TransactionClient, 'academic_years' | 'terms'>,
  scope: FeeCalendar,
  frequencies: readonly (string | undefined)[] = [],
) {
  const { tenantId, organizationId, academicYearId, termId } = scope;
  const year = await db.academic_years.findFirst({
    where: { tenant_id: tenantId, id: academicYearId },
    select: { id: true },
  });
  if (!year) throw new NotFoundException('Academic year not found');
  if (termId) {
    const term = await db.terms.findFirst({
      where: {
        tenant_id: tenantId,
        id: termId,
        academic_year_id: academicYearId,
        retired_at: null,
        OR: [
          { source_calendar_organization_id: null },
          { source_calendar_organization_id: organizationId },
        ],
      },
      select: { id: true },
    });
    if (!term) invalid('Term does not belong to the selected academic year');
  }
  for (const frequency of frequencies) {
    const period = billingPeriod(frequency ?? '');
    if (period === 'UNSUPPORTED')
      invalid('Missing or unsupported fee frequency');
    if (period === 'TERM' && !termId) invalid('A per-term fee requires a term');
    if (period === 'YEAR' && termId) invalid('A yearly fee cannot take a term');
  }
}
