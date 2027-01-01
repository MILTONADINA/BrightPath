import { Prisma } from '@prisma/client';
import type { PresentableDraft } from './institution-rules-drafts.present';
import type {
  Db,
  InstitutionRulesContext,
} from './institution-rules-scope.helper';

export type PendingDraftRow = PresentableDraft & {
  latest_version_no: number;
  superseded: boolean;
};

/**
 * Per family: the version table, the column naming its subject, the column
 * carrying the published draft and the version number column.
 */
const versions = (
  table: string,
  subject: string,
  draft = 'intent_id',
  version = 'version_no',
) => ({
  table: Prisma.raw(`public.${table}`),
  subject: Prisma.raw(subject),
  draft: Prisma.raw(draft),
  version: Prisma.raw(version),
});
const VERSIONS = {
  regulator_authority: versions('regulator_authority_versions', 'regulator_id'),
  accreditor_vocabulary: versions(
    'accreditor_vocabulary_versions',
    'accreditor_id',
  ),
  certification_rule: versions('certification_rule_versions', 'programme_id'),
  lecturer_qualification: versions(
    'tertiary_lecturer_qualifications',
    'subject_id',
    'draft_id',
  ),
  delivery_provider: versions(
    'tertiary_delivery_providers',
    'subject_id',
    'draft_id',
  ),
  achievement_evidence: versions(
    'tertiary_achievement_evidence',
    'subject_id',
    'draft_id',
    'achievement_version',
  ),
  prerequisite_waiver: versions(
    'tertiary_prerequisite_waivers',
    'subject_id',
    'draft_id',
  ),
};

/**
 * Drafts of the school neither published nor ended, by id, each with the latest
 * published version of its subject and whether a later draft of it exists.
 */
export function pendingDrafts(
  db: Db,
  ctx: InstitutionRulesContext,
  family: keyof typeof VERSIONS,
  after: string | undefined,
  take: number,
): Promise<PendingDraftRow[]> {
  return db.$queryRaw<PendingDraftRow[]>(Prisma.sql`
    SELECT d.id, d.subject_id, d.subject_name, d.source_document_ref,
      d.source_document_date, d.content, d.draft_digest, d.author_id,
      d.base_version_no, d.created_at,
      COALESCE((SELECT max(l.${VERSIONS[family].version}) FROM ${VERSIONS[family].table} l
        WHERE l.tenant_id=d.tenant_id AND l.organization_id=d.organization_id
          AND l.${VERSIONS[family].subject}=d.subject_id), 0)::int AS latest_version_no,
      EXISTS(SELECT 1 FROM public.tvet_rule_drafts n
        WHERE n.tenant_id=d.tenant_id AND n.organization_id=d.organization_id
          AND n.family=d.family AND n.subject_id=d.subject_id
          AND n.seq>d.seq) AS superseded
    FROM public.tvet_rule_drafts d
    WHERE d.tenant_id=${ctx.tenantId}::uuid
      AND d.organization_id=${ctx.organizationId}::uuid
      AND d.family=${family}
      AND NOT EXISTS(SELECT 1 FROM ${VERSIONS[family].table} v
        WHERE v.tenant_id=d.tenant_id AND v.organization_id=d.organization_id
          AND v.${VERSIONS[family].draft}=d.id)
      AND NOT EXISTS(SELECT 1 FROM public.tvet_rule_draft_endings e
        WHERE e.tenant_id=d.tenant_id AND e.organization_id=d.organization_id
          AND e.draft_id=d.id)
      AND (${after ?? null}::uuid IS NULL OR d.id>${after ?? null}::uuid)
    ORDER BY d.id LIMIT ${take}`);
}
