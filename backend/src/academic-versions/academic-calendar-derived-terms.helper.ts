/**
 * BM-085 (PROVISIONAL), feature 31 FR-003: a published school calendar writes
 * the `terms` rows the journeys read, inside the publishing transaction. A term
 * row is this school's by (year, number) and `source_calendar_organization_id`;
 * any other holder of a number, typed or another school's, refuses the whole
 * publish. A number the new version drops is kept unchanged.
 */
import type { Prisma } from '@prisma/client';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';

/** `terms.name` is varchar(100); a calendar term label may hold 120. */
const TERM_NAME_MAX = 100;
const TERM_PAGE = 100;

export async function deriveCalendarTerms(
  tx: Prisma.TransactionClient,
  scope: {
    tenantId: string;
    organizationId: string;
    academicYearId: string;
    versionId: string;
  },
): Promise<void> {
  const { tenantId, organizationId, academicYearId } = scope;
  const published = await tx.academic_calendar_terms.findMany({
    where: {
      tenant_id: tenantId,
      organization_id: organizationId,
      version_id: scope.versionId,
    },
    orderBy: { term_no: 'asc' },
    take: TERM_PAGE,
  });
  const long = published.find((t) => t.label.length > TERM_NAME_MAX);
  if (long) {
    throw new DomainException(
      ErrorCode.ACADEMIC_TERM_LABEL_TOO_LONG,
      `Term ${long.term_no}: a term name can have at most ${TERM_NAME_MAX} characters.`,
      { number: long.term_no },
    );
  }
  const existing = await tx.terms.findMany({
    where: {
      tenant_id: tenantId,
      academic_year_id: academicYearId,
      number: { in: published.map((t) => t.term_no) },
    },
    select: { id: true, number: true, source_calendar_organization_id: true },
    take: TERM_PAGE,
  });
  const held = existing.find(
    (t) => t.source_calendar_organization_id !== organizationId,
  );
  if (held) {
    const year = await tx.academic_years.findFirst({
      where: { id: academicYearId, tenant_id: tenantId },
      select: { name: true },
    });
    throw new DomainException(
      ErrorCode.ACADEMIC_TERM_COLLISION,
      `Term ${held.number} of ${year?.name ?? 'this year'} already exists and was not written by this school's calendar.`,
      { number: held.number },
    );
  }
  for (const term of published) {
    const data = {
      name: term.label,
      start_date: term.starts_on,
      end_date: term.ends_on,
    };
    const row = existing.find((t) => t.number === term.term_no);
    if (row) {
      await tx.terms.updateMany({
        where: {
          id: row.id,
          tenant_id: tenantId,
          source_calendar_organization_id: organizationId,
        },
        data,
      });
    } else {
      await tx.terms.create({
        data: {
          ...data,
          tenant_id: tenantId,
          academic_year_id: academicYearId,
          number: term.term_no,
          source_calendar_organization_id: organizationId,
        },
      });
    }
  }
}
