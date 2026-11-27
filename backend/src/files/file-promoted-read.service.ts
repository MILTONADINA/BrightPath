import { Inject, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  FILE_OBJECT_STORE,
  FileObjectStorePort,
  PROMOTED_BUCKET,
} from './file-object-store.port';
import { assertFileLifecycleAuthority } from './file-lifecycle-authority.helper';
import type { FileLifecycleScope } from './file-lifecycle.types';
import {
  findScopedFile,
  LifecycleFileRow,
} from './file-lifecycle-record.helper';
import {
  FileLifecycleView,
  hasPromotedIntegrity,
  toFileLifecycleView,
} from './file-lifecycle-view.helper';
import { readVerifiedPromotedBytes } from './file-promoted-bytes.helper';

export interface PromotedContent {
  bytes: Buffer;
  mimeType: string;
  fileName: string;
}

/**
 * Bucket and path a legacy metadata read may sign: only the promoted
 * immutable version of a USABLE object, never the staging path. Anything
 * else gets no read capability at all (FR-007, FR-003).
 */
export function resolvePromotedReadTarget(
  row: Pick<
    LifecycleFileRow,
    | 'lifecycle_state'
    | 'promoted_object_ref'
    | 'promoted_digest'
    | 'verified_digest'
  >,
): { bucket: string; path: string } | undefined {
  if (row.lifecycle_state !== 'USABLE') return undefined;
  if (
    !hasPromotedIntegrity(row as LifecycleFileRow) ||
    !row.promoted_object_ref
  ) {
    return undefined;
  }
  return { bucket: PROMOTED_BUCKET, path: row.promoted_object_ref };
}

/**
 * FR-007: the application reads the promoted immutable version, re-hashed
 * against the verified digest on every read, so a replayed or overwritten
 * staging capability can never change what is read. Bytes are proxied (no
 * authorization-bearing URL is handed out) after current authority is
 * revalidated.
 */
@Injectable()
export class FilePromotedReadService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(FILE_OBJECT_STORE) private readonly store: FileObjectStorePort,
  ) {}

  async readContent(
    scope: FileLifecycleScope,
    fileId: string,
  ): Promise<PromotedContent> {
    await assertFileLifecycleAuthority(this.prisma, scope, 'file.read');
    const row = await findScopedFile(this.prisma, scope, fileId);
    if (!resolvePromotedReadTarget(row)) {
      throw new DomainException(
        ErrorCode.FILE_QUARANTINED,
        'The file is not available to read.',
      );
    }
    const bytes = await readVerifiedPromotedBytes(
      this.prisma,
      this.store,
      scope,
      row,
    );
    return { bytes, mimeType: row.mime_type, fileName: row.file_name };
  }

  /** State and age by reference id: no bytes, path, URL or digest. */
  async describe(
    scope: FileLifecycleScope,
    fileId: string,
  ): Promise<FileLifecycleView> {
    await assertFileLifecycleAuthority(this.prisma, scope, 'file.read');
    return toFileLifecycleView(
      await findScopedFile(this.prisma, scope, fileId),
    );
  }
}
