import { Injectable, Logger } from '@nestjs/common';
import { SupabaseService } from '../supabase/supabase.service';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { ConfirmUploadDto, FileResponseDto, FileCategory } from './dto';

const STORAGE_BUCKET = 'uploads';

/** Row shape from the file_records table used to build the response DTO. */
export interface FileRecord {
  id: string;
  tenant_id: string;
  path: string;
  file_name: string;
  mime_type: string;
  size_bytes: bigint | number;
  category: string | null;
  url: string | null;
  entity_type: string | null;
  entity_id: string | null;
  uploaded_by: string | null;
  created_at: Date;
  deleted_at: Date | null;
}

/**
 * FilesStorageService — upload/confirm/delete operations split from
 * FilesService. File metadata is persisted to the tenant-scoped, RLS-enabled
 * file_records table (NOT an in-memory Map — the serverless backend loses Map
 * state between invocations).
 */
@Injectable()
export class FilesStorageService {
  private readonly logger = new Logger(FilesStorageService.name);

  constructor(
    private readonly supabase: SupabaseService,
    private readonly prisma: PrismaService,
  ) {}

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

    // Prefer the real object metadata from storage (size/mime) over whatever
    // the client asserted, falling back to the client-supplied values.
    const storageObject =
      fileList?.find(
        (f) => f.name === dto.path.substring(dto.path.lastIndexOf('/') + 1),
      ) ?? fileList?.[0];

    if (fileList && fileList.length === 0) {
      throw new DomainException(
        ErrorCode.FILE_NOT_FOUND,
        'File not found in storage. Ensure the upload completed successfully.',
        { path: dto.path },
      );
    }

    const objMeta = storageObject?.metadata as
      | { size?: number; mimetype?: string }
      | undefined;
    const resolvedMime =
      objMeta?.mimetype ?? mimeType ?? 'application/octet-stream';
    const resolvedSize =
      typeof objMeta?.size === 'number' ? objMeta.size : fileSize;

    const { data: urlData } = client.storage
      .from(STORAGE_BUCKET)
      .getPublicUrl(dto.path);
    const publicUrl = urlData?.publicUrl ?? '';

    const record = await this.prisma.file_records.create({
      data: {
        tenant_id: tenantId,
        path: dto.path,
        file_name: filename,
        mime_type: resolvedMime,
        size_bytes: BigInt(Math.max(0, Math.trunc(resolvedSize))),
        category: dto.category,
        url: publicUrl,
        entity_type: dto.entityType ?? null,
        entity_id: dto.entityId ?? null,
        uploaded_by: userId || null,
      },
    });

    this.logger.log(
      `File registered: ${record.id} (${record.category ?? 'uncategorised'}) by user ${userId} in tenant ${tenantId}`,
    );

    return this.toResponse(record as FileRecord);
  }

  async deleteFile(
    fileId: string,
    tenantId: string,
    userId: string,
  ): Promise<void> {
    const record = await this.prisma.file_records.findFirst({
      where: { id: fileId, tenant_id: tenantId, deleted_at: null },
    });

    if (!record) {
      throw new DomainException(
        ErrorCode.FILE_NOT_FOUND,
        `File with ID "${fileId}" not found`,
      );
    }

    await this.prisma.file_records.update({
      where: { id: fileId },
      data: { deleted_at: new Date() },
    });

    this.logger.log(
      `File soft-deleted: ${fileId} by user ${userId} in tenant ${tenantId}`,
    );
  }

  toResponse(record: FileRecord): FileResponseDto {
    return {
      id: record.id,
      tenantId: record.tenant_id,
      path: record.path,
      filename: record.file_name,
      mimeType: record.mime_type,
      fileSize: Number(record.size_bytes),
      category: (record.category ?? FileCategory.DOCUMENT) as FileCategory,
      url: record.url ?? '',
      entityType: record.entity_type ?? undefined,
      entityId: record.entity_id ?? undefined,
      uploadedBy: record.uploaded_by ?? '',
      createdAt: record.created_at.toISOString(),
      deletedAt: record.deleted_at?.toISOString() ?? null,
    };
  }
}
