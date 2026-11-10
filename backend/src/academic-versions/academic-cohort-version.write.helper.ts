import { ConflictException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { withNaturalKeyLock } from '../common/natural-key-lock.helper';
import { CohortVersionBodyDto } from './dto/cohort-version.dto';
import {
  findVersionIntentResult,
  mapAcademicVersionError,
  recordVersionIntent,
  resolveAcademicVersionTenant,
  versionIntentDigest,
} from './academic-version-intent.helper';
import { assertAcademicVersionScope } from './academic-version-scope.helper';
import { loadCohortVersion } from './academic-cohort-version.read.helper';

/** Serializes cohort writes per intent (create) or per cohort (supersede). */
export const COHORT_LOCK = 'academic-cohort';

type Db = Prisma.TransactionClient;

/** A cohort may only sit in a published calendar of the same tenant and school. */
export async function assertPeriodPublished(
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
 * Supersede the current published cohort version. The prior version is marked
 * superseded (never deleted) before the next published version is inserted, so
 * the partial unique index allows it. A lost race matches zero rows.
 */
export async function supersedeCohortVersion(
  prisma: PrismaService,
  userId: string,
  cohortKey: string,
  dto: CohortVersionBodyDto,
) {
  const tenantId = await resolveAcademicVersionTenant(prisma, userId);
  await assertAcademicVersionScope(
    prisma,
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
    prisma,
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
      if (prior) return loadCohortVersion(tx, tenantId, organizationId, prior);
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
        throw new ConflictException('academic.cohort_superseded_concurrently');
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
