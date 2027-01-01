import type { Prisma, subject_catalogue_drafts } from '@prisma/client';
import { writeAuditWithFact } from '../audit/integrity/audit-legacy-with-fact.helper';
import { beforeAppend, refusals } from './subject-catalogue.helper';

/** STRUCT-SUBJ-002: replay, compare-and-set on the base version, then append. */
export async function publishInTransaction(
  tx: Prisma.TransactionClient,
  scope: { tenant_id: string; organization_id: string },
  draft: subject_catalogue_drafts,
  userId: string,
  key: string,
) {
  const replay = await tx.subject_catalogue_versions.findFirst({
    where: { ...scope, intent_id: key },
  });
  if (replay) {
    if (replay.draft_id !== draft.id || replay.published_by !== userId) {
      beforeAppend(refusals.keyReused());
    }
    return versionOf(replay);
  }
  const published = await tx.subject_catalogue_versions.findFirst({
    where: { ...scope, draft_id: draft.id },
  });
  if (published) beforeAppend(refusals.alreadyPublished());
  const newest = await tx.subject_catalogue_drafts.findFirst({
    where: { ...scope, subject_code: draft.subject_code },
    orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
  });
  if (newest?.id !== draft.id) beforeAppend(refusals.staleBase());
  const latest = await tx.subject_catalogue_versions.findFirst({
    where: { ...scope, subject_code: draft.subject_code },
    orderBy: { version_no: 'desc' },
  });
  if ((latest?.version_no ?? 0) !== draft.base_version) {
    beforeAppend(refusals.staleBase());
  }
  const row = await tx.subject_catalogue_versions.create({
    data: {
      ...scope,
      subject_code: draft.subject_code,
      is_core: draft.is_core,
      version_no: draft.base_version + 1,
      draft_id: draft.id,
      drafted_by: draft.drafted_by,
      published_by: userId,
      intent_id: key,
    },
  });
  await writeAuditWithFact(tx, {
    data: {
      tenant_id: scope.tenant_id,
      user_id: userId,
      action: 'subject_catalogue.published',
      resource_type: 'subject_catalogue_version',
      resource_id: row.id,
      school_id: scope.organization_id,
      changes: {
        subject_code: row.subject_code,
        is_core: row.is_core,
        version: row.version_no,
      },
      status: 'success',
    },
  });
  return versionOf(row);
}

function versionOf(row: {
  id: string;
  subject_code: string;
  is_core: boolean;
  version_no: number;
}) {
  return {
    id: row.id,
    subject_code: row.subject_code,
    is_core: row.is_core,
    version: row.version_no,
  };
}
