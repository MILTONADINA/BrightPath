import type { Prisma } from '@prisma/client';
import {
  academicNotFound,
  hasLiveSubjectCohortAssignment,
  toDefinitionVersionDto,
} from './academic-structure.helper';
import {
  AcademicStaleRefusalException,
  currentPolicyDto,
  type AuthoredIntent,
} from './academic-stale-refusal.helper';
import { actorIdsByVersion } from './assessment-definition-actors.helper';
import {
  DEFINITION_SELECT,
  latestDefinitionVersion,
} from './assessment-definition-persistence.helper';
import { loadPolicyById } from './assessment-policy-persistence.helper';
import { toPolicyVersionDto } from './academic-structure.helper';
import type {
  AssessmentDefinitionVersionDto,
  AssessmentPolicyVersionDto,
} from './dto/academic-structure.dto';

/**
 * BP-ASSESSMENT-DEFINE-001 FR-002 / FR-005 (INV-CONC-019): "a stale roster, assignment,
 * assessment or policy MUST fail before a grade commits".
 *
 * The precondition a grade commit runs on ITS OWN transaction client, before any grade write:
 *   1. takes a KEY SHARE lock on the school row, which conflicts with the FOR UPDATE lock every
 *      policy publish/supersede and definition define/change takes (lockSchoolRow), so no new
 *      definition or policy version can commit between this check and the grade write;
 *   2. re-reads the committing actor's live subject/cohort/period assignment (NO_ASSIGNMENT);
 *   3. re-reads the current definition version (STALE_BASE_VERSION when the author's base differs);
 *   4. re-reads the definition's bound policy version (POLICY_STALE when the author's base differs).
 * Each refusal carries the retained-intent body (authored intent + current authorized version)
 * and writes nothing. The assignment is checked first so an unassigned actor learns nothing about
 * the current version. Every read predicates tenant_id and the school leaf organization_id.
 *
 * Not wired: feature 01 owns the grade commit path, and legacy grades reference legacy
 * assessments, not definition versions. The roster version has no source yet. Both are open
 * questions recorded in the commit message and the s02 open-questions file.
 */

type Tx = Prisma.TransactionClient;

export interface GradeCommitPreconditionInput {
  tenantId: string;
  organizationId: string;
  definitionId: string;
  baseDefinitionVersion: number;
  basePolicyVersionId: string;
  committingActorId: string;
  authored: AuthoredIntent;
}

export interface GradeCommitPreconditionResult {
  definition: AssessmentDefinitionVersionDto;
  policy: AssessmentPolicyVersionDto;
}

async function lockSchoolForGradeCommit(
  tx: Tx,
  tenantId: string,
  organizationId: string,
): Promise<void> {
  const locked = await tx.$queryRaw<{ id: string }[]>`
    SELECT id FROM public.organizations
     WHERE id = ${organizationId}::uuid AND tenant_id = ${tenantId}::uuid
     FOR KEY SHARE`;
  if (locked.length === 0) throw academicNotFound();
}

export async function assertGradeCommitPreconditions(
  tx: Tx,
  input: GradeCommitPreconditionInput,
): Promise<GradeCommitPreconditionResult> {
  const { tenantId, organizationId, definitionId, authored } = input;
  await lockSchoolForGradeCommit(tx, tenantId, organizationId);
  const identity = await tx.assessment_definitions.findFirst({
    where: {
      id: definitionId,
      tenant_id: tenantId,
      organization_id: organizationId,
    },
    select: DEFINITION_SELECT,
  });
  if (!identity) throw academicNotFound();

  const live = await hasLiveSubjectCohortAssignment(
    tx,
    tenantId,
    input.committingActorId,
    identity.cohort_id,
    identity.subject_id,
    organizationId,
    identity.period_id,
  );
  if (!live) {
    throw new AcademicStaleRefusalException('NO_ASSIGNMENT', authored, {
      kind: 'ASSIGNMENT',
      value: { live: false },
    });
  }

  const current = await latestDefinitionVersion(
    tx,
    definitionId,
    tenantId,
    organizationId,
  );
  const actors = await actorIdsByVersion(tx, tenantId, organizationId, [
    current.id,
  ]);
  const definition = toDefinitionVersionDto(
    identity,
    current,
    actors.get(current.id) ?? [],
  );
  if (current.version !== input.baseDefinitionVersion) {
    throw new AcademicStaleRefusalException('STALE_BASE_VERSION', authored, {
      kind: 'ASSESSMENT_DEFINITION_VERSION',
      value: definition,
    });
  }

  const bound = await loadPolicyById(
    tx,
    tenantId,
    organizationId,
    current.policy_version_id,
  );
  if (!bound || bound.id !== input.basePolicyVersionId) {
    throw new AcademicStaleRefusalException('POLICY_STALE', authored, {
      kind: 'ASSESSMENT_POLICY_VERSION',
      value: bound
        ? toPolicyVersionDto(bound)
        : await currentPolicyDto(tx, tenantId, organizationId),
    });
  }
  return { definition, policy: toPolicyVersionDto(bound) };
}
