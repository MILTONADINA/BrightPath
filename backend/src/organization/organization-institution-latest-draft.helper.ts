import type { PrismaService } from '../prisma/prisma.service';
import {
  policyDraftView,
  taxonomyDraftView,
} from './organization-institution-draft-view.helper';
import {
  NEWEST_DRAFT,
  NEWEST_VERSION,
} from './organization-institution-draft-write.helper';

type Scope = { tenant_id: string; organization_id: string };

/** Only the newest draft against the current version is offered. */
const open = <T extends { base_version_no: number }>(
  draft: T | null,
  current: number,
): T | null => (draft?.base_version_no === current ? draft : null);

export async function readPolicyDraft(prisma: PrismaService, scope: Scope) {
  const [draft, version] = await Promise.all([
    prisma.institution_policy_drafts.findFirst({
      where: scope,
      ...NEWEST_DRAFT,
    }),
    prisma.institution_policy_versions.findFirst({
      where: scope,
      ...NEWEST_VERSION,
    }),
  ]);
  const current_version_no = version?.version_no ?? 0;
  const shown = open(draft, current_version_no);
  return {
    draft: shown ? policyDraftView(shown) : null,
    current_version_no,
  };
}

export async function readTaxonomyDraft(prisma: PrismaService, scope: Scope) {
  const [draft, version] = await Promise.all([
    prisma.institution_taxonomy_drafts.findFirst({
      where: scope,
      ...NEWEST_DRAFT,
    }),
    prisma.institution_taxonomy_versions.findFirst({
      where: scope,
      ...NEWEST_VERSION,
    }),
  ]);
  const current_version_no = version?.version_no ?? 0;
  const shown = open(draft, current_version_no);
  return {
    draft: shown ? taxonomyDraftView(shown) : null,
    current_version_no,
  };
}
