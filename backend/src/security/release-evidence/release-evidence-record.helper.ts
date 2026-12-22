import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import type { PrismaService } from '../../prisma/prisma.service';
import {
  SHA256_HEX,
  TREE_HASH,
  type RecordReleaseEvidenceDto,
  type ReleaseEvidenceRecordDto,
} from './record-release-evidence.dto';
import type { ReleaseEvidenceProducer } from './release-evidence-producer.port';

export const RECORD_SELECT = {
  id: true,
  release_manifest_digest: true,
  artifact_digest: true,
  catalogue_digest: true,
  surface: true,
  tree_hash: true,
  kind: true,
  result: true,
  population_count: true,
  recorded_by: true,
  recorded_by_kind: true,
  captured_at: true,
  supersedes_id: true,
  request_digest: true,
} as const;

export type StoredRecord = Omit<ReleaseEvidenceRecordDto, 'captured_at'> & {
  captured_at: Date;
  request_digest: string | null;
};

/** Field by field: a column added to the row never rides along. */
export function recordView(row: StoredRecord): ReleaseEvidenceRecordDto {
  return {
    id: row.id,
    release_manifest_digest: row.release_manifest_digest,
    artifact_digest: row.artifact_digest,
    catalogue_digest: row.catalogue_digest,
    surface: row.surface,
    tree_hash: row.tree_hash,
    kind: row.kind,
    result: row.result,
    population_count: row.population_count,
    recorded_by: row.recorded_by,
    recorded_by_kind: row.recorded_by_kind,
    captured_at: row.captured_at.toISOString(),
    supersedes_id: row.supersedes_id,
  };
}

/** For callers that do not pass through the HTTP validation pipe. */
export function assertWellFormed(dto: RecordReleaseEvidenceDto): void {
  if (
    !SHA256_HEX.test(dto.release_manifest_digest) ||
    !SHA256_HEX.test(dto.artifact_digest) ||
    !TREE_HASH.test(dto.tree_hash)
  )
    throw new DomainException(
      ErrorCode.VALIDATION_FIELD_INVALID,
      'A digest is not well formed',
    );
}

/** A replay is the same content by the same producer; anything else is refused. */
export function replayOrRefuse(
  stored: StoredRecord,
  requestDigest: string,
  producer: ReleaseEvidenceProducer,
): ReleaseEvidenceRecordDto {
  if (
    stored.request_digest !== requestDigest ||
    stored.recorded_by !== producer.producerId
  )
    throw new DomainException(
      ErrorCode.IDEMPOTENCY_KEY_REUSED,
      'This intent was already used for a different request',
    );
  return recordView(stored);
}

/**
 * The release must exist and the evidence must speak for its artifact. A
 * release is a manifest release control admitted (feature 39): its artifact
 * and catalogue digests are the identity the posture reader asks for. The
 * catalogue digest comes from that row, never from the caller.
 */
export async function releaseBinding(
  prisma: Pick<PrismaService, 'release_profile_manifests'>,
  dto: RecordReleaseEvidenceDto,
): Promise<{ catalogue_digest: string }> {
  const release = await prisma.release_profile_manifests.findFirst({
    where: { manifest_digest: dto.release_manifest_digest },
    orderBy: { generation: 'desc' },
    select: { artifact_manifest_id: true, catalogue_digest: true },
  });
  if (!release || !SHA256_HEX.test(release.catalogue_digest))
    throw new DomainException(
      ErrorCode.RELEASE_MANIFEST_NOT_FOUND,
      'No admitted release has this digest',
    );
  if (release.artifact_manifest_id !== dto.artifact_digest)
    throw new DomainException(
      ErrorCode.RELEASE_PROVENANCE_BROKEN,
      'The artifact is not the artifact of this release',
    );
  return { catalogue_digest: release.catalogue_digest };
}

export function lineageConflict(): DomainException {
  return new DomainException(
    ErrorCode.RELEASE_STATE_CONFLICT,
    'Only the newest record of the same release, surface, artifact and kind can be superseded',
  );
}

/** A correction stays in its lineage and replaces only the newest record of it. */
export async function assertSupersedable(
  prisma: Pick<PrismaService, 'release_evidence'>,
  dto: RecordReleaseEvidenceDto & { supersedes_id: string },
  catalogueDigest: string,
): Promise<void> {
  const target = await prisma.release_evidence.findUnique({
    where: { id: dto.supersedes_id },
    select: { release_manifest_digest: true },
  });
  if (!target)
    throw new DomainException(
      ErrorCode.SECURITY_RECORD_NOT_FOUND,
      'The record to supersede does not exist',
    );
  const newest = await prisma.release_evidence.findFirst({
    where: {
      surface: dto.surface,
      artifact_digest: dto.artifact_digest,
      catalogue_digest: catalogueDigest,
      kind: dto.kind,
    },
    orderBy: [{ captured_at: 'desc' }, { id: 'desc' }],
    select: { id: true },
  });
  if (
    newest?.id !== dto.supersedes_id ||
    (target.release_manifest_digest !== null &&
      target.release_manifest_digest !== dto.release_manifest_digest)
  )
    throw lineageConflict();
}
