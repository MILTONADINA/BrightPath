import { Inject, Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import {
  FILES_USE_GRANT_SOURCE,
  FILES_USE_OPERATION_PROFILE,
  FilesUseGrantSource,
  FilesUseOperationProfile,
} from '../../common/capabilities/durable-process-files-use.capabilities';
import { assertFilesUseOperationEnabled } from './files-use-profile.guard';
import {
  FILES_READ_MODE_POLICY,
  FILES_RECORD_RESOLVERS,
  FileReadModePolicy,
  FileRecordResolver,
} from './files-use-policy';
import { ATTACHABLE_STATE } from './files-use-states';
import {
  FilesUseCaller,
  loadScopedFileObject,
  ScopedFileObject,
} from './files-use-scope.helper';
import {
  authorizeRead,
  CAPABILITY_TTL_SECONDS,
  capabilityEnvelope,
  chunkRange,
  objectByteLength,
  proxyEnvelope,
} from './files-read.helper';
import {
  FILES_READ_STORAGE,
  FileReadStorage,
} from './files-read-storage.adapter';
import {
  DurableProcessReadEnvelopeDto,
  DurableProcessReadFileQueryDto,
} from './dto/files-use-read.dto';

/** One proxied chunk, already authorized and verified against its version. */
export interface ProxiedChunk {
  bytes: Buffer;
  chunk: number;
  start: number;
  endInclusive: number;
  totalBytes: number;
  objectVersion: string;
}

/**
 * FR-010 / BP-FILE-READ-001: issue or proxy one bounded authorized
 * private-object read under the CURRENT relationship, purpose and scope.
 *
 * Every envelope request and every chunk request re-runs the full check
 * (scope, USABLE state, live non-revoked link, `file.read` held now), so a
 * revocation denies at the next declared boundary: the next chunk in PROXY
 * mode, the capability's expiry in CAPABILITY mode. Residual exposure is
 * stated in every envelope, never hidden.
 */
@Injectable()
export class FilesReadService {
  private readonly logger = new Logger(FilesReadService.name);

  constructor(
    private readonly prisma: PrismaService,
    @Inject(FILES_USE_OPERATION_PROFILE)
    private readonly profile: FilesUseOperationProfile,
    @Inject(FILES_USE_GRANT_SOURCE)
    private readonly grants: FilesUseGrantSource,
    @Inject(FILES_RECORD_RESOLVERS)
    private readonly resolvers: readonly FileRecordResolver[],
    @Inject(FILES_READ_MODE_POLICY)
    private readonly modePolicy: FileReadModePolicy,
    @Inject(FILES_READ_STORAGE)
    private readonly storage: FileReadStorage,
  ) {}

  async envelope(
    objectId: string,
    query: DurableProcessReadFileQueryDto,
    caller: FilesUseCaller,
  ): Promise<DurableProcessReadEnvelopeDto> {
    const object = await this.authorizedObject(objectId, query, caller);
    if (this.modePolicy(object.purpose) === 'PROXY')
      return proxyEnvelope(object);

    // Each issue is fresh and short-lived; a lost response is recovered by
    // asking again, and the lost capability simply expires.
    const url = await this.storage.sign(
      object.server_path,
      CAPABILITY_TTL_SECONDS,
    );
    if (!url) throw this.providerUnavailable();
    const expiresAt = new Date(Date.now() + CAPABILITY_TTL_SECONDS * 1000);
    return capabilityEnvelope(object, url, expiresAt);
  }

  async chunk(
    objectId: string,
    query: DurableProcessReadFileQueryDto,
    caller: FilesUseCaller,
  ): Promise<ProxiedChunk> {
    const object = await this.authorizedObject(objectId, query, caller);
    if (this.modePolicy(object.purpose) !== 'PROXY') {
      throw new DomainException(
        ErrorCode.FILE_READ_MODE_MISMATCH,
        'This file is read through an issued capability, not proxied chunks',
      );
    }
    // Substitution check: the caller names the version its envelope described.
    if (!query.version || query.version !== object.checksum) {
      throw this.versionMismatch();
    }
    const totalBytes = objectByteLength(object);
    const { start, endInclusive } = chunkRange(totalBytes, query.chunk ?? -1);

    let bytes: Buffer;
    try {
      bytes = await this.storage.readRange(
        object.server_path,
        start,
        endInclusive,
      );
    } catch (e) {
      this.logger.warn(
        `Proxied chunk read failed for object ${object.id}: ${String(e)}`,
      );
      throw this.providerUnavailable();
    }

    // Re-check after the provider round trip and before any byte leaves:
    // a revocation, purge or substitution that landed meanwhile wins.
    const current = await this.prisma.file_objects.findFirst({
      where: {
        id: object.id,
        tenant_id: object.tenant_id,
        organization_id: object.organization_id,
        state: ATTACHABLE_STATE,
        checksum: object.checksum,
      },
      select: { id: true },
    });
    if (!current) throw this.versionMismatch();

    return {
      bytes,
      chunk: query.chunk as number,
      start,
      endInclusive,
      totalBytes,
      objectVersion: object.checksum,
    };
  }

  /** Scope + state + current relationship, re-evaluated on every request. */
  private async authorizedObject(
    objectId: string,
    query: DurableProcessReadFileQueryDto,
    caller: FilesUseCaller,
  ): Promise<ScopedFileObject> {
    assertFilesUseOperationEnabled(this.profile, 'read');
    if (query.variant !== 'original') {
      throw new DomainException(
        ErrorCode.FILE_READ_RANGE_INVALID,
        'Only the original variant can be read',
      );
    }
    const object = await loadScopedFileObject(this.prisma, caller, objectId, {
      state: ATTACHABLE_STATE,
    });
    await authorizeRead({
      prisma: this.prisma,
      grants: this.grants,
      resolvers: this.resolvers,
      caller,
      object,
    });
    return object;
  }

  private versionMismatch(): DomainException {
    return new DomainException(
      ErrorCode.FILE_READ_VERSION_MISMATCH,
      'The file changed since the read began; request a new read envelope',
    );
  }

  private providerUnavailable(): DomainException {
    return new DomainException(
      ErrorCode.FILE_READ_PROVIDER_UNAVAILABLE,
      'The file cannot be read right now; no bytes were sent',
    );
  }
}
