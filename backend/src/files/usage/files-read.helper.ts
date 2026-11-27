import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import { PrismaService } from '../../prisma/prisma.service';
import { FilesUseGrantSource } from '../../common/capabilities/durable-process-files-use.capabilities';
import { FileRecordResolver } from './files-use-policy';
import {
  authorizeRecordCapability,
  fileNotFound,
  FilesUseCaller,
  ScopedFileObject,
} from './files-use-scope.helper';
import { DurableProcessReadEnvelopeDto } from './dto/files-use-read.dto';

/** Size of one proxied chunk: the declared revocation boundary (FR-010). */
export const PROXY_CHUNK_BYTES = 256 * 1024;

/** Lifetime of an issued direct capability; revocation waits at most this. */
export const CAPABILITY_TTL_SECONDS = 60;

/** Bound on attachment rows considered for read authority (one-link rule => 1). */
const MAX_LINKS_CONSIDERED = 10;

export const CAPABILITY_RESIDUAL_STATEMENT =
  'Revocation takes effect for new reads immediately, but this capability stays ' +
  'usable until expires_at, and bytes already fetched with it cannot be recalled.';

export const PROXY_RESIDUAL_STATEMENT =
  'Revocation takes effect at the next chunk request. Chunks already delivered, ' +
  'buffered or in flight before that boundary cannot be recalled.';

export function objectByteLength(
  object: Pick<ScopedFileObject, 'bytes'>,
): number {
  return Number(object.bytes);
}

export function chunkCount(totalBytes: number): number {
  return Math.ceil(totalBytes / PROXY_CHUNK_BYTES);
}

/** Inclusive byte range of one chunk, or a typed refusal when out of bounds. */
export function chunkRange(
  totalBytes: number,
  chunk: number,
): { start: number; endInclusive: number } {
  if (
    !Number.isInteger(chunk) ||
    chunk < 0 ||
    chunk >= chunkCount(totalBytes)
  ) {
    throw new DomainException(
      ErrorCode.FILE_READ_RANGE_INVALID,
      'The requested chunk is outside the object',
    );
  }
  const start = chunk * PROXY_CHUNK_BYTES;
  return {
    start,
    endInclusive: Math.min(start + PROXY_CHUNK_BYTES, totalBytes) - 1,
  };
}

/**
 * Read authority comes from a CURRENT, non-revoked link to a business record
 * on which the caller holds `file.read` now. An unattached object is not
 * readable (no preview before it is usable and linked). Every failure is the
 * same existence-hiding 404.
 */
export async function authorizeRead(args: {
  prisma: PrismaService;
  grants: FilesUseGrantSource;
  resolvers: readonly FileRecordResolver[];
  caller: FilesUseCaller;
  object: ScopedFileObject;
}): Promise<void> {
  const { prisma, object } = args;
  const links = await prisma.file_attachments.findMany({
    where: {
      object_id: object.id,
      tenant_id: object.tenant_id,
      organization_id: object.organization_id,
      revoked_at: null,
    },
    select: { record_type: true, record_id: true, purpose: true },
    orderBy: { created_at: 'asc' },
    take: MAX_LINKS_CONSIDERED,
  });
  for (const link of links) {
    try {
      await authorizeRecordCapability({
        tx: prisma,
        grants: args.grants,
        resolvers: args.resolvers,
        capability: 'file.read',
        caller: args.caller,
        organizationId: object.organization_id,
        recordType: link.record_type,
        recordId: link.record_id,
        purpose: link.purpose,
      });
      return;
    } catch (e) {
      if (!(e instanceof DomainException)) throw e;
    }
  }
  throw fileNotFound();
}

export function capabilityEnvelope(
  object: ScopedFileObject,
  url: string,
  expiresAt: Date,
): DurableProcessReadEnvelopeDto {
  return {
    mode: 'CAPABILITY',
    object_id: object.id,
    object_version: object.checksum,
    variant: 'original',
    bytes: objectByteLength(object),
    content_type: object.content_type,
    capability: { url, expires_at: expiresAt.toISOString() },
    chunk_count: null,
    next_check: {
      kind: 'CAPABILITY_EXPIRY',
      at: expiresAt.toISOString(),
      chunk_bytes: null,
    },
    residual_exposure: {
      non_recallable: true,
      statement: CAPABILITY_RESIDUAL_STATEMENT,
    },
  };
}

export function proxyEnvelope(
  object: ScopedFileObject,
): DurableProcessReadEnvelopeDto {
  const bytes = objectByteLength(object);
  return {
    mode: 'PROXY',
    object_id: object.id,
    object_version: object.checksum,
    variant: 'original',
    bytes,
    content_type: object.content_type,
    capability: null,
    chunk_count: chunkCount(bytes),
    next_check: { kind: 'CHUNK', at: null, chunk_bytes: PROXY_CHUNK_BYTES },
    residual_exposure: {
      non_recallable: true,
      statement: PROXY_RESIDUAL_STATEMENT,
    },
  };
}
