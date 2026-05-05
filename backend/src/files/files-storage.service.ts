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

const STORAGE_BUCKET = 'uploads';
const UPLOAD_URL_EXPIRY_SECONDS = 600;

export interface FileRecord {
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

/**
 * FilesStorageService — upload/confirm/delete operations split from FilesService.
 */
@Injectable()
export class FilesStorageService {
  private readonly logger = new Logger(FilesStorageService.name);

  /** Shared in-memory store injected from FilesService */
  readonly store = new Map<string, FileRecord>();

  constructor(private readonly supabase: SupabaseService) {}

  async requestUploadUrl(
    dto: RequestUploadUrlDto,
    tenantId: string,
  ): Promise<{ uploadUrl: string; path: string; expiresIn: number }> {
    const maxSize = FILE_SIZE_LIMITS[dto.category];
    if (dto.fileSize > maxSize) {
      throw new DomainException(
        ErrorCode.FILE_SIZE_EXCEEDED,
        `File size ${dto.fileSize} bytes exceeds the ${dto.category} limit of ${maxSize} bytes`,
        { maxSize, actual: dto.fileSize, category: dto.category },
      );
    }

    if (!isMimeTypeAllowed(dto.mimeType, dto.category)) {
      throw new DomainException(
        ErrorCode.FILE_TYPE_NOT_ALLOWED,
        `MIME type "${dto.mimeType}" is not allowed for category "${dto.category}"`,
        { mimeType: dto.mimeType, category: dto.category },
      );
    }

    const ext = this.extractExtension(dto.filename);
    const year = new Date().getFullYear();
    const fileUuid = randomUUID();
    const path = `${tenantId}/${dto.category}/${year}/${fileUuid}${ext ? '.' + ext : ''}`;

    const client = this.supabase.getClient();
    const { data, error } = await client.storage
      .from(STORAGE_BUCKET)
      .createSignedUploadUrl(path, { upsert: false });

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

  async confirmUpload(
    dto: ConfirmUploadDto,
    tenantId: string,
    userId: string,
    filename: string,
    mimeType: string,
    fileSize: number,
  ): Promise<FileResponseDto> {
    if (!dto.path.startsWith(`${tenantId}/`)) {
      throw new DomainException(
        ErrorCode.OPERATION_NOT_PERMITTED,
        'File path does not belong to your tenant',
      );
    }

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

    if (fileList && fileList.length === 0) {
      throw new DomainException(
        ErrorCode.FILE_NOT_FOUND,
        'File not found in storage. Ensure the upload completed successfully.',
        { path: dto.path },
      );
    }

    const { data: urlData } = client.storage
      .from(STORAGE_BUCKET)
      .getPublicUrl(dto.path);
    const publicUrl = urlData?.publicUrl ?? '';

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

  // Async signature is preserved because the in-memory store will be
  // replaced with Supabase storage.delete() — at which point the body
  // will await. Tests use `.rejects.toThrow(...)` against the returned
  // Promise, so a sync `void` signature would change the test contract.
  // eslint-disable-next-line @typescript-eslint/require-await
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

    record.deleted_at = new Date();
    this.store.set(fileId, record);

    this.logger.log(
      `File soft-deleted: ${fileId} by user ${userId} in tenant ${tenantId}`,
    );
  }

  private extractExtension(filename: string): string {
    const dotIndex = filename.lastIndexOf('.');
    if (dotIndex === -1 || dotIndex === filename.length - 1) return '';
    return filename.substring(dotIndex + 1).toLowerCase();
  }

  toResponse(record: FileRecord): FileResponseDto {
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
