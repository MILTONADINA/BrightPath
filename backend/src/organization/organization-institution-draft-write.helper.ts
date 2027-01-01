import type { Prisma } from '@prisma/client';
import {
  expectBase,
  same,
} from './organization-institution-draft-rules.helper';
import type { policyContent } from './organization-institution-draft-rules.helper';
import {
  policyDraftView,
  taxonomyDraftView,
} from './organization-institution-draft-view.helper';
import {
  type LeafContext,
  auditSetup,
} from './organization-institutions-scope.helper';

export const NEWEST_DRAFT = { orderBy: { draft_no: 'desc' as const } };
export const NEWEST_VERSION = {
  orderBy: { version_no: 'desc' as const },
  select: { version_no: true },
};

interface DraftSave<C> {
  ctx: LeafContext;
  intentId: string;
  base: number;
  digest: string;
  content: C;
  /** Further audit facts of a taxonomy draft. */
  audit?: Record<string, string>;
}

const scopeOf = (ctx: LeafContext) => ({
  tenant_id: ctx.tenantId,
  organization_id: ctx.organizationId,
});

/** Inside the locked transaction: replay, base compare, then one new draft. */
export async function savePolicyDraft(
  tx: Prisma.TransactionClient,
  save: DraftSave<ReturnType<typeof policyContent>>,
) {
  const scope = scopeOf(save.ctx);
  const prior = await tx.institution_policy_drafts.findFirst({
    where: { ...scope, intent_id: save.intentId },
  });
  if (prior) return policyDraftView(same(prior, save.digest));
  const version = await tx.institution_policy_versions.findFirst({
    where: scope,
    ...NEWEST_VERSION,
  });
  expectBase(version, save.base);
  const last = await tx.institution_policy_drafts.findFirst({
    where: scope,
    ...NEWEST_DRAFT,
  });
  const row = await tx.institution_policy_drafts.create({
    data: {
      ...scope,
      ...save.content,
      draft_no: (last?.draft_no ?? 0) + 1,
      base_version_no: save.base,
      intent_id: save.intentId,
      intent_digest: save.digest,
      drafted_by: save.ctx.userId,
    },
  });
  await auditSetup(
    tx,
    save.ctx,
    'policy.draft.saved',
    'institution_policy_draft',
    row.id,
    { draft_no: row.draft_no },
  );
  return policyDraftView(row);
}

export async function saveTaxonomyDraft(
  tx: Prisma.TransactionClient,
  save: DraftSave<{ institution_type: string; local_label: string | null }>,
) {
  const scope = scopeOf(save.ctx);
  const prior = await tx.institution_taxonomy_drafts.findFirst({
    where: { ...scope, intent_id: save.intentId },
  });
  if (prior) return taxonomyDraftView(same(prior, save.digest));
  const version = await tx.institution_taxonomy_versions.findFirst({
    where: scope,
    ...NEWEST_VERSION,
  });
  expectBase(version, save.base);
  const last = await tx.institution_taxonomy_drafts.findFirst({
    where: scope,
    ...NEWEST_DRAFT,
  });
  const row = await tx.institution_taxonomy_drafts.create({
    data: {
      ...scope,
      ...save.content,
      draft_no: (last?.draft_no ?? 0) + 1,
      base_version_no: save.base,
      intent_id: save.intentId,
      intent_digest: save.digest,
      drafted_by: save.ctx.userId,
    },
  });
  await auditSetup(
    tx,
    save.ctx,
    'taxonomy.draft.saved',
    'institution_taxonomy_draft',
    row.id,
    { draft_no: row.draft_no, ...save.audit },
  );
  return taxonomyDraftView(row);
}
