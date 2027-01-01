/** The transaction that turns a draft into the next profile version (FR-010). */
import type { Prisma } from '@prisma/client';
import { transitionConflict } from './cohort-profile-lifecycle.helper';
import { writeControlAudit } from './control-plane-audit.helper';
import type { StoredCell } from './profile-cell-draft.helper';

export const CELL_PUBLICATION_SELECT = {
  id: true,
  draft_id: true,
  profile_key: true,
  profile_version: true,
  supersedes_version: true,
  effective_from: true,
  drafted_by: true,
  approved_by: true,
  request_digest: true,
  created_at: true,
} as const;

export interface CellPublicationRequest {
  draft: {
    id: string;
    profile_key: string;
    base_version: number;
    drafted_by: string;
    cell_count: number;
    draft_cells: StoredCell[];
  };
  approverId: string;
  intentId: string;
  digest: string;
  effectiveFrom: Date;
}

/** The latest published version of one key, 0 when none. */
export async function latestPublishedVersion(
  db: Pick<Prisma.TransactionClient, 'profile_cell_publications'>,
  profileKey: string,
): Promise<number> {
  const top = await db.profile_cell_publications.findFirst({
    where: { profile_key: profileKey },
    select: { profile_version: true },
    orderBy: { profile_version: 'desc' },
  });
  return top?.profile_version ?? 0;
}

/**
 * Above every version the cells, publications and manifests of this key hold,
 * so a publication never fills a version a manifest already names.
 */
async function nextVersion(
  tx: Prisma.TransactionClient,
  profileKey: string,
  published: number,
): Promise<number> {
  const newest = {
    where: { profile_key: profileKey },
    select: { profile_version: true },
    orderBy: { profile_version: 'desc' },
  } as const;
  const cell = await tx.profile_cells.findFirst(newest);
  const manifest = await tx.release_manifests.findFirst(newest);
  return (
    Math.max(
      published,
      cell?.profile_version ?? 0,
      manifest?.profile_version ?? 0,
    ) + 1
  );
}

export async function publishCellDraft(
  tx: Prisma.TransactionClient,
  request: CellPublicationRequest,
) {
  const { draft } = request;
  // A draft missing one of its rows is never published in part.
  if (draft.draft_cells.length !== draft.cell_count) {
    throw Object.assign(transitionConflict('INCOMPLETE_DRAFT'), {
      provenNoEffect: true,
    });
  }
  const published = await latestPublishedVersion(tx, draft.profile_key);
  if (published !== draft.base_version) {
    throw Object.assign(transitionConflict('STALE_BASE'), {
      provenNoEffect: true,
    });
  }
  const version = await nextVersion(tx, draft.profile_key, published);
  const row = await tx.profile_cell_publications.create({
    data: {
      draft_id: draft.id,
      profile_key: draft.profile_key,
      profile_version: version,
      supersedes_version: published || null,
      effective_from: request.effectiveFrom,
      drafted_by: draft.drafted_by,
      approved_by: request.approverId,
      intent_id: request.intentId,
      request_digest: request.digest,
    },
    select: CELL_PUBLICATION_SELECT,
  });
  const cells = draft.draft_cells;
  await tx.profile_cells.createMany({
    data: cells.map((cell) => ({
      profile_key: draft.profile_key,
      profile_version: version,
      ...cell,
    })),
  });
  await writeControlAudit(tx, {
    action: 'profile.cells.published',
    resource_type: 'profile_cell_publication',
    resource_id: row.id,
    outcome_code: 'PUBLISHED',
    actor_id: request.approverId,
    details: { profile_version: version, cell_count: cells.length },
  });
  return row;
}
