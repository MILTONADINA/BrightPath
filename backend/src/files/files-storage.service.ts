import { Injectable, Logger } from '@nestjs/common';
import { SupabaseService } from '../supabase/supabase.service';
import { PrismaService } from '../prisma/prisma.service';
import { ConfirmUploadDto, FileResponseDto } from './dto';
import {
  assertSafeTenantPath,
  assertStoredObjectAllowed,
  buildSignedUrlOptions,
  resolveStoredObjectMeta,
} from './path-safety.helper';
import { softDeleteFileRecord } from './files-storage-gc.helper';
import {
  preflightFileConfirmation,
  registerConfirmedFile,
  resolveReservationPath,
} from './file-confirmation.helper';
import { FileRecord, toFileResponse } from './file-record-response.helper';
import { withAppliedFileSchema } from './file-schema-gate.helper';

export type { FileRecord } from './file-record-response.helper';

export const STORAGE_BUCKET = 'uploads';

/** TTL (seconds) for per-request signed download URLs minted on the guarded read. */
const SIGNED_DOWNLOAD_TTL_SECONDS = 3600;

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

  /**
   * INV-STORAGE-004: confirmation verifies the reservation and the exact
   * stored object, then registers it QUARANTINED. It never marks the object
   * usable and never attaches it; a replay returns the existing typed state.
   */
  confirmUpload(
    dto: ConfirmUploadDto,
    tenantId: string,
    userId: string,
    filename: string,
    mimeType: string,
    fileSize: number,
  ): Promise<FileResponseDto> {
    return withAppliedFileSchema('File confirmation', () =>
      this.confirmQuarantined(dto, tenantId, userId, mimeType, fileSize),
    );
  }

  private async confirmQuarantined(
    dto: ConfirmUploadDto,
    tenantId: string,
    userId: string,
    mimeType: string,
    fileSize: number,
  ): Promise<FileResponseDto> {
    // INV-STORAGE-005: an opaque reservation id resolves to the server-chosen
    // path; the transitional `path` form feeds the same chain unchanged.
    const path =
      dto.reservationId !== undefined
        ? await resolveReservationPath(this.prisma, {
            reservationId: dto.reservationId,
            tenantId,
            requestedBy: userId,
            category: dto.category,
          })
        : (dto.path as string);
    // SEC (R74): defense-in-depth path-traversal / cross-tenant guard.
    assertSafeTenantPath(path, tenantId);
    const existing = await preflightFileConfirmation(this.prisma, {
      tenantId,
      path,
      requestedBy: userId,
      category: dto.category,
    });
    if (existing) return this.toResponse(existing);

    const client = this.supabase.getClient();
    const slash = path.lastIndexOf('/');
    const objectName = path.substring(slash + 1);
    const { data: fileList, error: listError } = await client.storage
      .from(STORAGE_BUCKET)
      .list(path.substring(0, slash), { search: objectName, limit: 1 });
    if (listError) {
      this.logger.warn(
        `Storage list check failed for path "${path}": ${listError.message}`,
      );
    }
    // Resolve the REAL stored MIME/size/eTag (storage metadata over claims).
    const { resolvedMime, resolvedSize, resolvedEtag } =
      resolveStoredObjectMeta(fileList, objectName, mimeType, fileSize);
    // SEC (stored XSS + DoS): re-validate the ACTUAL stored metadata and
    // delete the offending bytes before registering them.
    await assertStoredObjectAllowed(
      path,
      dto.category,
      resolvedMime,
      resolvedSize,
      () => client.storage.from(STORAGE_BUCKET).remove([path]),
    );
    // The DB transaction consumes the caller-bound one-use intent and claims
    // the path permanently. Deleted rows are tombstones, never new uploads.
    const record = await registerConfirmedFile(this.prisma, {
      tenantId,
      path,
      requestedBy: userId,
      category: dto.category,
      resolvedMime,
      resolvedSize,
      resolvedEtag,
      entityType: dto.entityType,
      entityId: dto.entityId,
    });
    this.logger.log(
      `File registered ${record.ingest_state}: ${record.id} (${record.category ?? 'uncategorised'}) by user ${userId} in tenant ${tenantId}`,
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
  deleteFile(fileId: string, tenantId: string, userId: string): Promise<void> {
    return withAppliedFileSchema('File deletion', () =>
      softDeleteFileRecord({
        prisma: this.prisma,
        client: this.supabase.getClient(),
        logger: this.logger,
        bucket: STORAGE_BUCKET,
        fileId,
        tenantId,
        userId,
      }),
    );
  }

  /**
   * Mint a short-lived signed download URL for a stored object. Called ONLY by
   * the guarded read path (FilesService.getFile) after the relationship check
   * and the USABLE gate pass. For attachment categories the URL forces a
   * download disposition (SEC: defense-in-depth vs stored XSS; see
   * buildSignedUrlOptions). Returns undefined if Supabase cannot sign; the
   * metadata read still succeeds.
   */
  async getSignedDownloadUrl(
    path: string,
    fileName?: string,
    category?: string | null,
  ): Promise<string | undefined> {
    try {
      const client = this.supabase.getClient();
      const { data, error } = await client.storage
        .from(STORAGE_BUCKET)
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
