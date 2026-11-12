import type { Prisma } from '@prisma/client';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { supersedeAssessment } from './assessment-definition-binding.helper';
import {
  assertCohortInLeaf,
  currentPolicyOrRefuse,
  draftOf,
  findDefinitionIdentity,
  insertDefinitionVersion,
  latestDefinitionVersion,
} from './assessment-definition-persistence.helper';
import {
  hasLiveSubjectCohortAssignment,
  lockSchoolRow,
  throwIfRefused,
  toDefinitionVersion,
  toDefinitionVersionDto,
  writeAcademicAudit,
} from './academic-structure.helper';
import { effectDigest } from './academic-effect-intent.helper';
import {
  assertResponsibleActorsLive,
  writeResponsibleActors,
} from './assessment-definition-actors.helper';
import { runWithEffectIntent } from './academic-effect-intent-persistence.helper';
import type {
  ChangeAssessmentDto,
  ChangeAssessmentResponseDto,
} from './dto/academic-structure.dto';

/**
 * BP-ASSESSMENT-DEFINE-001 (US-02.2, FR-002, FR-005): a change writes version N+1 and keeps
 * version N. The definition's school is resolved first, then the school row is locked, and
 * the effect intent decides replay or a new version. Nothing is updated in place.
 */
export async function changeDefinition(
  tx: Prisma.TransactionClient,
  actorId: string,
  id: string,
  dto: ChangeAssessmentDto,
  scope: ActorOrganizationScope | undefined,
  tenantId: string,
  key: string,
): Promise<ChangeAssessmentResponseDto> {
  const identity = await findDefinitionIdentity(tx, tenantId, id, scope);
  await lockSchoolRow(tx, tenantId, identity.organization_id, scope);
  return runWithEffectIntent(
    tx,
    {
      tenantId,
      organizationId: identity.organization_id,
      actorId,
      operation: 'ASSESSMENT_CHANGE',
      key,
      digest: effectDigest('ASSESSMENT_CHANGE', id, dto),
    },
    async () => {
      await assertCohortInLeaf(
        tx,
        tenantId,
        identity.organization_id,
        dto.cohort_id,
      );
      const current = await latestDefinitionVersion(
        tx,
        id,
        tenantId,
        identity.organization_id,
      );
      const policy = await currentPolicyOrRefuse(
        tx,
        tenantId,
        identity.organization_id,
      );
      const hasAssignment = await hasLiveSubjectCohortAssignment(
        tx,
        tenantId,
        actorId,
        dto.cohort_id,
        dto.subject_id,
        identity.organization_id,
        dto.period_id,
      );
      const outcome = throwIfRefused(
        supersedeAssessment(
          toDefinitionVersion(identity, current),
          dto.base_version,
          draftOf(dto),
          policy,
          { has_live_assignment: hasAssignment, existing: [] },
          // Grades do not yet bind to definition versions (feature 01), so nothing is in use.
          false,
        ),
      );
      // FR-002: every responsible actor is checked before any write.
      const actorIds = await assertResponsibleActorsLive(
        tx,
        tenantId,
        identity.organization_id,
        dto,
      );
      const row = await insertDefinitionVersion(
        tx,
        actorId,
        tenantId,
        identity.organization_id,
        id,
        outcome.next,
      );
      await writeResponsibleActors(
        tx,
        tenantId,
        identity.organization_id,
        row.id,
        actorIds,
      );
      await writeAcademicAudit(
        tx,
        tenantId,
        actorId,
        'ASSESSMENT_DEFINITION_SUPERSEDED',
        'assessment_definition',
        id,
        {
          organization_id: identity.organization_id,
          version: row.version,
          supersedes_version: current.version,
          responsible_actor_count: actorIds.length,
        },
      );
      return {
        ...toDefinitionVersionDto(identity, row, actorIds),
        in_use: outcome.in_use,
        prior_version_retained: true,
      };
    },
  );
}
