import type { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { requireActorId } from '../common/require-actor-id';
import { requireTenantId } from '../common/require-tenant-id';
import type { PrismaService } from '../prisma/prisma.service';
import type {
  CreateParticipationDefinitionDraftDto,
  ParticipationDefinitionEvidenceDto,
} from './dto/participation-definition.dto';
import type {
  DefinitionEvidence,
  ListedDefinitionDraft,
  ParticipationDefinitionInput,
} from './participation-definition-lifecycle.helper';
import { assertSchoolOfTenant } from './participation-definition-reads.helper';

/** Tenant from the principal; the school only selects inside it (FR-017). */
export async function definitionContext(
  prisma: PrismaService,
  req: AuthenticatedRequest,
  schoolId: string,
) {
  const scope = {
    tenantId: requireTenantId(req.user?.tenant_id),
    organizationId: schoolId,
  };
  const actorId = requireActorId(req.user?.sub).toLowerCase();
  await assertSchoolOfTenant(prisma, scope);
  return { scope, actorId };
}

export function toEvidence(
  dto: ParticipationDefinitionEvidenceDto,
): DefinitionEvidence {
  return {
    reason: dto.reason,
    evidenceRef: dto.evidence_ref,
    evidenceProvenance: dto.evidence_provenance,
  };
}

export function toDefinitionInput(
  dto: CreateParticipationDefinitionDraftDto,
): ParticipationDefinitionInput {
  return {
    ...toEvidence(dto),
    intentId: dto.intent_id,
    code: dto.code,
    inputs: dto.inputs,
    windowDays: dto.window_days,
    formulaRef: dto.formula_ref,
    permittedUse: dto.permitted_use,
    effectiveFrom: new Date(dto.effective_from),
    effectiveTo: dto.effective_to ? new Date(dto.effective_to) : null,
    baseDefinitionId: dto.base_definition_id ?? null,
  };
}

/** The draft's idempotency key stays on the server. */
export function toDraftView(draft: ListedDefinitionDraft) {
  const { id, intentId: _intent, ...content } = draft;
  return { draftId: id, ...content };
}
