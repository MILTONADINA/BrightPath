import { Injectable, Logger } from '@nestjs/common';
import { SupabaseService } from '../supabase/supabase.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { RequestUploadUrlDto, ConfirmUploadDto, FileResponseDto } from './dto';
import { FilesStorageService } from './files-storage.service';
import { FilesUploadService } from './files-upload.service';

/**
 * FilesService — facade that delegates to FilesStorageService.
 *
 * In-memory store lives in FilesStorageService; getFile lives here
 * because it only needs store access.
 */
@Injectable()
export class FilesService {
  private readonly logger = new Logger(FilesService.name);

  constructor(
    private readonly supabase: SupabaseService,
    private readonly storageService: FilesStorageService,
    private readonly uploadService: FilesUploadService,
  ) {}

  // ── Delegated to FilesUploadService ──

  requestUploadUrl(dto: RequestUploadUrlDto, tenantId: string) {
    return this.uploadService.requestUploadUrl(dto, tenantId);
  }

  // ── Delegated to FilesStorageService ──

  confirmUpload(
    dto: ConfirmUploadDto,
    tenantId: string,
    userId: string,
    filename: string,
    mimeType: string,
    fileSize: number,
  ): Promise<FileResponseDto> {
    return this.storageService.confirmUpload(
      dto,
      tenantId,
      userId,
      filename,
      mimeType,
      fileSize,
    );
  }

  deleteFile(fileId: string, tenantId: string, userId: string): Promise<void> {
    return this.storageService.deleteFile(fileId, tenantId, userId);
  }

  // ── Local: read from shared store ──

  // Same rationale as FilesStorageService.deleteFile — async preserved
  // for the imminent Supabase storage migration and for `.rejects.toThrow`
  // test ergonomics.
  // eslint-disable-next-line @typescript-eslint/require-await
  async getFile(fileId: string, tenantId: string): Promise<FileResponseDto> {
    const record = this.storageService.store.get(fileId);

    if (!record || record.tenant_id !== tenantId || record.deleted_at) {
      throw new DomainException(
        ErrorCode.FILE_NOT_FOUND,
        `File with ID "${fileId}" not found`,
      );
    }

    return this.storageService.toResponse(record);
  }
}
