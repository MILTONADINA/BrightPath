import { Inject, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  FILE_OBJECT_STORE,
  FileObjectStorePort,
} from './file-object-store.port';
import { FILE_SCANNER, FileScannerPort } from './file-scanner.port';
import { assertFileLifecycleAuthority } from './file-lifecycle-authority.helper';
import type { FileLifecycleScope } from './file-lifecycle.types';
import {
  compareAndSetFileState,
  findScopedFile,
  scopedFileWhere,
} from './file-lifecycle-record.helper';
import {
  FileLifecycleView,
  toFileLifecycleView,
} from './file-lifecycle-view.helper';
import { readVerifiedPromotedBytes } from './file-promoted-bytes.helper';

export interface FileAttachTarget {
  entityType: string;
  entityId: string;
}

/**
 * FR-006 / FR-003: scan and attachment are separately authorized steps that
 * read only the promoted exact version and digest. A scan worker identity
 * cannot attach and an attach cannot scan (distinct capabilities).
 */
@Injectable()
export class FileScanAttachService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(FILE_OBJECT_STORE) private readonly store: FileObjectStorePort,
    @Inject(FILE_SCANNER) private readonly scanner: FileScannerPort,
  ) {}

  async scan(
    scope: FileLifecycleScope,
    fileId: string,
  ): Promise<FileLifecycleView> {
    await assertFileLifecycleAuthority(this.prisma, scope, 'file.scan');
    const row = await findScopedFile(this.prisma, scope, fileId);
    if (
      row.lifecycle_state === 'USABLE' ||
      row.lifecycle_state === 'REJECTED'
    ) {
      return toFileLifecycleView(row);
    }
    if (row.lifecycle_state !== 'SCAN_PENDING') {
      throw new DomainException(
        ErrorCode.FILE_QUARANTINED,
        'The file is not ready for scanning.',
      );
    }
    const bytes = await readVerifiedPromotedBytes(
      this.prisma,
      this.store,
      scope,
      row,
    );
    const verdict = await this.scanner.scan(bytes, row.mime_type);
    if (verdict === 'UNAVAILABLE') {
      // A scanner outage never defaults to usable.
      throw new DomainException(
        ErrorCode.FILE_QUARANTINED,
        'The file is still being checked.',
      );
    }
    await compareAndSetFileState(
      this.prisma,
      scope,
      row.id,
      'SCAN_PENDING',
      verdict === 'CLEAN' ? 'USABLE' : 'REJECTED',
      {
        scan_policy_version: this.scanner.policyVersion,
        scan_result: verdict,
        scanned_at: new Date(),
      },
    );
    return toFileLifecycleView(
      await findScopedFile(this.prisma, scope, row.id),
    );
  }

  async attach(
    scope: FileLifecycleScope,
    fileId: string,
    target: FileAttachTarget,
  ): Promise<FileLifecycleView> {
    await assertFileLifecycleAuthority(this.prisma, scope, 'file.attach');
    const row = await findScopedFile(this.prisma, scope, fileId);
    if (row.attached_entity_id !== null) {
      if (
        row.attached_entity_id === target.entityId &&
        row.attached_entity_type === target.entityType
      ) {
        return toFileLifecycleView(row);
      }
      throw new DomainException(
        ErrorCode.FILE_STATE_INVALID,
        'The file is already attached.',
      );
    }
    if (row.lifecycle_state !== 'USABLE') {
      throw new DomainException(
        ErrorCode.FILE_QUARANTINED,
        'Only a usable file can be attached.',
      );
    }
    // Re-prove the exact promoted bytes at the attachment boundary.
    await readVerifiedPromotedBytes(this.prisma, this.store, scope, row);
    const result = await this.prisma.file_records.updateMany({
      where: {
        ...scopedFileWhere(scope, row.id),
        lifecycle_state: 'USABLE',
        attached_entity_id: null,
        promoted_digest: row.verified_digest,
      },
      data: {
        attached_entity_type: target.entityType,
        attached_entity_id: target.entityId,
        attached_by: scope.actorId,
        attached_at: new Date(),
      },
    });
    if (result.count !== 1) {
      throw new DomainException(
        ErrorCode.FILE_STATE_INVALID,
        'The file changed during attachment.',
      );
    }
    return toFileLifecycleView(
      await findScopedFile(this.prisma, scope, row.id),
    );
  }
}
