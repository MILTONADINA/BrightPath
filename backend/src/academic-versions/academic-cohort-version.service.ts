import { randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { attendanceSchoolScope } from '../attendance/attendance-configured-session-read.helper';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { requireAppliedSchema } from '../common/pending-schema.helper';
import { PrismaService } from '../prisma/prisma.service';
import {
  COHORT_SELECT,
  CohortView,
  activeCohortMembers,
  assertCohortInputs,
  cohortHistory,
  listCohorts,
  toCohortView,
} from './academic-cohort-version.helper';
import { assertSchoolInstitutionModel } from './academic-institution-model.helper';
import {
  ACADEMIC_VERSION_INTENTS_MIGRATION,
  ACADEMIC_VERSIONS_FEATURE,
  academicIntentDigest,
  academicVersionNotFound,
  academicVersionStale,
  assertSameIntentDigest,
  rethrowAcademicWriteError,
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
  ): Promise<CohortView> {
    return this.write(
      actorId,
      tenantId,
      roleScope,
      dto,
      'ACADEMIC_COHORT_PUBLISH',
      (tx, org, digest) =>
        tx.academic_cohort_versions.create({
          data: {
            ...this.versionData(tenantId, org, actorId, dto, digest),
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
  ): Promise<CohortView> {
    return this.write(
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
            ...this.versionData(tenantId, org, actorId, fields, digest),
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
    return this.guarded(async () => {
      const org = await this.school(actorId, tenantId, roleScope);
      return listCohorts(this.prisma, tenantId, org, query);
    });
  }

  history(
    actorId: string,
    tenantId: string,
    roleScope: ActorOrganizationScope,
    cohortKey: string,
  ) {
    return this.guarded(async () => {
      const org = await this.school(actorId, tenantId, roleScope);
      return cohortHistory(this.prisma, tenantId, org, cohortKey);
    });
  }

  private write(
    actorId: string,
    tenantId: string,
    roleScope: ActorOrganizationScope,
    dto: RecordBoundaryCohortPublishDto,
    operation: 'ACADEMIC_COHORT_PUBLISH' | 'ACADEMIC_COHORT_SUPERSEDE',
    effect: (
      tx: Prisma.TransactionClient,
      org: string,
      digest: string,
    ) => Promise<Parameters<typeof toCohortView>[0]>,
  ): Promise<CohortView> {
    return this.guarded(async () => {
      const org = await this.school(actorId, tenantId, roleScope);
      await assertSchoolInstitutionModel(this.prisma, tenantId, org, operation);
      const digest = academicIntentDigest(dto);
      const replay = await this.byIntent(tenantId, org, dto.intent_id, digest);
      if (replay) return replay;
      await assertCohortInputs(this.prisma, tenantId, org, dto);
      try {
        const row = await this.prisma.$transaction(
          (tx) => effect(tx, org, digest),
          {
            isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
          },
        );
        return toCohortView(row);
      } catch (error) {
        if (error instanceof DomainException) throw error;
        const winner = await this.byIntent(
          tenantId,
          org,
          dto.intent_id,
          digest,
        );
        if (winner) return winner;
        return rethrowAcademicWriteError(error, 'The cohort');
      }
    });
  }

  private versionData(
    tenantId: string,
    org: string,
    actorId: string,
    dto: RecordBoundaryCohortPublishDto,
    digest: string,
  ) {
    return {
      tenant_id: tenantId,
      organization_id: org,
      calendar_version_id: dto.calendar_version_id,
      name: dto.name,
      level_code: dto.level_code,
      capacity: dto.capacity,
      status: 'published',
      published_by: actorId,
      intent_id: dto.intent_id,
      intent_digest: digest,
    };
  }

  private async byIntent(
    tenantId: string,
    org: string,
    intentId: string,
    digest: string,
  ) {
    const row = await this.prisma.academic_cohort_versions.findFirst({
      where: { tenant_id: tenantId, organization_id: org, intent_id: intentId },
      select: COHORT_SELECT,
    });
    if (!row) return null;
    assertSameIntentDigest(row.intent_digest, digest);
    return toCohortView(row);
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
}
