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
import { resolveIntentConfirmPath } from './files-intent-confirm.helper';
import {
  quarantinedConfirmation,
  signedReadTarget,
} from './files-download.helper';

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

  requestUploadUrl(
    dto: RequestUploadUrlDto,
    tenantId: string,
    userId: string,
    roles: readonly string[] = [],
  ) {
    return this.uploadService.requestUploadUrl(dto, tenantId, userId, roles);
  }

  // ── Delegated to FilesStorageService ──

  /**
   * FR-012: the path comes from the reservation named by `intentId`.
   * FR-008/FR-009: confirmation quarantines; it never reports USABLE.
   */
  async confirmUpload(
    dto: ConfirmUploadDto,
    tenantId: string,
    userId: string,
    filename: string,
    mimeType: string,
    fileSize: number,
  ): Promise<FileResponseDto> {
    const resolved = await resolveIntentConfirmPath(this.prisma, {
      tenantId,
      userId,
      intentId: dto.intentId,
      category: dto.category,
      clientPath: dto.path,
      entityType: dto.entityType,
    });
    return quarantinedConfirmation(
      await this.storageService.confirmUpload(
        {
          ...dto,
          path: resolved.path,
          organizationId: resolved.organizationId,
        },
        tenantId,
        userId,
        filename,
        mimeType,
        fileSize,
      ),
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
    // Only now — after tenant, ownership and lifecycle pass — mint a short-lived
    // signed URL from the promoted immutable copy (feature 54 FR-007 or feature
    // 73 FR-009); the mutable staging path is never signed.
    const target = signedReadTarget(record);
    const signedUrl = target
      ? await this.storageService.getSignedDownloadUrl(
          target.path,
          record.file_name,
          record.category,
          target.bucket,
        )
      : undefined;

    return this.storageService.toResponse(record, signedUrl);
  }

  /** True when every role is an end-user role (LEARNER_ROLES: PARENT, STUDENT). */
  private isNonStaff(roles: string[]): boolean {
    // FR-009.a: no role is not staff, so ownership decides.
    return roles.every((role) => LEARNER_ROLES.has(role));
  }

  /**
   * Resolve whether a non-staff caller owns the entity a file is attached to.
   * Only student-scoped files can be linked to a PARENT/STUDENT identity via the
   * guardians/student_guardians chain (validateParentChildAccess: STUDENT
   * self-read, PARENT guardian link). Any other entity_type is denied.
   * FR-012/FR-017: with identity.relationships ON that guardian link also
   * needs a live guardian-purpose relationship for the learner, enforced
   * inside validateParentChildAccess, so a revoked, expired or disputed
   * relationship (or an emergency-contact-only party) cannot read documents.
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
