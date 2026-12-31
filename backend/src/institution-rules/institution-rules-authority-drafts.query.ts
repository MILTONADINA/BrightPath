import { Prisma } from '@prisma/client';
import type { PrismaService } from '../prisma/prisma.service';
import type {
  AuthorityFamily,
  StoredDraft,
} from './institution-rules-authority-drafts.families';
import type { InstitutionRulesContext } from './institution-rules-scope.helper';

export type PendingDraftRow = StoredDraft & {
  base_version_no: number;
  created_at: Date;
  latest_version_no: number;
};

const VERSIONS = {
  regulator_authority: Prisma.sql`public.regulator_authority_versions`,
  accreditor_vocabulary: Prisma.sql`public.accreditor_vocabulary_versions`,
};
const SUBJECT = {
  regulator_authority: Prisma.sql`regulator_id`,
  accreditor_vocabulary: Prisma.sql`accreditor_id`,
};

/** Unpublished drafts with the latest published version of each subject. */
export function pendingAuthorityDrafts(
  prisma: PrismaService,
  ctx: InstitutionRulesContext,
  family: AuthorityFamily,
  after: string | undefined,
  take: number,
): Promise<PendingDraftRow[]> {
  const table = VERSIONS[family];
  return prisma.$queryRaw<PendingDraftRow[]>(Prisma.sql`
    SELECT d.id, d.subject_id, d.subject_name, d.source_document_ref,
      d.source_document_date, d.content, d.draft_digest, d.author_id,
      d.base_version_no, d.created_at,
      COALESCE((SELECT max(l.version_no) FROM ${table} l
        WHERE l.tenant_id=d.tenant_id AND l.organization_id=d.organization_id
          AND l.${SUBJECT[family]}=d.subject_id), 0)::int AS latest_version_no
    FROM public.tvet_authority_version_drafts d
    WHERE d.tenant_id=${ctx.tenantId}::uuid AND d.organization_id=${ctx.organizationId}::uuid
      AND d.family=${family}
      AND NOT EXISTS(SELECT 1 FROM ${table} v WHERE v.tenant_id=d.tenant_id
        AND v.organization_id=d.organization_id AND v.intent_id=d.id)
      AND (${after ?? null}::uuid IS NULL OR d.id>${after ?? null}::uuid)
    ORDER BY d.id LIMIT ${take}`);
}
