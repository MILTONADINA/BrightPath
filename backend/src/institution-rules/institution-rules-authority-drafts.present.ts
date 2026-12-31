import type { InstitutionRulesAuthorityDraftResponseDto } from './dto/institution-rules-authority-drafts.dto';
import type { StoredDraft } from './institution-rules-authority-drafts.families';
import type { InstitutionRulesContext } from './institution-rules-scope.helper';

export function presentAuthorityDraft(
  row: StoredDraft & { base_version_no: number; created_at: Date },
  ctx: InstitutionRulesContext,
  latestVersionNo: number,
): InstitutionRulesAuthorityDraftResponseDto {
  return {
    id: row.id,
    subject_id: row.subject_id,
    subject_name: row.subject_name,
    base_version_no: row.base_version_no,
    source_document_ref: row.source_document_ref,
    source_document_date: row.source_document_date.toISOString().slice(0, 10),
    content: row.content as Record<string, unknown>,
    draft_digest: row.draft_digest,
    created_at: row.created_at.toISOString(),
    authored_by_caller: row.author_id === ctx.userId,
    current: latestVersionNo === row.base_version_no,
  };
}
