import type { InstitutionRulesDraftResponseDto } from './dto/institution-rules-drafts.dto';
import type { StoredDraft } from './institution-rules-drafts.families';
import type { InstitutionRulesContext } from './institution-rules-scope.helper';

export type PresentableDraft = StoredDraft & {
  base_version_no: number;
  created_at: Date;
};

export function presentDraft(
  row: PresentableDraft,
  ctx: InstitutionRulesContext,
  current: boolean,
): InstitutionRulesDraftResponseDto {
  return {
    id: row.id,
    organization_id: ctx.organizationId,
    subject_id: row.subject_id,
    subject_name: row.subject_name,
    base_version_no: row.base_version_no,
    source_document_ref: row.source_document_ref,
    source_document_date: row.source_document_date.toISOString().slice(0, 10),
    content: row.content as Record<string, unknown>,
    draft_digest: row.draft_digest,
    created_at: row.created_at.toISOString(),
    authored_by_caller: row.author_id === ctx.userId,
    current,
    acted_by: ctx.userId,
  };
}
