import type { Prisma, subject_catalogue_drafts } from '@prisma/client';

type SchoolScope = { tenant_id: string; organization_id: string };

/**
 * STRUCT-SUBJ-006: the draft this request id was answered with, whatever was
 * drafted since. A draft made before ids were kept separately carries its own.
 */
export async function answeredDraft(
  tx: Prisma.TransactionClient,
  scope: SchoolScope,
  key: string,
): Promise<subject_catalogue_drafts | null> {
  const bound = await tx.subject_catalogue_draft_intents.findFirst({
    where: { ...scope, intent_id: key },
    select: { draft_id: true },
  });
  return tx.subject_catalogue_drafts.findFirst({
    where: bound
      ? { ...scope, id: bound.draft_id }
      : { ...scope, intent_id: key },
  });
}

/** Written in the answering transaction, also when an open draft is returned. */
export async function bindIntent(
  tx: Prisma.TransactionClient,
  draft: subject_catalogue_drafts,
  key: string,
): Promise<void> {
  await tx.subject_catalogue_draft_intents.create({
    data: {
      tenant_id: draft.tenant_id,
      organization_id: draft.organization_id,
      intent_id: key,
      draft_id: draft.id,
      subject_code: draft.subject_code,
      is_core: draft.is_core,
      drafted_by: draft.drafted_by,
    },
  });
}
