import { randomUUID } from 'node:crypto';
import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { withNaturalKeyLock } from '../common/natural-key-lock.helper';
import {
  CohortVersionBodyDto,
  ListCohortHistoryQueryDto,
} from './dto/cohort-version.dto';
import {
  findVersionIntentResult,
  mapAcademicVersionError,
  recordVersionIntent,
  resolveAcademicVersionTenant,
  versionIntentDigest,
} from './academic-version-intent.helper';
import { assertAcademicVersionScope } from './academic-version-scope.helper';
import {
  listCohortHistory,
  loadCohortVersion,
} from './academic-cohort-version.read.helper';

const COHORT_LOCK = 'academic-cohort';

type Db = Prisma.TransactionClient;

/** A cohort may only sit in a published calendar of the same tenant and school. */
async function assertPeriodPublished(
  db: Db,
  tenantId: string,
  organizationId: string,
  calendarVersionId: string,
): Promise<void> {
  const period = await db.academic_calendar_versions.findFirst({
    where: {
      id: calendarVersionId,
      tenant_id: tenantId,
      organization_id: organizationId,
    },
    select: { status: true },
  });
  if (!period) throw new NotFoundException('academic.calendar_not_found');
  if (period.status !== 'published') {
    throw new ConflictException('academic.cohort_period_not_published');
  }
}

/**
 * BP-ACADEMIC-COHORT-001 (FR-005). A cohort is created as a published version
 * inside exactly one published academic period. A change supersedes the current
 * version in the same transaction; the prior version is kept, never deleted.
 */
@Injectable()
export class AcademicCohortVersionService {
  constructor(private readonly prisma: PrismaService) {}

  async createCohort(userId: string, dto: CohortVersionBodyDto) {
    const tenantId = await resolveAcademicVersionTenant(this.prisma, userId);
    await assertAcademicVersionScope(
      this.prisma,
      tenantId,
      userId,
      dto.organization_id,
    );
    const organizationId = dto.organization_id;
    const digest = versionIntentDigest('COHORT_CREATE', organizationId, {
      calendar_version_id: dto.calendar_version_id,
      name: dto.name,
      level_code: dto.level_code,
      capacity: dto.capacity,
    });
    return withNaturalKeyLock(
      this.prisma,
      COHORT_LOCK,
      [tenantId, organizationId, dto.intent_id],
      async (tx) => {
        const prior = await findVersionIntentResult(
          tx,
          tenantId,
          organizationId,
          dto.intent_id,
          'COHORT_CREATE',
          digest,
        );
        if (prior)
          return loadCohortVersion(tx, tenantId, organizationId, prior);
        await assertPeriodPublished(
          tx,
          tenantId,
          organizationId,
          dto.calendar_version_id,
        );
        const created = await tx.academic_cohort_versions.create({
          data: {
            tenant_id: tenantId,
            organization_id: organizationId,
            cohort_key: randomUUID(),
            version_no: 1,
            calendar_version_id: dto.calendar_version_id,
            name: dto.name,
            level_code: dto.level_code,
            capacity: dto.capacity,
            status: 'published',
            published_by: userId,
          },
          select: { id: true },
        });
        await recordVersionIntent(tx, {
          tenantId,
          organizationId,
          intentId: dto.intent_id,
          operation: 'COHORT_CREATE',
          digest,
          resultId: created.id,
          actorId: userId,
        });
        return loadCohortVersion(tx, tenantId, organizationId, created.id);
      },
    ).catch(mapAcademicVersionError);
  }

  async supersedeCohort(
    userId: string,
    cohortKey: string,
    dto: CohortVersionBodyDto,
  ) {
    const tenantId = await resolveAcademicVersionTenant(this.prisma, userId);
    await assertAcademicVersionScope(
      this.prisma,
      tenantId,
      userId,
      dto.organization_id,
    );
    const organizationId = dto.organization_id;
    const digest = versionIntentDigest('COHORT_SUPERSEDE', organizationId, {
      cohort_key: cohortKey,
      calendar_version_id: dto.calendar_version_id,
      name: dto.name,
      level_code: dto.level_code,
      capacity: dto.capacity,
    });
    return withNaturalKeyLock(
      this.prisma,
      COHORT_LOCK,
      [tenantId, organizationId, cohortKey],
      async (tx) => {
        const prior = await findVersionIntentResult(
          tx,
          tenantId,
          organizationId,
          dto.intent_id,
          'COHORT_SUPERSEDE',
          digest,
        );
        if (prior)
          return loadCohortVersion(tx, tenantId, organizationId, prior);
        const current = await tx.academic_cohort_versions.findFirst({
          where: {
            tenant_id: tenantId,
            organization_id: organizationId,
            cohort_key: cohortKey,
            status: 'published',
          },
          select: { id: true, version_no: true },
        });
        if (!current) throw new NotFoundException('academic.cohort_not_found');
        await assertPeriodPublished(
          tx,
          tenantId,
          organizationId,
          dto.calendar_version_id,
        );
        // Supersede the current version first, so the partial unique index
        // allows the new published version. A lost race matches zero rows.
        const superseded = await tx.academic_cohort_versions.updateMany({
          where: {
            id: current.id,
            tenant_id: tenantId,
            organization_id: organizationId,
            status: 'published',
          },
          data: { status: 'superseded' },
        });
        if (superseded.count !== 1) {
          throw new ConflictException(
            'academic.cohort_superseded_concurrently',
          );
        }
        const latest = await tx.academic_cohort_versions.aggregate({
          where: {
            tenant_id: tenantId,
            organization_id: organizationId,
            cohort_key: cohortKey,
          },
          _max: { version_no: true },
        });
        const created = await tx.academic_cohort_versions.create({
          data: {
            tenant_id: tenantId,
            organization_id: organizationId,
            cohort_key: cohortKey,
            version_no: (latest._max.version_no ?? current.version_no) + 1,
            calendar_version_id: dto.calendar_version_id,
            name: dto.name,
            level_code: dto.level_code,
            capacity: dto.capacity,
            status: 'published',
            published_by: userId,
          },
          select: { id: true },
        });
        await recordVersionIntent(tx, {
          tenantId,
          organizationId,
          intentId: dto.intent_id,
          operation: 'COHORT_SUPERSEDE',
          digest,
          resultId: created.id,
          actorId: userId,
        });
        return loadCohortVersion(tx, tenantId, organizationId, created.id);
      },
    ).catch(mapAcademicVersionError);
  }

  async history(
    userId: string,
    cohortKey: string,
    query: ListCohortHistoryQueryDto,
  ) {
    const tenantId = await resolveAcademicVersionTenant(this.prisma, userId);
    await assertAcademicVersionScope(
      this.prisma,
      tenantId,
      userId,
      query.organization_id,
    );
    return listCohortHistory(this.prisma, tenantId, cohortKey, query);
  }
}
