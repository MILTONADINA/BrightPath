import { randomUUID } from 'node:crypto';
import type { Prisma } from '@prisma/client';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import {
  defineAssessment,
  type DefinitionVersion,
} from './assessment-definition-binding.helper';
import {
  assertCohortInLeaf,
  assertPeriodInTenant,
  createDefinitionIdentity,
  currentPolicyOrRefuse,
  draftOf,
  insertDefinitionVersion,
  latestForPeriod,
} from './assessment-definition-persistence.helper';
import {
  AcademicStructureRefusalException,
  lockSchoolRow,
  toDefinitionVersionDto,
  writeAcademicAudit,
} from './academic-structure.helper';
import { hasLiveDefinableAssignment } from './assessment-definer-assignment.helper';
import { effectDigest } from './academic-effect-intent.helper';
import {
  assertResponsibleActorsLive,
  writeResponsibleActors,
} from './assessment-definition-actors.helper';
import { runWithEffectIntent } from './academic-effect-intent-persistence.helper';
import {
  authoredIntentOf,
  currentPolicyDto,
  throwIfStaleOrRefused,
} from './academic-stale-refusal.helper';
import type {
  AssessmentDefinitionVersionDto,
  DefineAssessmentDto,
} from './dto/academic-structure.dto';

/**
 * BP-ASSESSMENT-DEFINE-001 (US-02.2, FR-002, FR-005): define an assessment under the school's
 * current policy version and a live subject and cohort assignment, checked at commit. The
 * school row lock comes first; the effect intent then decides replay or a new definition.
 */
export async function defineDefinition(
  tx: Prisma.TransactionClient,
  actorId: string,
  dto: DefineAssessmentDto,
  scope: ActorOrganizationScope | undefined,
  tenantId: string,
  key: string,
): Promise<AssessmentDefinitionVersionDto> {
  await lockSchoolRow(tx, tenantId, dto.organization_id, scope);
  return runWithEffectIntent(
    tx,
    {
      tenantId,
      organizationId: dto.organization_id,
      actorId,
      operation: 'ASSESSMENT_DEFINE',
      key,
      digest: effectDigest('ASSESSMENT_DEFINE', null, dto),
    },
    async () => {
      await assertPeriodInTenant(tx, tenantId, dto.period_id);
      await assertCohortInLeaf(
        tx,
        tenantId,
        dto.organization_id,
        dto.cohort_id,
      );
      const policy = await currentPolicyOrRefuse(
        tx,
        tenantId,
        dto.organization_id,
      );
      const existing = await latestForPeriod(
        tx,
        tenantId,
        dto.organization_id,
        dto.period_id,
      );
      const hasAssignment = await hasLiveDefinableAssignment(
        tx,
        tenantId,
        dto.cohort_id,
        dto.subject_id,
        dto.organization_id,
        dto.period_id,
      );
      const id = randomUUID();
      const verdict = defineAssessment(
        draftOf(dto),
        policy,
        { has_live_assignment: hasAssignment, existing },
        id,
      );
      // US-02.2: a collision names the clashing definition (a definition of this live school pair).
      if (!verdict.ok && verdict.refusal === 'COLLISION') {
        throw collisionRefusal(existing, dto);
      }
      // FR-005: a stale policy retains the authored intent and the current policy version.
      const created = await throwIfStaleOrRefused(
        verdict,
        authoredIntentOf('ASSESSMENT_DEFINE', null, dto),
        {
          policy: () => currentPolicyDto(tx, tenantId, dto.organization_id),
        },
      );
      // FR-002: every responsible actor is checked before any write.
      const actorIds = await assertResponsibleActorsLive(
        tx,
        tenantId,
        dto.organization_id,
        dto,
      );
      const identity = await createDefinitionIdentity(
        tx,
        actorId,
        tenantId,
        dto,
        id,
      );
      const row = await insertDefinitionVersion(
        tx,
        actorId,
        tenantId,
        dto.organization_id,
        id,
        created,
      );
      await writeResponsibleActors(
        tx,
        tenantId,
        dto.organization_id,
        row.id,
        actorIds,
      );
      await writeAcademicAudit(
        tx,
        tenantId,
        actorId,
        'ASSESSMENT_DEFINITION_CREATED',
        'assessment_definition',
        id,
        {
          organization_id: dto.organization_id,
          version: row.version,
          policy_version_id: row.policy_version_id,
          responsible_actor_count: actorIds.length,
        },
        'academic.assessment_definition.define',
      );
      return toDefinitionVersionDto(identity, row, actorIds);
    },
  );
}

function collisionRefusal(
  existing: DefinitionVersion[],
  dto: DefineAssessmentDto,
): AcademicStructureRefusalException {
  const clash = existing.find(
    (d) =>
      d.period_id === dto.period_id &&
      d.subject_id === dto.subject_id &&
      d.cohort_id === dto.cohort_id &&
      d.component_key === dto.component_key,
  );
  return new AcademicStructureRefusalException(
    'COLLISION',
    clash
      ? {
          clashing_definition: {
            definition_id: clash.definition_id,
            component_key: clash.component_key,
            version: clash.version,
          },
        }
      : undefined,
  );
}
