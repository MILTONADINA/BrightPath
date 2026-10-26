import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { RequestUploadUrlDto, ConfirmUploadDto, FileResponseDto } from './dto';
import { FilesStorageService } from './files-storage.service';
import { FilesUploadService } from './files-upload.service';
import { FilesScanService } from './files-scan.service';
import {
  assertConfirmBindingAllowed,
  assertMayBindStudentEntity,
} from './file-entity-binding-authz.helper';
import { callerMayReadFile, FileReadCaller } from './file-read-authz.helper';
import { FileIngestState } from './file-ingest-state';
import { isScanActionable } from './file-scan.helper';
import { withAppliedFileSchema } from './file-schema-gate.helper';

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
    private readonly scanService: FilesScanService,
  ) {}

  // ── Delegated to FilesUploadService ──

  requestUploadUrl(dto: RequestUploadUrlDto, tenantId: string, userId: string) {
    return this.uploadService.requestUploadUrl(dto, tenantId, userId);
  }

  // ── Delegated to FilesStorageService ──

  async confirmUpload(
    dto: ConfirmUploadDto,
    tenantId: string,
    userId: string,
    filename: string,
    mimeType: string,
    fileSize: number,
    roles: string[] = [],
  ): Promise<FileResponseDto> {
    assertConfirmBindingAllowed(dto.entityType, dto.entityId);
    await assertMayBindStudentEntity(
      this.prisma,
      tenantId,
      { userId, roles },
      dto.entityType,
      dto.entityId,
    );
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

  getFile(
    fileId: string,
    tenantId: string,
    caller: FileReadCaller,
  ): Promise<FileResponseDto> {
    return withAppliedFileSchema('File read', () =>
      this.readGuarded(fileId, tenantId, caller),
    );
  }

  private async readGuarded(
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

    // INV-STORAGE-004: an authorized read of a row still awaiting inspection
    // runs one bounded attempt; only that inspection can produce USABLE.
    let state = record.ingest_state as FileIngestState;
    if (isScanActionable(record, new Date())) {
      state = await this.scanService.reconcileFile(record.id, tenantId);
    }

    // Only now — after tenant + relationship + USABLE all pass — mint a
    // short-lived signed URL so the (private) bucket bytes are gated by the
    // same guard as the metadata. Quarantined and rejected objects are never
    // readable; the stored record.url is intentionally empty (SEC).
    const signedUrl =
      state === FileIngestState.USABLE
        ? await this.storageService.getSignedDownloadUrl(
            record.path,
            record.file_name,
            record.category,
          )
        : undefined;

    return this.storageService.toResponse(
      { ...record, ingest_state: state },
      signedUrl,
    );
  }
}
