import type { Prisma, subject_catalogue_drafts } from '@prisma/client';

export interface DraftContent {
  subject_code: string;
  is_core: boolean;
  base_version: number;
  reason: string;
  grade_level_id: string | null;
  program_id: string | null;
  effective_from: Date;
}

/** The same intent means the same act: every drafted field is compared. */
export const draftMatches = (
  draft: subject_catalogue_drafts,
  content: DraftContent,
) =>
  draft.subject_code === content.subject_code &&
  draft.is_core === content.is_core &&
  draft.base_version === content.base_version &&
  draft.reason === content.reason &&
  (draft.grade_level_id ?? null) === content.grade_level_id &&
  (draft.program_id ?? null) === content.program_id &&
  draft.effective_from?.getTime() === content.effective_from.getTime();

/** STRUCT-SUBJ-006: this author's identical draft that nobody published yet. */
export async function isOpenRepeat(
  tx: Prisma.TransactionClient,
  newest: subject_catalogue_drafts,
  userId: string,
  content: DraftContent,
) {
  if (newest.drafted_by !== userId || !draftMatches(newest, content))
    return false;
  return !(await tx.subject_catalogue_versions.findFirst({
    where: {
      tenant_id: newest.tenant_id,
      organization_id: newest.organization_id,
      draft_id: newest.id,
    },
  }));
}
