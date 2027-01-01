import type { Prisma, subject_catalogue_drafts } from '@prisma/client';
import { writeAuditWithFact } from '../audit/integrity/audit-legacy-with-fact.helper';
import { cohortOf } from './subject-catalogue-cohort.helper';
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
  // A school-wide draft made before STRUCT-SUBJ-007 is no longer publishable.
  const effective = draft.effective_from;
  if (!effective) beforeAppend(refusals.staleBase());
  const series = {
    ...scope,
    subject_code: draft.subject_code,
    ...cohortOf(draft),
  };
  const newest = await tx.subject_catalogue_drafts.findFirst({
    where: series,
    orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
  });
  if (newest?.id !== draft.id) beforeAppend(refusals.staleBase());
  const latest = await tx.subject_catalogue_versions.findFirst({
    where: series,
    orderBy: { version_no: 'desc' },
  });
  if ((latest?.version_no ?? 0) !== draft.base_version) {
    beforeAppend(refusals.staleBase());
  }
  if (latest?.effective_from && effective < latest.effective_from)
    beforeAppend(refusals.dateBeforeCurrent());
  // Whoever drafted any draft since the newest publication is an author.
  const authored = await tx.subject_catalogue_drafts.findFirst({
    where: {
      ...series,
      base_version: draft.base_version,
      drafted_by: userId,
    },
  });
  if (authored) beforeAppend(refusals.selfPublish());
  const row = await tx.subject_catalogue_versions.create({
    data: {
      ...scope,
      subject_code: draft.subject_code,
      is_core: draft.is_core,
      version_no: draft.base_version + 1,
      ...cohortOf(draft),
      effective_from: effective,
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
        ...cohortOf(row),
        effective_from: row.effective_from,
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
  grade_level_id?: string | null;
  program_id?: string | null;
  effective_from?: Date | null;
}) {
  return {
    id: row.id,
    subject_code: row.subject_code,
    is_core: row.is_core,
    version: row.version_no,
    ...cohortOf(row),
    effective_from: row.effective_from ?? null,
  };
}
