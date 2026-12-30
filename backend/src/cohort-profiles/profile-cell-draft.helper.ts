/** The stored form of a cell draft: typed rows, one per proposed cell. */
import type { Prisma } from '@prisma/client';
import { writeControlAudit } from './control-plane-audit.helper';
import type { CohortProfilesCellDraftDto } from './dto/cohort-profiles-cells.dto';
import { latestPublishedVersion } from './profile-cell-publish.helper';

export const DRAFT_SELECT = {
  id: true,
  profile_key: true,
  base_version: true,
  cell_count: true,
  draft_cells: {
    select: {
      dimension: true,
      subject: true,
      label: true,
      status: true,
      evidence_ref: true,
      owner: true,
    },
    orderBy: { position: 'asc' },
    // The column check bounds a draft at this many rows.
    take: 500,
  },
  reason: true,
  drafted_by: true,
  request_digest: true,
  created_at: true,
} as const;

export interface StoredCell {
  dimension: string;
  subject: string;
  label: string;
  status: string;
  evidence_ref: string | null;
  owner: string | null;
}

/** The answered shape: `cells`, without the count and the absent optional values. */
export function draftView<
  T extends { draft_cells?: StoredCell[]; cell_count?: number },
>({ draft_cells, cell_count: _stored, ...row }: T) {
  if (!draft_cells) return row;
  return {
    ...row,
    cells: draft_cells.map(({ evidence_ref, owner, ...cell }) => ({
      ...cell,
      ...(evidence_ref === null ? {} : { evidence_ref }),
      ...(owner === null ? {} : { owner }),
    })),
  };
}

/** The draft, its cell rows and its audit fact, in the caller's transaction. */
export async function createCellDraft(
  tx: Prisma.TransactionClient,
  input: { dto: CohortProfilesCellDraftDto; actorId: string; digest: string },
) {
  const { dto, actorId, digest } = input;
  const row = await tx.profile_cell_drafts.create({
    data: {
      profile_key: dto.profile_key,
      base_version: await latestPublishedVersion(tx, dto.profile_key),
      cell_count: dto.cells.length,
      draft_cells: {
        create: dto.cells.map((cell, index) => ({
          ...cell,
          position: index + 1,
        })),
      },
      reason: dto.reason,
      intent_id: dto.intent_id,
      request_digest: digest,
      drafted_by: actorId,
    },
    select: DRAFT_SELECT,
  });
  await writeControlAudit(tx, {
    action: 'profile.cells.drafted',
    resource_type: 'profile_cell_draft',
    resource_id: row.id,
    outcome_code: 'DRAFTED',
    actor_id: actorId,
    details: { cell_count: dto.cells.length },
  });
  return draftView(row);
}
