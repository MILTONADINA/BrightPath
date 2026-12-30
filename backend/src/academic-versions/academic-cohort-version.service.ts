import { randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { PrismaService } from '../prisma/prisma.service';
import {
  guarded,
  school,
  versionData,
  write,
} from './academic-cohort-version-write.helper';
import type { CohortAnswer } from './academic-cohort-class-state.helper';
import {
  COHORT_SELECT,
  activeCohortMembers,
  cohortHistory,
  listCohorts,
} from './academic-cohort-version.helper';
import {
  academicVersionNotFound,
  academicVersionStale,
} from './academic-version-common.helper';
import {
  RecordBoundaryCohortListQueryDto,
  RecordBoundaryCohortPublishDto,
  RecordBoundaryCohortSupersedeDto,
} from './dto/record-boundary-cohort.dto';

/**
 * Class/cohort versions (BP-ACADEMIC-COHORT-001, FR-005). A cohort identity
 * (cohort_key) has exactly one published version; superseding it appends the next
 * version and marks the previous one superseded in one serializable transaction.
 * Memberships keep the version they were created against (history is retained);
 * the superseding version applies only to new work.
 */
@Injectable()
export class AcademicCohortVersionService {
  constructor(private readonly prisma: PrismaService) {}

  publish(
    actorId: string,
    tenantId: string,
    roleScope: ActorOrganizationScope,
    dto: RecordBoundaryCohortPublishDto,
  ): Promise<CohortAnswer> {
    return write(
      this.prisma,
      actorId,
      tenantId,
      roleScope,
      dto,
      'ACADEMIC_COHORT_PUBLISH',
      (tx, org, digest) =>
        tx.academic_cohort_versions.create({
          data: {
            ...versionData(tenantId, org, actorId, dto, digest),
            cohort_key: randomUUID(),
            version_no: 1,
          },
          select: COHORT_SELECT,
        }),
    );
  }

  supersede(
    actorId: string,
    tenantId: string,
    roleScope: ActorOrganizationScope,
    cohortKey: string,
    dto: RecordBoundaryCohortSupersedeDto,
  ): Promise<CohortAnswer> {
    return write(
      this.prisma,
      actorId,
      tenantId,
      roleScope,
      dto,
      'ACADEMIC_COHORT_SUPERSEDE',
      async (tx, org, digest) => {
        // Same lock the membership capacity guard takes: no seat is reserved mid-change.
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`academic_cohort:${tenantId}:${cohortKey}`}))`;
        const current = await tx.academic_cohort_versions.findFirst({
          where: {
            tenant_id: tenantId,
            organization_id: org,
            cohort_key: cohortKey,
            status: 'published',
          },
          select: { id: true, version_no: true },
        });
        if (!current) throw academicVersionNotFound('Cohort');
        if (current.version_no !== dto.base_version_no)
          throw academicVersionStale('The cohort');
        const members = await activeCohortMembers(tx, tenantId, org, cohortKey);
        if (dto.capacity < members) {
          throw new DomainException(
            ErrorCode.ACADEMIC_COHORT_CAPACITY_BELOW_MEMBERS,
            'The new capacity is below the number of learners already enrolled.',
            { capacity: dto.capacity, active_members: members },
          );
        }
        await tx.academic_cohort_versions.updateMany({
          where: {
            id: current.id,
            tenant_id: tenantId,
            organization_id: org,
            status: 'published',
          },
          data: { status: 'superseded' },
        });
        const { base_version_no: _base, ...fields } = dto;
        return tx.academic_cohort_versions.create({
          data: {
            ...versionData(tenantId, org, actorId, fields, digest),
            cohort_key: cohortKey,
            version_no: current.version_no + 1,
          },
          select: COHORT_SELECT,
        });
      },
    );
  }

  list(
    actorId: string,
    tenantId: string,
    roleScope: ActorOrganizationScope,
    query: RecordBoundaryCohortListQueryDto,
  ) {
    return guarded(async () => {
      const org = await school(this.prisma, actorId, tenantId, roleScope);
      return listCohorts(this.prisma, tenantId, org, query);
    });
  }

  history(
    actorId: string,
    tenantId: string,
    roleScope: ActorOrganizationScope,
    cohortKey: string,
  ) {
    return guarded(async () => {
      const org = await school(this.prisma, actorId, tenantId, roleScope);
      return cohortHistory(this.prisma, tenantId, org, cohortKey);
    });
  }
}
