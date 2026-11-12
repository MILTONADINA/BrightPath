import { Injectable, Logger } from '@nestjs/common';
import { SupabaseService } from '../supabase/supabase.service';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { RequestUploadUrlDto, ConfirmUploadDto, FileResponseDto } from './dto';
import { FilesStorageService } from './files-storage.service';
import { FilesUploadService } from './files-upload.service';
import { LEARNER_ROLES } from '../auth/role-sets';
import { validateParentChildAccess } from '../common/guards/parent-child.guard';

/** Caller identity used to scope file reads for non-staff (PARENT/STUDENT). */
export interface FileReadCaller {
  userId: string;
  roles: string[];
}

/**
 * FilesService — facade that delegates to FilesStorageService.
 *
 * File metadata is persisted in the file_records table (tenant-scoped);
 * getFile reads it back here.
 */
@Injectable()
export class FilesService {
  private readonly logger = new Logger(FilesService.name);

  constructor(
    private readonly supabase: SupabaseService,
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
    caller?: FileReadCaller,
  ): Promise<FileResponseDto> {
    const record = await this.prisma.file_records.findFirst({
      where: { id: fileId, tenant_id: tenantId, deleted_at: null },
    });

    if (!record) {
      throw new DomainException(
        ErrorCode.FILE_NOT_FOUND,
        `File with ID "${fileId}" not found`,
      );
    }

    // Ownership check (within-tenant horizontal IDOR): tenant scoping alone let
    // any PARENT/STUDENT enumerate UUIDs and read other families' files +
    // medical/counselor attachments + the stored Supabase URL. Mirrors messages
    // findOne SEC-1. Staff roles (any role outside LEARNER_ROLES) short-circuit; non-staff
    // callers may only read files they uploaded, or whose entity_id resolves to
    // their own / their child's student record. 404 (not 403) so the existence
    // of a file they cannot see is never confirmed.
    if (caller && this.isNonStaff(caller.roles)) {
      const ownsByUpload =
        !!record.uploaded_by && record.uploaded_by === caller.userId;
      if (!ownsByUpload) {
        const ownsByEntity = await this.callerOwnsEntity(
          record.entity_type,
          record.entity_id,
          tenantId,
          caller,
        );
        if (!ownsByEntity) {
          throw new DomainException(
            ErrorCode.FILE_NOT_FOUND,
            `File with ID "${fileId}" not found`,
          );
        }
      }
    }

    // Feature 73 FR-008/FR-010: only USABLE bytes are served. NULL marks a
    // legacy row confirmed before the lifecycle existed (backfill pending).
    if (record.lifecycle_state && record.lifecycle_state !== 'USABLE') {
      throw new DomainException(
        ErrorCode.FILE_NOT_USABLE,
        'This file is awaiting its safety check',
      );
    }

    // Only now — after tenant + ownership both pass — mint a short-lived signed
    // URL so the (private) bucket bytes are gated by the same guard as the
    // metadata. The stored record.url is intentionally empty; the permanent
    // public link was removed so the bytes are never world-readable (SEC).
    // A USABLE file is served from its immutable promoted copy, never from
    // the (overwritable) staging object it was confirmed from (FR-009).
    const signedUrl = await this.storageService.getSignedDownloadUrl(
      record.lifecycle_state === 'USABLE' && record.promoted_path
        ? record.promoted_path
        : record.path,
      record.file_name,
      record.category,
    );

    return this.storageService.toResponse(record, signedUrl);
  }

  /** True when every role is an end-user role (LEARNER_ROLES: PARENT, STUDENT). */
  private isNonStaff(roles: string[]): boolean {
    if (roles.length === 0) return false;
    return roles.every((role) => LEARNER_ROLES.has(role));
  }

  /**
   * Resolve whether a non-staff caller owns the entity a file is attached to.
   * Only student-scoped files can be linked to a PARENT/STUDENT identity via the
   * guardians/student_guardians chain (validateParentChildAccess: STUDENT
   * self-read, PARENT guardian link). Any other entity_type is denied.
   */
  private async callerOwnsEntity(
    entityType: string | null,
    entityId: string | null,
    tenantId: string,
    caller: FileReadCaller,
  ): Promise<boolean> {
    if (entityType !== 'student' || !entityId) {
      return false;
    }
    try {
      await validateParentChildAccess(
        this.prisma,
        caller.userId,
        entityId,
        caller.roles,
        tenantId,
      );
      return true;
    } catch {
      return false;
    }
  }
}
