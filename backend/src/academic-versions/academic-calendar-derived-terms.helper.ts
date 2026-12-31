/**
 * BM-085 (PROVISIONAL), feature 31 FR-003: a published school calendar writes
 * the `terms` rows the journeys read, inside the publishing transaction. A term
 * row is this school's by (year, number) and `source_calendar_organization_id`;
 * any other holder of a number, typed or another school's, refuses the whole
 * publish. A number the new version drops is retired, or the publish is refused
 * while a row references it (BM-230). Also refused: published dates that overlap
 * an active typed term of any year, or an active term of this year that another
 * writer holds: terms carry no school, so readers would find two on one day.
 */
import type { Prisma } from '@prisma/client';
import { asDerivedRowWriter } from '../common/academic-derived-row.helper';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { findDroppedTerms } from './academic-term-retire.helper';

/** `terms.name` is varchar(100); a calendar term label may hold 120. */
const TERM_NAME_MAX = 100;
const TERM_PAGE = 100;

/** What a publish response says about the `terms` rows (BM-156). */
export const LEGACY_TERMS = [
  'written',
  'not_written_school_not_standalone',
] as const;
export type LegacyTerms = (typeof LEGACY_TERMS)[number];

export const legacyTerms = (written: boolean): LegacyTerms =>
  LEGACY_TERMS[written ? 0 : 1];

/** Called only for a standalone school: its terms alone have rows. */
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
  const typed = await tx.terms.findFirst({
    where: {
      tenant_id: tenantId,
      retired_at: null,
      AND: [
        {
          OR: published.map((t) => ({
            start_date: { lte: t.ends_on },
            end_date: { gte: t.starts_on },
          })),
        },
        {
          OR: [
            { source_calendar_organization_id: null },
            {
              academic_year_id: academicYearId,
              source_calendar_organization_id: { not: organizationId },
            },
          ],
        },
      ],
    },
    orderBy: { start_date: 'asc' },
    select: {
      name: true,
      start_date: true,
      end_date: true,
      source_calendar_organization_id: true,
    },
  });
  if (typed) {
    const clash = published.find(
      (t) => typed.start_date <= t.ends_on && typed.end_date >= t.starts_on,
    );
    throw new DomainException(
      ErrorCode.ACADEMIC_TERM_COLLISION,
      `The term "${clash?.label}" would overlap the term "${typed.name}" ${typed.source_calendar_organization_id ? 'that another calendar wrote' : 'that was entered by hand. Change the dates or remove that term, then publish again'}.`,
    );
  }
  const dropped = await findDroppedTerms(
    tx,
    scope,
    published.map((t) => t.term_no),
  );
  await asDerivedRowWriter(tx, async () => {
    if (dropped.length > 0)
      await tx.terms.updateMany({
        where: {
          id: { in: dropped },
          tenant_id: tenantId,
          source_calendar_organization_id: organizationId,
        },
        data: { retired_at: new Date(), is_current: false },
      });
    for (const term of published) {
      const data = {
        name: term.label,
        start_date: term.starts_on,
        end_date: term.ends_on,
        retired_at: null,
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
  });
}
