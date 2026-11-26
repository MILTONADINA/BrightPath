import { Injectable } from '@nestjs/common';
import { attendanceSchoolScope } from '../attendance/attendance-configured-session-read.helper';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { requireAppliedSchema } from '../common/pending-schema.helper';
import { PrismaService } from '../prisma/prisma.service';
import {
  CalendarView,
  listCalendarViews,
  loadCalendarView,
} from './academic-calendar-read.helper';
import {
  calendarYearBounds,
  publishCalendarInTransaction,
  throwIfDraftInvalid,
} from './academic-calendar-publish.helper';
import {
  CalendarDraftError,
  validateCalendarTerms,
} from './academic-calendar-validation.helper';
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
import {
  RecordBoundaryCalendarDraftDto,
  RecordBoundaryCalendarListQueryDto,
  RecordBoundaryCalendarPublishDto,
} from './dto/record-boundary-calendar.dto';

/**
 * School academic-year/term calendar versions (BP-ACADEMIC-CALENDAR-001, FR-003,
 * FR-004). A calendar is drafted, validated and deliberately published as one
 * version; publication supersedes the previous version, which stays readable with
 * its terms. Nothing is edited in place once published (database guard).
 */
@Injectable()
export class AcademicCalendarVersionService {
  constructor(private readonly prisma: PrismaService) {}

  createDraft(
    actorId: string,
    tenantId: string,
    roleScope: ActorOrganizationScope,
    dto: RecordBoundaryCalendarDraftDto,
  ): Promise<CalendarView> {
    return this.guarded(async () => {
      const organizationId = await this.school(actorId, tenantId, roleScope);
      await assertSchoolInstitutionModel(
        this.prisma,
        tenantId,
        organizationId,
        'ACADEMIC_CALENDAR_DRAFT',
      );
      const digest = academicIntentDigest(dto);
      const replay = await this.byIntent(
        tenantId,
        organizationId,
        dto.intent_id,
        digest,
      );
      if (replay) return replay;
      const year = await calendarYearBounds(
        this.prisma,
        tenantId,
        dto.academic_year_id,
      );
      throwIfDraftInvalid(validateCalendarTerms(dto.terms, year));
      try {
        const id = await this.prisma.$transaction(async (tx) => {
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
        return (await this.mustLoad(tenantId, organizationId, id)).view;
      } catch (error) {
        // Lost race: the same intent committed first, so return its draft.
        const winner = await this.byIntent(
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

  /** The editor's view of a draft's errors against the current academic year bounds. */
  validation(
    actorId: string,
    tenantId: string,
    roleScope: ActorOrganizationScope,
    versionId: string,
  ): Promise<{ id: string; status: string; errors: CalendarDraftError[] }> {
    return this.guarded(async () => {
      const organizationId = await this.school(actorId, tenantId, roleScope);
      const { row, view } = await this.mustLoad(
        tenantId,
        organizationId,
        versionId,
      );
      const year = await calendarYearBounds(
        this.prisma,
        tenantId,
        row.academic_year_id,
      );
      return {
        id: row.id,
        status: row.status,
        errors: validateCalendarTerms(view.terms, year),
      };
    });
  }

  publish(
    actorId: string,
    tenantId: string,
    roleScope: ActorOrganizationScope,
    versionId: string,
    dto: RecordBoundaryCalendarPublishDto,
  ): Promise<CalendarView> {
    return this.guarded(async () => {
      const organizationId = await this.school(actorId, tenantId, roleScope);
      const { row, view } = await this.mustLoad(
        tenantId,
        organizationId,
        versionId,
      );
      if (row.publish_intent_id === dto.intent_id) return view;
      if (row.status !== 'draft') {
        throw new DomainException(
          ErrorCode.ACADEMIC_CALENDAR_NOT_DRAFT,
          'Only a draft calendar can be published.',
        );
      }
      const year = await calendarYearBounds(
        this.prisma,
        tenantId,
        row.academic_year_id,
      );
      throwIfDraftInvalid(validateCalendarTerms(view.terms, year));
      await publishCalendarInTransaction(this.prisma, {
        tenantId,
        organizationId,
        actorId,
        versionId,
        academicYearId: row.academic_year_id,
        intentId: dto.intent_id,
        supersedesVersionId: dto.supersedes_version_id ?? null,
      });
      return (await this.mustLoad(tenantId, organizationId, versionId)).view;
    });
  }

  list(
    actorId: string,
    tenantId: string,
    roleScope: ActorOrganizationScope,
    query: RecordBoundaryCalendarListQueryDto,
  ) {
    return this.guarded(async () => {
      const organizationId = await this.school(actorId, tenantId, roleScope);
      return listCalendarViews(this.prisma, tenantId, organizationId, query);
    });
  }

  private guarded<T>(work: () => Promise<T>): Promise<T> {
    return requireAppliedSchema(
      ACADEMIC_VERSIONS_FEATURE,
      ACADEMIC_VERSION_INTENTS_MIGRATION,
      work,
    );
  }

  private school(
    actorId: string,
    tenantId: string,
    roleScope: ActorOrganizationScope,
  ) {
    return attendanceSchoolScope(this.prisma, actorId, tenantId, roleScope);
  }

  private async byIntent(
    tenantId: string,
    organizationId: string,
    intentId: string,
    digest: string,
  ) {
    const found = await loadCalendarView(
      this.prisma,
      tenantId,
      organizationId,
      { intent_id: intentId },
    );
    if (!found) return null;
    assertSameIntentDigest(found.row.intent_digest, digest);
    return found.view;
  }

  private async mustLoad(tenantId: string, organizationId: string, id: string) {
    const found = await loadCalendarView(
      this.prisma,
      tenantId,
      organizationId,
      { id },
    );
    if (!found) throw academicVersionNotFound('Calendar version');
    return found;
  }
}
