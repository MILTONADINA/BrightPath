import { Injectable, Logger } from '@nestjs/common';
import { SupabaseService } from '../supabase/supabase.service';
import { PrismaService } from '../prisma/prisma.service';
import { FileResponseDto } from './dto';
import { PROMOTED_BUCKET } from './file-object-store.port';
import {
  assertSafeTenantPath,
  assertStoredObjectAllowed,
  buildSignedUrlOptions,
  resolveStoredObjectMeta,
} from './path-safety.helper';
import { softDeleteFileRecord } from './files-storage-gc.helper';
import { removeUnlessHeld } from './usage/files-legacy-hold.helper';
import type { ResolvedConfirmUploadDto } from './file-confirmation.helper';
import {
  preflightFileConfirmation,
  registerConfirmedFile,
} from './file-confirmation.helper';
import { inspectForQuarantine } from './file-quarantine.helper';
import { verifyLegacyReservedContent } from './upload-content-policy.helper';
import {
  FileRecord,
  SIGNED_DOWNLOAD_TTL_SECONDS,
  toFileResponse,
} from './files-download.helper';

export const STORAGE_BUCKET = 'uploads';

// Feature 73 FR-010: the signed-URL TTL is the explicit residual lifetime
// (file-lifecycle-policy.helper); the row/response mapping lives in the helper.
export type { FileRecord } from './files-download.helper';

/**
 * FilesStorageService — upload/confirm/delete operations split from
 * FilesService. File metadata is persisted to the tenant-scoped, RLS-enabled
 * file_records table (not an in-memory Map — serverless loses Map state).
 */
@Injectable()
export class FilesStorageService {
  private readonly logger = new Logger(FilesStorageService.name);

  constructor(
    private readonly supabase: SupabaseService,
    private readonly prisma: PrismaService,
  ) {}

  async confirmUpload(
    dto: ResolvedConfirmUploadDto,
    tenantId: string,
    userId: string,
    filename: string,
    mimeType: string,
    fileSize: number,
  ): Promise<FileResponseDto> {
    // SEC (R74): defense-in-depth path-traversal / cross-tenant guard.
    assertSafeTenantPath(dto.path, tenantId);
    const existing = await preflightFileConfirmation(this.prisma, {
      tenantId,
      path: dto.path,
      requestedBy: userId,
      category: dto.category,
      intentId: dto.intentId,
    });
    if (existing) return this.toResponse(existing);

    const client = this.supabase.getClient();
    const { data: fileList, error: listError } = await client.storage
      .from(STORAGE_BUCKET)
      .list(dto.path.substring(0, dto.path.lastIndexOf('/')), {
        search: dto.path.substring(dto.path.lastIndexOf('/') + 1),
        limit: 1,
      });

    // FR-012: a resolved listing error is never "verified" (refused below).
    // Resolve the REAL stored MIME/size (storage metadata over client claims).
    const { resolvedMime, resolvedSize } = resolveStoredObjectMeta(
      listError ? null : fileList,
      dto.path.substring(dto.path.lastIndexOf('/') + 1),
      mimeType,
      fileSize,
    );

    // SEC (stored XSS + DoS): re-validate the ACTUAL stored metadata (not the
    // client-declared MIME/size) and delete the offending bytes before
    // registering them. See assertStoredObjectAllowed for the rationale.
    const removal = () => {
      return client.storage.from(STORAGE_BUCKET).remove([dto.path]);
    };
    await assertStoredObjectAllowed(
      dto.path,
      dto.category,
      resolvedMime,
      resolvedSize,
      () => removeUnlessHeld(this.prisma, tenantId, dto.path, removal),
    );
    // Feature 73 FR-008: the exact backend-hashed bytes enter QUARANTINED only.
    const staged = await inspectForQuarantine(
      client,
      STORAGE_BUCKET,
      dto.path,
      fileList,
    );
    await verifyLegacyReservedContent(
      this.prisma,
      {
        tenantId,
        requestedBy: userId,
        path: dto.path,
        category: dto.category,
        intentId: dto.intentId,
      },
      staged.bytes,
      { mimeType: resolvedMime, sizeBytes: resolvedSize },
    );
    // The DB transaction consumes the caller-bound one-use intent and claims
    // the path permanently. Deleted rows are tombstones, never new uploads.
    const record = await registerConfirmedFile(this.prisma, {
      tenantId,
      path: dto.path,
      requestedBy: userId,
      category: dto.category,
      resolvedMime,
      resolvedSize,
      entityType: dto.entityType,
      entityId: dto.entityId,
      intentId: dto.intentId,
      confirmedHash: staged.sha256,
      confirmedVersion: staged.version,
    });
    this.logger.log(
      `File registered: ${record.id} (${record.category ?? 'uncategorised'}) by user ${userId} in tenant ${tenantId}`,
    );
    return this.toResponse(record);
  }

  /** Soft-delete; the reaper (purgeExpiredFileObjects) destroys bytes after
   * FILE_PURGE_RETENTION_DAYS so an accidental delete stays recoverable. */
  async deleteFile(
    fileId: string,
    tenantId: string,
    userId: string,
  ): Promise<void> {
    await softDeleteFileRecord({
      prisma: this.prisma,
      client: this.supabase.getClient(),
      logger: this.logger,
      bucket: STORAGE_BUCKET,
      fileId,
      tenantId,
      userId,
    });
  }

  /**
   * Mint a short-lived signed download URL for a stored object. Called ONLY by
   * the guarded read path (FilesService.getFile) after the tenant/ownership
   * check passes. For attachment categories the URL forces a download
   * disposition (SEC: defense-in-depth vs stored XSS — bytes download rather
   * than render inline; see buildSignedUrlOptions). Returns undefined if
   * Supabase cannot sign; the metadata read still succeeds.
   */
  async getSignedDownloadUrl(
    path: string,
    fileName?: string,
    category?: string | null,
    bucket: string = PROMOTED_BUCKET,
  ): Promise<string | undefined> {
    // SEC-014: uploads is mutable staging, even its legacy promoted/ prefix.
    if (bucket !== PROMOTED_BUCKET) return undefined;
    try {
      const client = this.supabase.getClient();
      const { data, error } = await client.storage
        .from(bucket)
        .createSignedUrl(
          path,
          SIGNED_DOWNLOAD_TTL_SECONDS,
          buildSignedUrlOptions(fileName, category),
        );
      if (error || !data?.signedUrl) {
        this.logger.warn(
          `Failed to sign download URL for "${path}": ${error?.message ?? 'no url returned'}`,
        );
        return undefined;
      }
      return data.signedUrl;
    } catch (e) {
      // A storage hiccup must not fail the metadata read — degrade to no link.
      this.logger.warn(
        `Error signing download URL for "${path}": ${String(e)}`,
      );
      return undefined;
    }
  }

  toResponse(record: FileRecord, signedUrl?: string): FileResponseDto {
    return toFileResponse(record, signedUrl);
  }
}
