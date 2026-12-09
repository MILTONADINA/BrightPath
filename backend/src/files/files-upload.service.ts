import { Injectable, Logger } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { SupabaseService } from '../supabase/supabase.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { PrismaService } from '../prisma/prisma.service';
import {
  RequestUploadUrlDto,
  FILE_SIZE_LIMITS,
  isMimeTypeAllowed,
} from './dto';
import { assertOrganizationAccessibleToActor } from '../common/organization-tenant-guard';
import {
  PENDING_MIGRATION,
  requireAppliedSchema,
} from '../common/pending-schema.helper';
import { signedUploadLifetimeSeconds } from './signed-upload-expiry.helper';
import { normalizeUploadFilename } from './upload-content-policy.helper';

const STORAGE_BUCKET = 'uploads';
/** Confirm window of the upload intent; NOT the URL lifetime (INV-STORAGE-010). */
const UPLOAD_URL_EXPIRY_SECONDS = 600;

/**
 * FilesUploadService — presigned-upload-URL generation split from
 * FilesStorageService.
 */
@Injectable()
export class FilesUploadService {
  private readonly logger = new Logger(FilesUploadService.name);

  constructor(
    private readonly supabase: SupabaseService,
    private readonly prisma: PrismaService,
  ) {}

  async requestUploadUrl(
    dto: RequestUploadUrlDto,
    tenantId: string,
    userId: string,
    roles: readonly string[] = [],
  ): Promise<{
    intentId: string;
    uploadUrl: string;
    path: string;
    expiresIn: number;
  }> {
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

    // Feature 26: the reservation's school must be covered by the caller's
    // current role rows; absent means tenant-wide content.
    const organizationId = dto.organizationId ?? null;
    if (organizationId) {
      await assertOrganizationAccessibleToActor(
        this.prisma,
        tenantId,
        userId,
        organizationId,
        roles,
      );
    }

    const filename = normalizeUploadFilename(dto.filename);
    const ext = this.extractExtension(filename);
    const year = new Date().getFullYear();
    const fileUuid = randomUUID();
    const path = `${tenantId}/${dto.category}/${year}/${fileUuid}${ext ? '.' + ext : ''}`;

    // Record the server-issued claim BEFORE the URL exists.
    //
    // INV-CONTRACT-008: `file_upload_intents` ships only in the unapplied
    // 20260817011000_file_upload_path_claims.sql, so this write raises P2021
    // here. Minting the signed URL first meant the failure landed AFTER a live,
    // writable storage URL had been handed out that the confirm path could then
    // never accept ("No active upload intent exists for this storage path") —
    // an unclaimable object in the bucket for every attempt. The intent is the
    // durable half of the handshake, so it is created first and its failure
    // fails the request closed, before anything is issued. An orphaned intent
    // (URL minting fails afterwards) is inert: it expires in
    // UPLOAD_URL_EXPIRY_SECONDS and confirmation still requires a real object.
    const intent = await requireAppliedSchema(
      'File upload',
      PENDING_MIGRATION.FILE_UPLOAD_PATH_CLAIMS,
      () =>
        this.prisma.file_upload_intents.create({
          data: {
            tenant_id: tenantId,
            organization_id: organizationId,
            path,
            requested_by: userId,
            category: dto.category,
            file_name: filename,
            mime_type: dto.mimeType,
            size_bytes: BigInt(dto.fileSize),
            expires_at: new Date(Date.now() + UPLOAD_URL_EXPIRY_SECONDS * 1000),
          },
          select: { id: true },
        }),
    );

    const client = this.supabase.getClient();
    const issuedAt = new Date();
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
      intentId: intent.id,
      uploadUrl: data.signedUrl,
      path,
      // INV-STORAGE-010: the provider fixes the URL lifetime (about 2 h); the
      // disclosed value is that real lifetime, never the shorter intent window.
      expiresIn: signedUploadLifetimeSeconds(data.token, issuedAt),
    };
  }

  private extractExtension(filename: string): string {
    const dotIndex = filename.lastIndexOf('.');
    if (dotIndex === -1 || dotIndex === filename.length - 1) return '';
    return filename.substring(dotIndex + 1).toLowerCase();
  }
}
