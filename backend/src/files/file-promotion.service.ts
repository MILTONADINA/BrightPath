import { Inject, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  FILE_OBJECT_STORE,
  FileObjectStorePort,
  PROMOTED_BUCKET,
  STAGING_BUCKET,
} from './file-object-store.port';
import { sha256Hex } from './file-byte-verification.helper';
import { assertFileLifecycleAuthority } from './file-lifecycle-authority.helper';
import type { FileLifecycleScope } from './file-lifecycle.types';
import {
  compareAndSetFileState,
  findScopedFile,
  LifecycleFileRow,
  quarantineWithConflict,
} from './file-lifecycle-record.helper';
import {
  FileLifecycleView,
  hasPromotedIntegrity,
  toFileLifecycleView,
} from './file-lifecycle-view.helper';

/**
 * Server-chosen immutable address in the promoted bucket. The staging upload
 * capability is bound to the staging bucket only and has no write grant here;
 * the address is content-addressed by the verified digest, so a retry after a
 * lost response lands on the same object (no second copy).
 */
export function promotedAddress(
  row: Pick<LifecycleFileRow, 'tenant_id' | 'id' | 'verified_digest'>,
): string {
  return `${row.tenant_id}/${row.id}/${row.verified_digest}`;
}

/**
 * FR-005: promote the verified version and digest to an immutable
 * destination, or leave the object quarantined. An issued staging capability
 * is treated as replayable until expiry, so the staged bytes are re-hashed
 * before promotion and the promoted bytes are re-hashed after it.
 */
@Injectable()
export class FilePromotionService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(FILE_OBJECT_STORE) private readonly store: FileObjectStorePort,
  ) {}

  async promote(
    scope: FileLifecycleScope,
    fileId: string,
  ): Promise<FileLifecycleView> {
    await assertFileLifecycleAuthority(this.prisma, scope, 'file.promote');
    const row = await findScopedFile(this.prisma, scope, fileId);
    if (
      (row.lifecycle_state === 'SCAN_PENDING' ||
        row.lifecycle_state === 'USABLE') &&
      hasPromotedIntegrity(row)
    ) {
      return toFileLifecycleView(row);
    }
    if (row.lifecycle_state !== 'QUARANTINED') {
      throw new DomainException(
        ErrorCode.FILE_STATE_INVALID,
        'The file is not in a state that permits promotion.',
      );
    }
    if (!row.verified_digest) {
      // Legacy or unverified rows never reach promotion.
      throw new DomainException(
        ErrorCode.FILE_LIFECYCLE_REQUIRED,
        'The file was not confirmed through the private lifecycle.',
      );
    }

    const staged = await this.store.readObject(STAGING_BUCKET, row.path);
    if (!staged || sha256Hex(staged.bytes) !== row.verified_digest) {
      return quarantineWithConflict(
        this.prisma,
        scope,
        row,
        'STAGING_CHANGED_BEFORE_PROMOTION',
      );
    }

    const address = promotedAddress(row);
    await this.store.writeOnce(
      PROMOTED_BUCKET,
      address,
      staged.bytes,
      row.mime_type,
    );
    const promoted = await this.store.readObject(PROMOTED_BUCKET, address);
    if (!promoted || sha256Hex(promoted.bytes) !== row.verified_digest) {
      return quarantineWithConflict(
        this.prisma,
        scope,
        row,
        'PROMOTED_DIGEST_MISMATCH',
      );
    }

    const moved = await compareAndSetFileState(
      this.prisma,
      scope,
      row.id,
      'QUARANTINED',
      'SCAN_PENDING',
      {
        promoted_object_ref: address,
        promoted_digest: row.verified_digest,
        promoted_at: new Date(),
      },
    );
    const after = await findScopedFile(this.prisma, scope, row.id);
    if (!moved && !hasPromotedIntegrity(after)) {
      throw new DomainException(
        ErrorCode.FILE_STATE_INVALID,
        'The file changed state during promotion.',
      );
    }
    return toFileLifecycleView(after);
  }
}
