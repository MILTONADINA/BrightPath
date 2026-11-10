import { randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { withNaturalKeyLock } from '../common/natural-key-lock.helper';
import {
  CohortVersionBodyDto,
  ListCohortHistoryQueryDto,
  PublishCohortDto,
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
import {
  assertPeriodPublished,
  COHORT_LOCK,
  publishCohortVersion,
  supersedeCohortVersion,
} from './academic-cohort-version.write.helper';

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
            status: 'draft',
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
    return supersedeCohortVersion(this.prisma, userId, cohortKey, dto);
  }

  async publishCohort(
    userId: string,
    cohortKey: string,
    versionId: string,
    dto: PublishCohortDto,
  ) {
    return publishCohortVersion(this.prisma, userId, cohortKey, versionId, dto);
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
