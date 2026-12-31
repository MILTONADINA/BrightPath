import { Prisma } from '@prisma/client';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type { PrismaService } from '../prisma/prisma.service';
import { isOnlySchool } from '../academic/standalone-school.helper';
import {
  deriveCalendarTerms,
  legacyTerms,
  LegacyTerms,
} from './academic-calendar-derived-terms.helper';
import type { CalendarDraftError } from './academic-calendar-validation.helper';
import {
  academicVersionNotFound,
  academicVersionStale,
  fromDbDate,
  rethrowAcademicWriteError,
} from './academic-version-common.helper';

export interface CalendarPublishInput {
  tenantId: string;
  organizationId: string;
  actorId: string;
  versionId: string;
  academicYearId: string;
  intentId: string;
  /** The published version the editor reviewed; null when there was none. */
  supersedesVersionId: string | null;
}

/**
 * Publish one draft and supersede the current published version atomically
 * (FR-003). A per-school, per-year advisory lock serializes concurrent publishes;
 * the caller's reviewed predecessor must still be the published one, so two
 * editors racing leave exactly one authoritative version and the loser gets a
 * stale refusal instead of silently superseding the winner.
 */
export async function publishCalendarInTransaction(
  prisma: PrismaService,
  input: CalendarPublishInput,
): Promise<boolean> {
  try {
    return await prisma.$transaction(
      async (tx) => {
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`academic_calendar:${input.tenantId}:${input.organizationId}:${input.academicYearId}`}))`;
        const current = await tx.academic_calendar_versions.findFirst({
          where: {
            tenant_id: input.tenantId,
            organization_id: input.organizationId,
            academic_year_id: input.academicYearId,
            status: 'published',
          },
          select: { id: true },
        });
        if ((current?.id ?? null) !== input.supersedesVersionId) {
          throw academicVersionStale('The published calendar');
        }
        // Decided once and recorded with the claim, for a retry (BM-156).
        const written = await isOnlySchool(
          tx,
          input.tenantId,
          input.organizationId,
        );
        const claimed = await tx.academic_calendar_versions.updateMany({
          where: {
            id: input.versionId,
            tenant_id: input.tenantId,
            organization_id: input.organizationId,
            status: 'draft',
            publish_intent_id: null,
          },
          data: {
            publish_intent_id: input.intentId,
            legacy_terms_written: written,
          },
        });
        if (claimed.count !== 1)
          throw academicVersionStale('The calendar draft');
        await tx.$executeRaw`SELECT public.academic_calendar_publish(${input.tenantId}::uuid, ${input.organizationId}::uuid, ${input.versionId}::uuid, ${input.actorId}::uuid)`;
        // The rows the journeys read, or the whole publish is refused (BM-085).
        if (written) await deriveCalendarTerms(tx, input);
        return written;
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
  } catch (error) {
    if (error instanceof DomainException) throw error;
    rethrowAcademicWriteError(error, 'The calendar');
  }
}

/** A retried publish answers what it did; an older version recorded nothing. */
export async function withRecordedTerms<T extends object>(
  prisma: PrismaService,
  tenantId: string,
  versionId: string,
  view: T,
): Promise<T & { legacy_terms?: LegacyTerms }> {
  const recorded = await prisma.academic_calendar_versions.findFirst({
    where: { id: versionId, tenant_id: tenantId },
    select: { legacy_terms_written: true },
  });
  const written = recorded?.legacy_terms_written;
  return typeof written === 'boolean'
    ? { ...view, legacy_terms: legacyTerms(written) }
    : view;
}

/** Academic years are tenant-scoped rows; the tenant predicate is explicit. */
export async function calendarYearBounds(
  prisma: PrismaService,
  tenantId: string,
  academicYearId: string,
): Promise<{ start: string; end: string }> {
  const year = await prisma.academic_years.findFirst({
    where: { id: academicYearId, tenant_id: tenantId },
    select: { start_date: true, end_date: true },
  });
  if (!year) throw academicVersionNotFound('Academic year');
  return { start: fromDbDate(year.start_date), end: fromDbDate(year.end_date) };
}

/** Every draft error is returned together so the editor sees the whole list (FR-004). */
export function throwIfDraftInvalid(errors: CalendarDraftError[]): void {
  if (errors.length === 0) return;
  throw new DomainException(
    ErrorCode.ACADEMIC_CALENDAR_DRAFT_INVALID,
    'The calendar draft has errors. Fix them before saving or publishing.',
    { errors },
  );
}
