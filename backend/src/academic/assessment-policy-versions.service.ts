import { Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import {
  draftOf,
  insertPolicyVersion,
  loadPolicyVersions,
} from './assessment-policy-persistence.helper';
import { PrismaService } from '../prisma/prisma.service';
import { publishOrSupersedePolicy } from './assessment-policy-versions.helper';
import { supersedeCurrentPolicy } from './assessment-policy-supersede.helper';
import {
  academicNotFound,
  lockSchoolRow,
  throwIfRefused,
  toPolicyVersionDto,
  writeAcademicAudit,
} from './academic-structure.helper';
import { effectDigest } from './academic-effect-intent.helper';
import { runWithEffectIntent } from './academic-effect-intent-persistence.helper';
import {
  authoredIntentOf,
  currentPolicyDto,
  throwStalePolicy,
} from './academic-stale-refusal.helper';
import {
  findPolicyVersion,
  listPolicyVersions,
} from './assessment-policy-read.helper';
import type {
  AssessmentPolicyListQueryDto,
  AssessmentPolicyVersionDto,
  PublishAssessmentPolicyDto,
  SupersedeAssessmentPolicyDto,
} from './dto/academic-structure.dto';

/**
 * BP-ASSESSMENT-POLICY-001 (US-02.1, FR-001, FR-005): publish the first immutable grading
 * policy version of a school, or supersede the current one. Every query predicates tenant
 * and school; the school row lock serialises concurrent publishers, and each effect is
 * bound to its Idempotency-Key and body digest (academic-effect-intent.helper). Versions
 * are never edited in place, and no grade is republished here.
 */
@Injectable()
export class AssessmentPolicyVersionsService {
  constructor(private readonly prisma: PrismaService) {}

  async publish(
    actorId: string,
    dto: PublishAssessmentPolicyDto,
    scope: ActorOrganizationScope | undefined,
    tenantId: string,
    key: string,
  ): Promise<AssessmentPolicyVersionDto> {
    return this.prisma.$transaction(async (tx) => {
      await lockSchoolRow(tx, tenantId, dto.organization_id, scope);
      return runWithEffectIntent(
        tx,
        {
          tenantId,
          organizationId: dto.organization_id,
          actorId,
          operation: 'ASSESSMENT_POLICY_PUBLISH',
          key,
          digest: effectDigest('ASSESSMENT_POLICY_PUBLISH', null, dto),
        },
        async () => {
          const versions = await loadPolicyVersions(
            tx,
            tenantId,
            dto.organization_id,
          );
          // A current version exists: publishing a second one is a supersession with a base.
          if (versions.some((v) => v.effective_to === null)) {
            await throwStalePolicy(
              'STALE_BASE_VERSION',
              authoredIntentOf('ASSESSMENT_POLICY_PUBLISH', null, dto),
              () => currentPolicyDto(tx, tenantId, dto.organization_id),
            );
          }
          const next = throwIfRefused(
            publishOrSupersedePolicy(
              versions,
              draftOf(dto),
              randomUUID(),
              null,
            ),
          );
          const created = next[next.length - 1];
          const row = await insertPolicyVersion(
            tx,
            actorId,
            tenantId,
            dto.organization_id,
            created,
            dto,
          );
          await writeAcademicAudit(
            tx,
            tenantId,
            actorId,
            'ASSESSMENT_POLICY_PUBLISHED',
            'assessment_policy_version',
            row.id,
            { organization_id: dto.organization_id, version: created.version },
            'academic.assessment_policy.publish',
          );
          return toPolicyVersionDto({
            ...row,
            organization_id: dto.organization_id,
          });
        },
      );
    });
  }

  /** Supersedes the policy version `id` (must be the current one) with a new, effective-dated version. */
  async supersede(
    actorId: string,
    id: string,
    dto: SupersedeAssessmentPolicyDto,
    scope: ActorOrganizationScope | undefined,
    tenantId: string,
    key: string,
  ): Promise<AssessmentPolicyVersionDto> {
    return this.prisma.$transaction(async (tx) => {
      const target = await tx.assessment_policy_versions.findFirst({
        where: { id, tenant_id: tenantId },
        select: { organization_id: true },
      });
      if (!target) throw academicNotFound();
      await lockSchoolRow(tx, tenantId, target.organization_id, scope);
      if (dto.organization_id !== target.organization_id)
        throw academicNotFound();
      return runWithEffectIntent(
        tx,
        {
          tenantId,
          organizationId: target.organization_id,
          actorId,
          operation: 'ASSESSMENT_POLICY_SUPERSEDE',
          key,
          digest: effectDigest('ASSESSMENT_POLICY_SUPERSEDE', id, dto),
        },
        () =>
          supersedeCurrentPolicy(
            tx,
            actorId,
            id,
            dto,
            tenantId,
            target.organization_id,
          ),
      );
    });
  }

  list(
    query: AssessmentPolicyListQueryDto,
    scope: ActorOrganizationScope | undefined,
    tenantId: string,
  ) {
    return listPolicyVersions(this.prisma, query, scope, tenantId);
  }

  findOne(
    id: string,
    scope: ActorOrganizationScope | undefined,
    tenantId: string,
  ): Promise<AssessmentPolicyVersionDto> {
    return findPolicyVersion(this.prisma, id, scope, tenantId);
  }
}
