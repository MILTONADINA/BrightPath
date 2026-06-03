import { Injectable, Logger } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { SupabaseService } from '../supabase/supabase.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  RequestUploadUrlDto,
  FILE_SIZE_LIMITS,
  isMimeTypeAllowed,
} from './dto';

const STORAGE_BUCKET = 'uploads';
const UPLOAD_URL_EXPIRY_SECONDS = 600;

/**
 * FilesUploadService — presigned-upload-URL generation split from
 * FilesStorageService.
 */
@Injectable()
export class FilesUploadService {
  private readonly logger = new Logger(FilesUploadService.name);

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

  private extractExtension(filename: string): string {
    const dotIndex = filename.lastIndexOf('.');
    if (dotIndex === -1 || dotIndex === filename.length - 1) return '';
    return filename.substring(dotIndex + 1).toLowerCase();
  }
}
