import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { RequestUploadUrlDto, ConfirmUploadDto, FileResponseDto } from './dto';
import { FilesStorageService } from './files-storage.service';
import { FilesUploadService } from './files-upload.service';
import { callerMayReadFile, FileReadCaller } from './file-read-authz.helper';

export type { FileReadCaller } from './file-read-authz.helper';

/**
 * FilesService — facade that delegates to FilesStorageService.
 *
 * File metadata is persisted in the file_records table (tenant-scoped);
 * getFile reads it back here.
 */
@Injectable()
export class FilesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly storageService: FilesStorageService,
    private readonly uploadService: FilesUploadService,
  ) {}

  // ── Delegated to FilesUploadService ──

  requestUploadUrl(dto: RequestUploadUrlDto, tenantId: string, userId: string) {
    return this.uploadService.requestUploadUrl(dto, tenantId, userId);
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

  // ── Local: read from the persistent file_records table ──

  async getFile(
    fileId: string,
    tenantId: string,
    caller: FileReadCaller,
  ): Promise<FileResponseDto> {
    const record = await this.prisma.file_records.findFirst({
      where: { id: fileId, tenant_id: tenantId, deleted_at: null },
    });

    // INV-AUTHZ-029: tenant scoping alone is a within-tenant IDOR, and a role
    // rank is not a relationship. The caller must hold a current relationship
    // to the file's resource (uploader, conversation membership, student link
    // or school scope — see callerMayReadFile). 404 (not 403) so the existence
    // of a file the caller cannot see is never confirmed.
    if (
      !record ||
      !(await callerMayReadFile(this.prisma, tenantId, caller, record))
    ) {
      throw new DomainException(
        ErrorCode.FILE_NOT_FOUND,
        `File with ID "${fileId}" not found`,
      );
    }

    // Only now — after tenant + relationship both pass — mint a short-lived
    // signed URL so the (private) bucket bytes are gated by the same guard as
    // the metadata. The stored record.url is intentionally empty; the permanent
    // public link was removed so the bytes are never world-readable (SEC).
    const signedUrl = await this.storageService.getSignedDownloadUrl(
      record.path,
      record.file_name,
      record.category,
    );

    return this.storageService.toResponse(record, signedUrl);
  }
}
