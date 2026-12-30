import { Injectable } from '@nestjs/common';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { PrismaService } from '../prisma/prisma.service';
import {
  legacyTerms,
  LegacyTerms,
} from './academic-calendar-derived-terms.helper';
import { withRecordedTerms } from './academic-calendar-publish.helper';
import {
  createDraft,
  guarded,
  mustLoad,
  school,
} from './academic-calendar-draft.helper';
import {
  CalendarView,
  listCalendarViews,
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
    return createDraft(this.prisma, actorId, tenantId, roleScope, dto);
  }

  /** The editor's view of a draft's errors against the current academic year bounds. */
  validation(
    actorId: string,
    tenantId: string,
    roleScope: ActorOrganizationScope,
    versionId: string,
  ): Promise<{ id: string; status: string; errors: CalendarDraftError[] }> {
    return guarded(async () => {
      const organizationId = await school(
        this.prisma,
        actorId,
        tenantId,
        roleScope,
      );
      const { row, view } = await mustLoad(
        this.prisma,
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
  ): Promise<CalendarView & { legacy_terms?: LegacyTerms }> {
    return guarded(async () => {
      const organizationId = await school(
        this.prisma,
        actorId,
        tenantId,
        roleScope,
      );
      const { row, view } = await mustLoad(
        this.prisma,
        tenantId,
        organizationId,
        versionId,
      );
      if (row.publish_intent_id === dto.intent_id)
        return withRecordedTerms(this.prisma, tenantId, versionId, view);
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
      const written = await publishCalendarInTransaction(this.prisma, {
        tenantId,
        organizationId,
        actorId,
        versionId,
        academicYearId: row.academic_year_id,
        intentId: dto.intent_id,
        supersedesVersionId: dto.supersedes_version_id ?? null,
      });
      const published = await mustLoad(
        this.prisma,
        tenantId,
        organizationId,
        versionId,
      );
      return { ...published.view, legacy_terms: legacyTerms(written) };
    });
  }

  list(
    actorId: string,
    tenantId: string,
    roleScope: ActorOrganizationScope,
    query: RecordBoundaryCalendarListQueryDto,
  ) {
    return guarded(async () => {
      const organizationId = await school(
        this.prisma,
        actorId,
        tenantId,
        roleScope,
      );
      return listCalendarViews(this.prisma, tenantId, organizationId, query);
    });
  }
}
