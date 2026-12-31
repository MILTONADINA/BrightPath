import { createHash } from 'node:crypto';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type { CreateProposalVersionDto } from './dto/university-research-proposal-version.dto';
import type { ProposalVersion } from './research-proposal-version.helper';

/** A proposal version as a reader may see it. */
export interface ProposalVersionView {
  id: string;
  project_id: string;
  version: number;
  content_digest: string;
  transition: string;
  provenance: string;
  recorded_at: Date;
}

export interface ProposalVersionRow {
  id: string;
  project_id: string;
  version: number;
  content_digest: string;
  transition: string;
  provenance: string;
  actor_id: string;
  recorded_at: Date;
  intent_digest: string;
}

export function proposalVersionView(
  row: ProposalVersionRow,
): ProposalVersionView {
  return {
    id: row.id,
    project_id: row.project_id,
    version: row.version,
    content_digest: row.content_digest,
    transition: row.transition,
    provenance: row.provenance,
    recorded_at: row.recorded_at,
  };
}

/** One keyset page over `version`; `rows` holds up to `limit + 1` rows. */
export function proposalVersionPage(rows: ProposalVersionRow[], limit: number) {
  const items = rows.slice(0, limit).map(proposalVersionView);
  return {
    items,
    limit,
    next_cursor: rows.length > limit ? items[items.length - 1].version : null,
    pagination: 'LIVE_KEYSET' as const,
  };
}

/** Maps a stored row to the pure helper's shape (the helper needs the full record). */
export function toPureVersion(row: ProposalVersionRow): ProposalVersion {
  return {
    version: row.version,
    contentDigest: row.content_digest,
    transition: row.transition as ProposalVersion['transition'],
    provenance: row.provenance as ProposalVersion['provenance'],
    actorId: row.actor_id,
    recordedAt: row.recorded_at.getTime(),
  };
}

/** Digest of the request as the intent first carried it; a replay must match it. */
export function proposalDigest(
  projectId: string,
  dto: CreateProposalVersionDto,
): string {
  return createHash('sha256')
    .update(
      JSON.stringify([
        projectId,
        dto.base_version,
        dto.content_digest,
        dto.transition,
        dto.provenance ?? 'AUTHORED',
      ]),
    )
    .digest('hex');
}

/** Maps the pure refusal to its registered domain error. */
export function proposalDenial(
  reason: string,
  currentVersion: number,
): DomainException {
  if (reason === 'VERSION_CONFLICT') {
    return new DomainException(
      ErrorCode.RESEARCH_VERSION_CONFLICT,
      'The base version is not the current proposal version',
      { currentVersion },
    );
  }
  return new DomainException(
    ErrorCode.RESEARCH_PROPOSAL_INVALID,
    'The proposal version is not well formed',
    { reason },
  );
}

export function notFoundVersion(): DomainException {
  return new DomainException(
    ErrorCode.RESOURCE_NOT_FOUND,
    'Proposal version not found',
  );
}
