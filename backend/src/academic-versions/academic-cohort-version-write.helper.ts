import { Prisma } from '@prisma/client';
import { attendanceSchoolScope } from '../attendance/attendance-configured-session-read.helper';
import { DomainException } from '../common/errors/domain.exception';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { requireAppliedSchema } from '../common/pending-schema.helper';
import { PrismaService } from '../prisma/prisma.service';
import { deriveCohortClass } from './academic-cohort-class-derive.helper';
import {
  CohortAnswer,
  withOneClassDerivation,
} from './academic-cohort-class-state.helper';
import {
  COHORT_SELECT,
  assertCohortInputs,
  toCohortView,
} from './academic-cohort-version.helper';
import { assertSchoolInstitutionModel } from './academic-institution-model.helper';
import {
  ACADEMIC_VERSION_INTENTS_MIGRATION,
  ACADEMIC_VERSIONS_FEATURE,
  academicIntentDigest,
  assertSameIntentDigest,
  rethrowAcademicWriteError,
} from './academic-version-common.helper';
import { RecordBoundaryCohortPublishDto } from './dto/record-boundary-cohort.dto';

/** The serializable cohort-version write path of AcademicCohortVersionService. */
export function write(
  prisma: PrismaService,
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
): Promise<CohortAnswer> {
  return guarded(async () => {
    const org = await school(prisma, actorId, tenantId, roleScope);
    await assertSchoolInstitutionModel(prisma, tenantId, org, operation);
    const digest = academicIntentDigest(dto);
    const replay = await byIntent(prisma, tenantId, org, dto.intent_id, digest);
    if (replay) return replay;
    await assertCohortInputs(prisma, tenantId, org, dto);
    try {
      // FR-005.b: the class and section commit with the version or not at all.
      const row = await prisma.$transaction(
        async (tx) => {
          const version = await effect(tx, org, digest);
          await deriveCohortClass(tx, tenantId, org, version);
          return version;
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
      );
      return withOneClassDerivation(prisma, tenantId, org, toCohortView(row));
    } catch (error) {
      if (error instanceof DomainException) throw error;
      const winner = await byIntent(
        prisma,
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

export function versionData(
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

async function byIntent(
  prisma: PrismaService,
  tenantId: string,
  org: string,
  intentId: string,
  digest: string,
) {
  const row = await prisma.academic_cohort_versions.findFirst({
    where: { tenant_id: tenantId, organization_id: org, intent_id: intentId },
    select: COHORT_SELECT,
  });
  if (!row) return null;
  assertSameIntentDigest(row.intent_digest, digest);
  return withOneClassDerivation(prisma, tenantId, org, toCohortView(row));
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
