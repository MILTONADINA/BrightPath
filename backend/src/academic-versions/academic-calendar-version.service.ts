import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { withNaturalKeyLock } from '../common/natural-key-lock.helper';
import {
  CreateCalendarDraftDto,
  ListCalendarVersionsQueryDto,
  PublishCalendarDto,
} from './dto/calendar-version.dto';
import {
  findVersionIntentResult,
  mapAcademicVersionError,
  recordVersionIntent,
  resolveAcademicVersionTenant,
  versionIntentDigest,
} from './academic-version-intent.helper';
import {
  assertAcademicVersionScope,
  assertSchoolCalendarInstitution,
} from './academic-version-scope.helper';
import {
  listCalendarVersions,
  loadCalendarVersion,
  validateCalendarTerm,
} from './academic-calendar-version.read.helper';

/** Serializes every calendar write for one school year (version numbering, publish). */
const CALENDAR_YEAR_LOCK = 'academic-calendar-year';

/**
 * BP-ACADEMIC-CALENDAR-001 (FR-003, FR-004). A calendar is drafted, then published
 * by a deliberate action. A published calendar is immutable; a change is a new
 * draft version that supersedes the published one only when it is published.
 */
@Injectable()
export class AcademicCalendarVersionService {
  constructor(private readonly prisma: PrismaService) {}

  async createDraft(userId: string, dto: CreateCalendarDraftDto) {
    const tenantId = await resolveAcademicVersionTenant(this.prisma, userId);
    const organizationType = await assertAcademicVersionScope(
      this.prisma,
      tenantId,
      userId,
      dto.organization_id,
    );
    assertSchoolCalendarInstitution(organizationType);
    const terms = dto.terms.map(validateCalendarTerm);
    const organizationId = dto.organization_id;
    const digest = versionIntentDigest(
      'CALENDAR_DRAFT_CREATE',
      organizationId,
      {
        academic_year_id: dto.academic_year_id,
        terms: dto.terms,
      },
    );
    return withNaturalKeyLock(
      this.prisma,
      CALENDAR_YEAR_LOCK,
      [tenantId, organizationId, dto.academic_year_id],
      async (tx) => {
        const prior = await findVersionIntentResult(
          tx,
          tenantId,
          organizationId,
          dto.intent_id,
          'CALENDAR_DRAFT_CREATE',
          digest,
        );
        if (prior)
          return loadCalendarVersion(tx, tenantId, organizationId, prior);
        const year = await tx.academic_years.findFirst({
          where: { id: dto.academic_year_id, tenant_id: tenantId },
          select: { id: true },
        });
        if (!year) throw new NotFoundException('academic.year_not_found');
        const latest = await tx.academic_calendar_versions.aggregate({
          where: {
            tenant_id: tenantId,
            organization_id: organizationId,
            academic_year_id: dto.academic_year_id,
          },
          _max: { version_no: true },
        });
        const version = await tx.academic_calendar_versions.create({
          data: {
            tenant_id: tenantId,
            organization_id: organizationId,
            academic_year_id: dto.academic_year_id,
            version_no: (latest._max.version_no ?? 0) + 1,
            status: 'draft',
            created_by: userId,
          },
          select: { id: true },
        });
        for (const term of terms) {
          await tx.academic_calendar_terms.create({
            data: {
              tenant_id: tenantId,
              organization_id: organizationId,
              version_id: version.id,
              term_no: term.term_no,
              label: term.label,
              starts_on: term.startsOn,
              ends_on: term.endsOn,
            },
          });
        }
        await recordVersionIntent(tx, {
          tenantId,
          organizationId,
          intentId: dto.intent_id,
          operation: 'CALENDAR_DRAFT_CREATE',
          digest,
          resultId: version.id,
          actorId: userId,
        });
        return loadCalendarVersion(tx, tenantId, organizationId, version.id);
      },
    ).catch(mapAcademicVersionError);
  }

  async publish(userId: string, versionId: string, dto: PublishCalendarDto) {
    const tenantId = await resolveAcademicVersionTenant(this.prisma, userId);
    await assertAcademicVersionScope(
      this.prisma,
      tenantId,
      userId,
      dto.organization_id,
    );
    const organizationId = dto.organization_id;
    const version = await this.prisma.academic_calendar_versions.findFirst({
      where: {
        id: versionId,
        tenant_id: tenantId,
        organization_id: organizationId,
      },
      select: { academic_year_id: true },
    });
    if (!version) throw new NotFoundException('academic.calendar_not_found');
    const digest = versionIntentDigest('CALENDAR_PUBLISH', organizationId, {
      version_id: versionId,
    });
    return withNaturalKeyLock(
      this.prisma,
      CALENDAR_YEAR_LOCK,
      [tenantId, organizationId, version.academic_year_id],
      async (tx) => {
        const prior = await findVersionIntentResult(
          tx,
          tenantId,
          organizationId,
          dto.intent_id,
          'CALENDAR_PUBLISH',
          digest,
        );
        if (prior)
          return loadCalendarVersion(tx, tenantId, organizationId, prior);
        // The database function re-checks draft status, terms and tenant/school
        // scope under row locks, and supersedes the prior published calendar.
        await tx.$executeRaw(
          Prisma.sql`SELECT public.academic_calendar_publish(${tenantId}::uuid, ${organizationId}::uuid, ${versionId}::uuid, ${userId}::uuid)`,
        );
        await recordVersionIntent(tx, {
          tenantId,
          organizationId,
          intentId: dto.intent_id,
          operation: 'CALENDAR_PUBLISH',
          digest,
          resultId: versionId,
          actorId: userId,
        });
        return loadCalendarVersion(tx, tenantId, organizationId, versionId);
      },
    ).catch(mapAcademicVersionError);
  }

  async list(userId: string, query: ListCalendarVersionsQueryDto) {
    const tenantId = await resolveAcademicVersionTenant(this.prisma, userId);
    await assertAcademicVersionScope(
      this.prisma,
      tenantId,
      userId,
      query.organization_id,
    );
    return listCalendarVersions(this.prisma, tenantId, query);
  }
}
