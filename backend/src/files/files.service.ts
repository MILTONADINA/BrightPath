import { Injectable, Logger } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { SupabaseService } from '../supabase/supabase.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  RequestUploadUrlDto,
  ConfirmUploadDto,
  FileResponseDto,
  FileCategory,
  FILE_SIZE_LIMITS,
  isMimeTypeAllowed,
} from './dto';

/** Supabase Storage bucket name for all file uploads. */
const STORAGE_BUCKET = 'uploads';

/** Presigned URL expiry in seconds. */
const UPLOAD_URL_EXPIRY_SECONDS = 600; // 10 minutes

/**
 * In-memory file metadata store.
 *
 * In production this would be a Prisma/Supabase database table.
 * The schema is ready — this service can be swapped to use Prisma
 * once the `files` table migration is applied.
 */
interface FileRecord {
  id: string;
  tenant_id: string;
  path: string;
  filename: string;
  mime_type: string;
  file_size: number;
  category: FileCategory;
  url: string;
  entity_type: string | null;
  entity_id: string | null;
  uploaded_by: string;
  created_at: Date;
  deleted_at: Date | null;
}

@Injectable()
export class FilesService {
  private readonly logger = new Logger(FilesService.name);

  /**
   * Temporary in-memory store — replace with Prisma when the files
   * table migration is applied (see migration template in service comments).
   *
   * Migration SQL for reference:
   * ```sql
   * CREATE TABLE files (
   *   id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
   *   tenant_id UUID NOT NULL REFERENCES tenants(id),
   *   path TEXT NOT NULL,
   *   filename VARCHAR(255) NOT NULL,
   *   mime_type VARCHAR(127) NOT NULL,
   *   file_size BIGINT NOT NULL,
   *   category VARCHAR(32) NOT NULL,
   *   url TEXT NOT NULL,
   *   entity_type VARCHAR(64),
   *   entity_id UUID,
   *   uploaded_by UUID NOT NULL,
   *   created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
   *   deleted_at TIMESTAMPTZ,
   *   CONSTRAINT fk_tenant FOREIGN KEY (tenant_id) REFERENCES tenants(id)
   * );
   * ALTER TABLE files ENABLE ROW LEVEL SECURITY;
   * CREATE POLICY files_tenant_isolation ON files
   *   USING (tenant_id = current_setting('app.tenant_id')::uuid);
   * CREATE INDEX idx_files_tenant ON files(tenant_id);
   * CREATE INDEX idx_files_entity ON files(entity_type, entity_id);
   * ```
   */
  private readonly store = new Map<string, FileRecord>();

  constructor(private readonly supabase: SupabaseService) {}

  // ──────────────────────────────────────────────
  // 1. Request presigned upload URL
  // ──────────────────────────────────────────────

  async requestUploadUrl(
    dto: RequestUploadUrlDto,
    tenantId: string,
  ): Promise<{ uploadUrl: string; path: string; expiresIn: number }> {
    // Validate file size against category limit
    const maxSize = FILE_SIZE_LIMITS[dto.category];
    if (dto.fileSize > maxSize) {
      throw new DomainException(
        ErrorCode.FILE_SIZE_EXCEEDED,
        `File size ${dto.fileSize} bytes exceeds the ${dto.category} limit of ${maxSize} bytes`,
        { maxSize, actual: dto.fileSize, category: dto.category },
      );
    }

    // Validate MIME type against category allowlist
    if (!isMimeTypeAllowed(dto.mimeType, dto.category)) {
      throw new DomainException(
        ErrorCode.FILE_TYPE_NOT_ALLOWED,
        `MIME type "${dto.mimeType}" is not allowed for category "${dto.category}"`,
        { mimeType: dto.mimeType, category: dto.category },
      );
    }

    // Build storage path: {tenant_id}/{category}/{year}/{uuid}.{ext}
    const ext = this.extractExtension(dto.filename);
    const year = new Date().getFullYear();
    const fileUuid = randomUUID();
    const path = `${tenantId}/${dto.category}/${year}/${fileUuid}${ext ? '.' + ext : ''}`;

    // Generate presigned upload URL from Supabase Storage
    const client = this.supabase.getClient();
    const { data, error } = await client.storage
      .from(STORAGE_BUCKET)
      .createSignedUploadUrl(path, {
        upsert: false,
      });

    if (error || !data) {
      this.logger.error(
        `Failed to create signed upload URL: ${error?.message}`,
        error,
      );
      throw new DomainException(
        ErrorCode.INTERNAL_ERROR,
        'Failed to generate upload URL. Please try again.',
        { storageError: error?.message },
      );
    }

    return {
      uploadUrl: data.signedUrl,
      path,
      expiresIn: UPLOAD_URL_EXPIRY_SECONDS,
    };
  }

  // ──────────────────────────────────────────────
  // 2. Confirm upload
  // ──────────────────────────────────────────────

  async confirmUpload(
    dto: ConfirmUploadDto,
    tenantId: string,
    userId: string,
    filename: string,
    mimeType: string,
    fileSize: number,
  ): Promise<FileResponseDto> {
    // Verify the path belongs to this tenant (path starts with tenant_id)
    if (!dto.path.startsWith(`${tenantId}/`)) {
      throw new DomainException(
        ErrorCode.OPERATION_NOT_PERMITTED,
        'File path does not belong to your tenant',
      );
    }

    // Verify file actually exists in storage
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
      // Non-fatal — file may still exist; proceed with registration
    }

    if (fileList && fileList.length === 0) {
      throw new DomainException(
        ErrorCode.FILE_NOT_FOUND,
        'File not found in storage. Ensure the upload completed successfully.',
        { path: dto.path },
      );
    }

    // Build public URL
    const { data: urlData } = client.storage
      .from(STORAGE_BUCKET)
      .getPublicUrl(dto.path);

    const publicUrl = urlData?.publicUrl ?? '';

    // Store file metadata
    const record: FileRecord = {
      id: randomUUID(),
      tenant_id: tenantId,
      path: dto.path,
      filename,
      mime_type: mimeType,
      file_size: fileSize,
      category: dto.category,
      url: publicUrl,
      entity_type: dto.entityType ?? null,
      entity_id: dto.entityId ?? null,
      uploaded_by: userId,
      created_at: new Date(),
      deleted_at: null,
    };

    this.store.set(record.id, record);
    this.logger.log(
      `File registered: ${record.id} (${record.category}) by user ${userId} in tenant ${tenantId}`,
    );

    return this.toResponse(record);
  }

  // ──────────────────────────────────────────────
  // 3. Get file metadata
  // ──────────────────────────────────────────────

  async getFile(fileId: string, tenantId: string): Promise<FileResponseDto> {
    const record = this.store.get(fileId);

    if (!record || record.tenant_id !== tenantId || record.deleted_at) {
      throw new DomainException(
        ErrorCode.FILE_NOT_FOUND,
        `File with ID "${fileId}" not found`,
      );
    }

    return this.toResponse(record);
  }

  // ──────────────────────────────────────────────
  // 4. Soft-delete file
  // ──────────────────────────────────────────────

  async deleteFile(
    fileId: string,
    tenantId: string,
    userId: string,
  ): Promise<void> {
    const record = this.store.get(fileId);

    if (!record || record.tenant_id !== tenantId || record.deleted_at) {
      throw new DomainException(
        ErrorCode.FILE_NOT_FOUND,
        `File with ID "${fileId}" not found`,
      );
    }

    // Soft-delete: mark as deleted, do NOT remove from storage yet.
    // A background job can garbage-collect deleted files after a retention period.
    record.deleted_at = new Date();
    this.store.set(fileId, record);

    this.logger.log(
      `File soft-deleted: ${fileId} by user ${userId} in tenant ${tenantId}`,
    );
  }

  // ──────────────────────────────────────────────
  // Helpers
  // ──────────────────────────────────────────────

  /**
   * Extract file extension from a filename.
   * Returns empty string if no extension found.
   */
  private extractExtension(filename: string): string {
    const dotIndex = filename.lastIndexOf('.');
    if (dotIndex === -1 || dotIndex === filename.length - 1) return '';
    return filename.substring(dotIndex + 1).toLowerCase();
  }

  /** Map internal record to response DTO. */
  private toResponse(record: FileRecord): FileResponseDto {
    return {
      id: record.id,
      tenantId: record.tenant_id,
      path: record.path,
      filename: record.filename,
      mimeType: record.mime_type,
      fileSize: record.file_size,
      category: record.category,
      url: record.url,
      entityType: record.entity_type ?? undefined,
      entityId: record.entity_id ?? undefined,
      uploadedBy: record.uploaded_by,
      createdAt: record.created_at.toISOString(),
      deletedAt: record.deleted_at?.toISOString() ?? null,
    };
  }
}
