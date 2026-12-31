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

/** Per family: the latest published version number, and "already published". */
const LATEST = {
  regulator_authority: Prisma.sql`(SELECT max(l.version_no)
    FROM public.regulator_authority_versions l
    WHERE l.tenant_id=d.tenant_id AND l.organization_id=d.organization_id
      AND l.regulator_id=d.subject_id)`,
  accreditor_vocabulary: Prisma.sql`(SELECT max(l.version_no)
    FROM public.accreditor_vocabulary_versions l
    WHERE l.tenant_id=d.tenant_id AND l.organization_id=d.organization_id
      AND l.accreditor_id=d.subject_id)`,
};
const PUBLISHED = {
  regulator_authority: Prisma.sql`EXISTS(SELECT 1
    FROM public.regulator_authority_versions v WHERE v.tenant_id=d.tenant_id
      AND v.organization_id=d.organization_id AND v.intent_id=d.id)`,
  accreditor_vocabulary: Prisma.sql`EXISTS(SELECT 1
    FROM public.accreditor_vocabulary_versions v WHERE v.tenant_id=d.tenant_id
      AND v.organization_id=d.organization_id AND v.intent_id=d.id)`,
};

/** Unpublished drafts with the latest published version of each subject. */
export function pendingAuthorityDrafts(
  prisma: PrismaService,
  ctx: InstitutionRulesContext,
  family: AuthorityFamily,
  after: string | undefined,
  take: number,
): Promise<PendingDraftRow[]> {
  return prisma.$queryRaw<PendingDraftRow[]>(Prisma.sql`
    SELECT d.id, d.subject_id, d.subject_name, d.source_document_ref,
      d.source_document_date, d.content, d.draft_digest, d.author_id,
      d.base_version_no, d.created_at,
      COALESCE(${LATEST[family]}, 0)::int AS latest_version_no
    FROM public.tvet_authority_version_drafts d
    WHERE d.tenant_id=${ctx.tenantId}::uuid AND d.organization_id=${ctx.organizationId}::uuid
      AND d.family=${family}
      AND NOT ${PUBLISHED[family]}
      AND (${after ?? null}::uuid IS NULL OR d.id>${after ?? null}::uuid)
    ORDER BY d.id LIMIT ${take}`);
}
