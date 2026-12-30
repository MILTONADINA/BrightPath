import { Inject, Injectable, Logger, Optional } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseService } from '../supabase/supabase.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  FileLifecycleState,
  attachRefusal,
  nextState,
  promotionRefusal,
} from './file-lifecycle-policy.helper';
import {
  FILE_SCANNER,
  FileScanner,
  promoteObject,
  promotedPath,
} from './file-quarantine.helper';
import { STORAGE_BUCKET } from './files-storage.service';

const LIFECYCLE_SELECT = {
  id: true,
  path: true,
  lifecycle_state: true,
  confirmed_hash: true,
  confirmed_version: true,
} as const;

/**
 * Quarantine-first file lifecycle transitions (FR-008, FR-009, US-73.3).
 *
 * Confirmation (FilesStorageService.confirmUpload) only quarantines. Scan
 * (promote/reject) and attach are separate, separately authorized
 * operations; each is a conditional update on the expected prior state so a
 * concurrent transition has exactly one winner. Reachable only when
 * `files.quarantine_lifecycle` is admitted (off in every profile today).
 */
@Injectable()
export class FileLifecycleService {
  private readonly logger = new Logger(FileLifecycleService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly supabase: SupabaseService,
    @Optional()
    @Inject(FILE_SCANNER)
    private readonly scanner: FileScanner | null = null,
  ) {}

  private async load(tenantId: string, fileId: string) {
    const row = await this.prisma.file_records.findFirst({
      where: { id: fileId, tenant_id: tenantId, deleted_at: null },
      select: LIFECYCLE_SELECT,
    });
    if (!row) {
      throw new DomainException(ErrorCode.FILE_NOT_FOUND, 'File not found');
    }
    return row;
  }

  private notUsable(reason: string): never {
    throw new DomainException(
      ErrorCode.FILE_NOT_USABLE,
      'This file is not usable',
      { reason },
    );
  }

  /** Conditional transition: only from the state we read (single winner). */
  private async transition(
    tenantId: string,
    fileId: string,
    from: FileLifecycleState,
    to: FileLifecycleState,
    actorId: string,
    extra: Record<string, unknown> = {},
  ): Promise<void> {
    const res = await this.prisma.file_records.updateMany({
      where: {
        id: fileId,
        tenant_id: tenantId,
        lifecycle_state: from,
        deleted_at: null,
      },
      data: {
        lifecycle_state: to,
        lifecycle_changed_at: new Date(),
        lifecycle_changed_by: actorId,
        ...extra,
      },
    });
    if (res.count !== 1) this.notUsable('changed_elsewhere');
    this.logger.log(
      `file_transition state=${to} ${to === 'USABLE' ? 'file.promoted' : to === 'REJECTED' ? 'file.rejected' : ''}`.trim(),
    );
  }

  /**
   * Scan step (FR-008/FR-009): promote the confirmed bytes to an immutable
   * address, scan THAT copy, and become USABLE only when its backend hash and
   * version equal the confirmed ones. A staging overwrite becomes REJECTED.
   */
  async promote(tenantId: string, fileId: string, actorId: string) {
    const row = await this.load(tenantId, fileId);
    const state = (row.lifecycle_state ?? '') as FileLifecycleState;
    if (nextState(state, 'promote') !== 'USABLE') {
      this.notUsable('transition_not_allowed');
    }
    if (!this.scanner) this.notUsable('scanner_unavailable');
    if (!row.confirmed_hash) this.notUsable('hash_missing');
    const to = promotedPath(tenantId, fileId, row.confirmed_hash);
    const promoted = await promoteObject(
      this.supabase.getClient(),
      STORAGE_BUCKET,
      row.path,
      to,
    );
    const verdict = await this.scanner.scan(promoted.bytes);
    const refusal = promotionRefusal(
      {
        state,
        confirmed_hash: row.confirmed_hash,
        confirmed_version: row.confirmed_version,
      },
      promoted,
      verdict === 'clean',
    );
    if (refusal) {
      await this.transition(
        tenantId,
        fileId,
        'QUARANTINED',
        'REJECTED',
        actorId,
      );
      return {
        id: fileId,
        lifecycle_state: 'REJECTED' as const,
        reason: refusal,
      };
    }
    await this.transition(tenantId, fileId, 'QUARANTINED', 'USABLE', actorId, {
      promoted_path: to,
      promoted_version: promoted.version,
      custody_state: 'USABLE',
      verified_digest: row.confirmed_hash,
      promoted_digest: promoted.sha256,
      promoted_object_ref: to,
    });
    return { id: fileId, lifecycle_state: 'USABLE' as const, reason: null };
  }

  /** Separately authorized rejection of a quarantined object. */
  async reject(tenantId: string, fileId: string, actorId: string) {
    const row = await this.load(tenantId, fileId);
    if (
      nextState((row.lifecycle_state ?? '') as FileLifecycleState, 'reject') !==
      'REJECTED'
    ) {
      this.notUsable('transition_not_allowed');
    }
    await this.transition(tenantId, fileId, 'QUARANTINED', 'REJECTED', actorId);
    return { id: fileId, lifecycle_state: 'REJECTED' as const, reason: null };
  }

  /** Separately authorized attachment of a USABLE object (FR-008). */
  async attach(
    tenantId: string,
    fileId: string,
    entityType: string,
    entityId: string,
  ) {
    const row = await this.load(tenantId, fileId);
    const refusal = attachRefusal({
      state: (row.lifecycle_state ?? '') as FileLifecycleState,
      confirmed_hash: row.confirmed_hash,
      confirmed_version: row.confirmed_version,
    });
    if (refusal) this.notUsable(refusal);
    const res = await this.prisma.file_records.updateMany({
      where: {
        id: fileId,
        tenant_id: tenantId,
        lifecycle_state: 'USABLE',
        deleted_at: null,
      },
      data: { entity_type: entityType, entity_id: entityId },
    });
    if (res.count !== 1) this.notUsable('changed_elsewhere');
    return { id: fileId, entity_type: entityType, entity_id: entityId };
  }
}
