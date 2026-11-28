import { attendanceSchoolScope } from '../attendance/attendance-configured-session-read.helper';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { requireAppliedSchema } from '../common/pending-schema.helper';
import { PrismaService } from '../prisma/prisma.service';
import {
  CalendarView,
  loadCalendarView,
} from './academic-calendar-read.helper';
import {
  calendarYearBounds,
  throwIfDraftInvalid,
} from './academic-calendar-publish.helper';
import { validateCalendarTerms } from './academic-calendar-validation.helper';
import { assertSchoolInstitutionModel } from './academic-institution-model.helper';
import {
  ACADEMIC_VERSION_INTENTS_MIGRATION,
  ACADEMIC_VERSIONS_FEATURE,
  academicIntentDigest,
  academicVersionNotFound,
  assertSameIntentDigest,
  rethrowAcademicWriteError,
  toDbDate,
} from './academic-version-common.helper';
import { RecordBoundaryCalendarDraftDto } from './dto/record-boundary-calendar.dto';

/** Draft creation and shared reads of AcademicCalendarVersionService. */
export function createDraft(
  prisma: PrismaService,
  actorId: string,
  tenantId: string,
  roleScope: ActorOrganizationScope,
  dto: RecordBoundaryCalendarDraftDto,
): Promise<CalendarView> {
  return guarded(async () => {
    const organizationId = await school(prisma, actorId, tenantId, roleScope);
    await assertSchoolInstitutionModel(
      prisma,
      tenantId,
      organizationId,
      'ACADEMIC_CALENDAR_DRAFT',
    );
    const digest = academicIntentDigest(dto);
    const replay = await byIntent(
      prisma,
      tenantId,
      organizationId,
      dto.intent_id,
      digest,
    );
    if (replay) return replay;
    const year = await calendarYearBounds(
      prisma,
      tenantId,
      dto.academic_year_id,
    );
    throwIfDraftInvalid(validateCalendarTerms(dto.terms, year));
    try {
      const id = await prisma.$transaction(async (tx) => {
        const latest = await tx.academic_calendar_versions.findFirst({
          where: {
            tenant_id: tenantId,
            organization_id: organizationId,
            academic_year_id: dto.academic_year_id,
          },
          select: { version_no: true },
          orderBy: { version_no: 'desc' },
        });
        const created = await tx.academic_calendar_versions.create({
          data: {
            tenant_id: tenantId,
            organization_id: organizationId,
            academic_year_id: dto.academic_year_id,
            version_no: (latest?.version_no ?? 0) + 1,
            status: 'draft',
            created_by: actorId,
            intent_id: dto.intent_id,
            intent_digest: digest,
          },
          select: { id: true },
        });
        await tx.academic_calendar_terms.createMany({
          data: dto.terms.map((term) => ({
            tenant_id: tenantId,
            organization_id: organizationId,
            version_id: created.id,
            term_no: term.term_no,
            label: term.label,
            starts_on: toDbDate(term.starts_on),
            ends_on: toDbDate(term.ends_on),
          })),
        });
        return created.id;
      });
      return (await mustLoad(prisma, tenantId, organizationId, id)).view;
    } catch (error) {
      // Lost race: the same intent committed first, so return its draft.
      const winner = await byIntent(
        prisma,
        tenantId,
        organizationId,
        dto.intent_id,
        digest,
      );
      if (winner) return winner;
      return rethrowAcademicWriteError(error, 'The calendar');
    }
  });
}

export function guarded<T>(work: () => Promise<T>): Promise<T> {
  return requireAppliedSchema(
    ACADEMIC_VERSIONS_FEATURE,
    ACADEMIC_VERSION_INTENTS_MIGRATION,
    work,
  );
}

export function school(
  prisma: PrismaService,
  actorId: string,
  tenantId: string,
  roleScope: ActorOrganizationScope,
) {
  return attendanceSchoolScope(prisma, actorId, tenantId, roleScope);
}

async function byIntent(
  prisma: PrismaService,
  tenantId: string,
  organizationId: string,
  intentId: string,
  digest: string,
) {
  const found = await loadCalendarView(prisma, tenantId, organizationId, {
    intent_id: intentId,
  });
  if (!found) return null;
  assertSameIntentDigest(found.row.intent_digest, digest);
  return found.view;
}

export async function mustLoad(
  prisma: PrismaService,
  tenantId: string,
  organizationId: string,
  id: string,
) {
  const found = await loadCalendarView(prisma, tenantId, organizationId, {
    id,
  });
  if (!found) throw academicVersionNotFound('Calendar version');
  return found;
}
