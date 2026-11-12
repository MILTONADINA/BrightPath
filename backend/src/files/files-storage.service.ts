import { Injectable, Logger } from '@nestjs/common';
import { SupabaseService } from '../supabase/supabase.service';
import { PrismaService } from '../prisma/prisma.service';
import { FileResponseDto, FileCategory } from './dto';
import {
  assertSafeTenantPath,
  assertStoredObjectAllowed,
  buildSignedUrlOptions,
  resolveStoredObjectMeta,
} from './path-safety.helper';
import { softDeleteFileRecord } from './files-storage-gc.helper';
import type { ResolvedConfirmUploadDto } from './file-confirmation.helper';
import { preflightFileConfirmation, registerConfirmedFile } from './file-confirmation.helper';

export const STORAGE_BUCKET = 'uploads';

/** TTL (seconds) for per-request signed download URLs minted on the guarded read. */
const SIGNED_DOWNLOAD_TTL_SECONDS = 3600;

/** Row shape from the file_records table used to build the response DTO. */
export interface FileRecord {
  id: string;
  tenant_id: string;
  path: string;
  file_name: string;
  mime_type: string;
  size_bytes: bigint | number;
  category: string | null;
  url: string | null;
  entity_type: string | null;
  entity_id: string | null;
  uploaded_by: string | null;
  created_at: Date;
  deleted_at: Date | null;
}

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

    if (listError) {
      this.logger.warn(
        `Storage list check failed for path "${dto.path}": ${listError.message}`,
      );
    }
    // Resolve the REAL stored MIME/size (storage metadata over client claims).
    const { resolvedMime, resolvedSize } = resolveStoredObjectMeta(
      fileList,
      dto.path.substring(dto.path.lastIndexOf('/') + 1),
      mimeType,
      fileSize,
    );

    // SEC (stored XSS + DoS): re-validate the ACTUAL stored metadata (not the
    // client-declared MIME/size) and delete the offending bytes before
    // registering them. See assertStoredObjectAllowed for the rationale.
    await assertStoredObjectAllowed(
      dto.path,
      dto.category,
      resolvedMime,
      resolvedSize,
      () => client.storage.from(STORAGE_BUCKET).remove([dto.path]),
    );
    // Consume the intent and claim the path once; deleted rows are tombstones.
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
    });
    this.logger.log(
      `File registered: ${record.id} (${record.category ?? 'uncategorised'}) by user ${userId} in tenant ${tenantId}`,
    );
    return this.toResponse(record);
  }

  /**
   * Soft-delete a file. Deliberately non-destructive: the bytes are destroyed
   * by the reaper (purgeExpiredFileObjects, invoked by Vercel Cron via
   * files-cron.controller) once FILE_PURGE_RETENTION_DAYS have passed, so an
   * accidental delete stays recoverable and the DELETE endpoint's documented
   * retention window is true rather than decorative.
   */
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
    bucket: string = STORAGE_BUCKET,
  ): Promise<string | undefined> {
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
    return {
      id: record.id,
      tenantId: record.tenant_id,
      path: record.path,
      filename: record.file_name,
      mimeType: record.mime_type,
      fileSize: Number(record.size_bytes),
      category: (record.category ?? FileCategory.DOCUMENT) as FileCategory,
      url: record.url ?? '',
      signedUrl,
      entityType: record.entity_type ?? undefined,
      entityId: record.entity_id ?? undefined,
      uploadedBy: record.uploaded_by,
      createdAt: record.created_at.toISOString(),
      deletedAt: record.deleted_at?.toISOString() ?? null,
    };
  }
}
