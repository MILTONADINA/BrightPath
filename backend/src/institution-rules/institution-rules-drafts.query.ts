import { Prisma } from '@prisma/client';
import type { DraftFamily } from './institution-rules-drafts.families';
import type { PresentableDraft } from './institution-rules-drafts.present';
import type {
  Db,
  InstitutionRulesContext,
} from './institution-rules-scope.helper';

export type PendingDraftRow = PresentableDraft & {
  latest_version_no: number;
  superseded: boolean;
};

/** Per family: the version table and the column naming its subject. */
const VERSIONS = {
  regulator_authority: Prisma.raw('public.regulator_authority_versions'),
  accreditor_vocabulary: Prisma.raw('public.accreditor_vocabulary_versions'),
  certification_rule: Prisma.raw('public.certification_rule_versions'),
};
const SUBJECT = {
  regulator_authority: Prisma.raw('regulator_id'),
  accreditor_vocabulary: Prisma.raw('accreditor_id'),
  certification_rule: Prisma.raw('programme_id'),
};

/**
 * Drafts of the school neither published nor ended, by id, each with the latest
 * published version of its subject and whether a later draft of it exists.
 */
export function pendingDrafts(
  db: Db,
  ctx: InstitutionRulesContext,
  family: DraftFamily,
  after: string | undefined,
  take: number,
): Promise<PendingDraftRow[]> {
  return db.$queryRaw<PendingDraftRow[]>(Prisma.sql`
    SELECT d.id, d.subject_id, d.subject_name, d.source_document_ref,
      d.source_document_date, d.content, d.draft_digest, d.author_id,
      d.base_version_no, d.created_at,
      COALESCE((SELECT max(l.version_no) FROM ${VERSIONS[family]} l
        WHERE l.tenant_id=d.tenant_id AND l.organization_id=d.organization_id
          AND l.${SUBJECT[family]}=d.subject_id), 0)::int AS latest_version_no,
      EXISTS(SELECT 1 FROM public.tvet_rule_drafts n
        WHERE n.tenant_id=d.tenant_id AND n.organization_id=d.organization_id
          AND n.family=d.family AND n.subject_id=d.subject_id
          AND n.seq>d.seq) AS superseded
    FROM public.tvet_rule_drafts d
    WHERE d.tenant_id=${ctx.tenantId}::uuid
      AND d.organization_id=${ctx.organizationId}::uuid
      AND d.family=${family}
      AND NOT EXISTS(SELECT 1 FROM ${VERSIONS[family]} v
        WHERE v.tenant_id=d.tenant_id AND v.organization_id=d.organization_id
          AND v.intent_id=d.id)
      AND NOT EXISTS(SELECT 1 FROM public.tvet_rule_draft_endings e
        WHERE e.tenant_id=d.tenant_id AND e.organization_id=d.organization_id
          AND e.draft_id=d.id)
      AND (${after ?? null}::uuid IS NULL OR d.id>${after ?? null}::uuid)
    ORDER BY d.id LIMIT ${take}`);
}
