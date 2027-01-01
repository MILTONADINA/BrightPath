import type { Prisma } from '@prisma/client';
import { RESEARCH_FAMILY_CANDIDATES } from '../research-authority.helper';
import type { ResearchCatalogueActivateDto } from './dto/research-catalogue.dto';
import {
  RESEARCH_CATALOGUE_APPROVER_FAMILY,
  type ResearchCatalogueApproverPort,
} from './research-catalogue-approver.port';
import {
  auditCatalogueChange,
  catalogueConflict,
  catalogueIntentConflict,
  type CatalogueScope,
} from './research-catalogue.helper';

const school = (scope: CatalogueScope) => ({
  tenant_id: scope.tenantId,
  organization_id: scope.organizationId,
});

// Sequence allocated under the school lock: even equal clock readings are ordered.
function latest(
  tx: Prisma.TransactionClient,
  scope: CatalogueScope,
  family: string,
) {
  return tx.research_family_drafts.findFirst({
    where: { ...school(scope), family },
    orderBy: { revision: 'desc' },
  });
}

export async function addDraft(
  tx: Prisma.TransactionClient,
  scope: CatalogueScope,
  dto: ResearchCatalogueActivateDto,
) {
  const { family, profile_version, reason } = dto;
  const intent_id = dto.intent_id.toLowerCase();
  const where = { ...school(scope), family, profile_version };
  const replay = await tx.research_family_drafts.findFirst({
    where: { ...school(scope), intent_id },
  });
  if (replay) {
    if (
      replay.family !== family ||
      replay.profile_version !== profile_version ||
      replay.reason !== reason ||
      replay.drafted_by !== scope.userId
    )
      throw catalogueIntentConflict();
    return { family, profile_version };
  }
  if (
    (await tx.research_family_drafts.findFirst({ where })) ||
    (await tx.research_family_activations.findFirst({ where }))
  )
    throw catalogueConflict(
      'Choose a version not previously drafted or activated',
    );
  const draft = await tx.research_family_drafts.create({
    data: { ...where, reason, intent_id, drafted_by: scope.userId },
  });
  await auditCatalogueChange(tx, scope, 'research.family.drafted', draft);
  return { family, profile_version };
}

export async function checkDraft(
  tx: Prisma.TransactionClient,
  scope: CatalogueScope,
  dto: ResearchCatalogueActivateDto,
  approver: ResearchCatalogueApproverPort,
) {
  const draft = await latest(tx, scope, dto.family);
  if (!draft || draft.profile_version !== dto.profile_version)
    throw catalogueConflict('Select the newest draft for this family');
  try {
    await approver.requireNamedApproverForWork(
      scope.organizationId,
      RESEARCH_CATALOGUE_APPROVER_FAMILY,
      scope.userId,
      draft.drafted_by ? [draft.drafted_by] : [],
      tx,
    );
  } catch (error) {
    if (error instanceof Error) Object.assign(error, { provenNoEffect: true });
    throw error;
  }
}

export function choices(tx: Prisma.TransactionClient, scope: CatalogueScope) {
  return Promise.all(
    Object.keys(RESEARCH_FAMILY_CANDIDATES).map(async (family) => {
      const draft = await latest(tx, scope, family);
      if (!draft?.drafted_by || draft.drafted_by === scope.userId)
        return { family, profile_version: null };
      const { profile_version } = draft;
      const used = await tx.research_family_activations.findFirst({
        where: { ...school(scope), family, profile_version },
      });
      return { family, profile_version: used ? null : profile_version };
    }),
  );
}
