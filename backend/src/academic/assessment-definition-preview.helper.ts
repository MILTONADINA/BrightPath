import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import {
  applyNamedRounding,
  computeContribution,
  evaluateScore,
  type ScoreStatus,
} from '../common/graph-academic-structure-policy-helper';
import { PrismaService } from '../prisma/prisma.service';
import {
  academicNotFound,
  parseStatusSemantics,
  throwIfRefused,
  toPolicyVersion,
} from './academic-structure.helper';
import { resolvePolicyWeight } from './assessment-definition-binding.helper';
import {
  assertDefinitionReadable,
  type AssessmentReadActor,
} from './assessment-read-actor.helper';
import {
  findDefinitionIdentity,
  latestDefinitionVersion,
} from './assessment-definition-persistence.helper';
import { loadPolicyById } from './assessment-policy-persistence.helper';
import type {
  AssessmentPreviewDto,
  PreviewAssessmentDto,
} from './dto/academic-structure.dto';

/**
 * BP-ASSESSMENT-POLICY-001 preview (FR-006, SC-004): computes the contribution of exact source
 * values under the policy version the definition is bound to. Writes nothing; the result is
 * labelled preview: true and is never stored as authority. A client total is not an input.
 */
export async function previewDefinition(
  prisma: PrismaService,
  tenantId: string,
  id: string,
  dto: PreviewAssessmentDto,
  scope: ActorOrganizationScope | undefined,
  actor: AssessmentReadActor,
): Promise<AssessmentPreviewDto> {
  const identity = await findDefinitionIdentity(prisma, tenantId, id, scope);
  await assertDefinitionReadable(prisma, tenantId, identity, actor);
  const current = await latestDefinitionVersion(
    prisma,
    id,
    tenantId,
    identity.organization_id,
  );
  const policyRow = await loadPolicyById(
    prisma,
    tenantId,
    identity.organization_id,
    current.policy_version_id,
  );
  if (!policyRow) throw academicNotFound();
  const policy = toPolicyVersion(policyRow);
  const scored = throwIfRefused(
    evaluateScore(
      { status: dto.status as ScoreStatus, score: dto.score },
      current.max_score,
      parseStatusSemantics(policyRow.status_semantics),
    ),
  );
  if (scored.kind !== 'ENTERED') {
    return {
      preview: true,
      outcome: scored.kind,
      contribution: null,
      rounded_contribution: null,
      rounding_policy: policy.rounding_policy,
    };
  }
  const exact = computeContribution(
    scored.score,
    current.max_score,
    throwIfRefused(resolvePolicyWeight(policy, identity.component_key)),
  );
  const rounded = throwIfRefused(
    applyNamedRounding(exact, policy.rounding_policy),
  );
  return {
    preview: true,
    outcome: 'ENTERED',
    contribution: exact.toFixed(),
    rounded_contribution: rounded.toFixed(2),
    rounding_policy: policy.rounding_policy,
  };
}
