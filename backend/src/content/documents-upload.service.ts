import {
  Injectable,
  BadRequestException,
  InternalServerErrorException,
  Logger,
} from '@nestjs/common';
import { randomUUID } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseService } from '../supabase/supabase.service';
import { CreateDocumentDto } from './dto/create-document.dto';
import { safeContentType } from '../common/safe-content-type';
import {
  putStorageObject,
  insertOrCompensate,
  type StorageBucket,
} from '../common/storage-object';
import {
  DOCUMENT_SELECT,
  toDocumentDto,
  type DocumentDto,
} from './documents.mapper';

const STORAGE_BUCKET = 'uploads';
/** 50 MB upload ceiling (DoS guard, matches the documents feature budget). */
const MAX_FILE_BYTES = 50 * 1024 * 1024;
/** Signed-URL TTL for the upload-file response (mirrors the /download path). */
const SIGNED_URL_TTL_SECONDS = 3600;

/** Minimal multipart-file shape (avoids a hard @types/multer dependency). */
export interface UploadedFileLike {
  originalname: string;
  mimetype: string;
  buffer: Buffer;
  size: number;
}

/**
 * DocumentsUploadService — server-side multipart ingestion for the
 * Document-Manager feature. Files are streamed into the tenant-scoped
 * `uploads` storage bucket; metadata is persisted to the `documents` table.
 * Tenant is ALWAYS resolved from the JWT subject, never the request.
 */
@Injectable()
export class DocumentsUploadService {
  private readonly logger = new Logger(DocumentsUploadService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly supabase: SupabaseService,
  ) {}

  private async tenant(userId: string): Promise<string> {
    const u = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    if (!u?.tenant_id) {
      throw new BadRequestException(
        'User not found or not associated with a tenant',
      );
    }
    return u.tenant_id;
  }

  private assertFile(
    file?: UploadedFileLike,
  ): asserts file is UploadedFileLike {
    if (!file?.buffer) throw new BadRequestException('No file provided');
    if (file.size > MAX_FILE_BYTES || file.buffer.length > MAX_FILE_BYTES) {
      throw new BadRequestException('File exceeds the 50MB limit');
    }
  }

  /** Sanitise a client filename to a safe storage segment. */
  private safeName(name: string): string {
    const cleaned = name.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 200);
    return cleaned || 'file';
  }

  private bucket(): StorageBucket {
    return this.supabase.getClient().storage.from(STORAGE_BUCKET);
  }

  /** Upload the bytes to storage and return the public URL + object path. */
  private async putObject(
    tenantId: string,
    file: UploadedFileLike,
  ): Promise<{ url: string; path: string }> {
    const path = `${tenantId}/documents/${randomUUID()}-${this.safeName(file.originalname)}`;
    const url = await putStorageObject(this.bucket(), path, file, this.logger);
    return { url, path };
  }

  /**
   * POST /documents/upload-file — store bytes, return a SHORT-LIVED SIGNED URL
   * (+ the object path). R76: the `uploads` bucket holds sensitive medical/ID/HR
   * bytes, so the read path (documents.mapper) deliberately never surfaces the
   * permanent world-readable getPublicUrl. This endpoint previously returned
   * exactly that permanent URL — re-exposing what the read path was hardened to
   * hide. Return a 1-hour signed URL instead; the caller re-signs via the object
   * path if it needs longer-lived access.
   */
  async uploadFile(
    userId: string,
    file?: UploadedFileLike,
  ): Promise<{ url: string; path: string }> {
    this.assertFile(file);
    const tenantId = await this.tenant(userId);
    const { path } = await this.putObject(tenantId, file);
    const signedUrl = await insertOrCompensate(
      this.bucket(),
      path,
      async () => {
        const { data, error } = await this.bucket().createSignedUrl(
          path,
          SIGNED_URL_TTL_SECONDS,
        );
        if (error || !data?.signedUrl) {
          throw new InternalServerErrorException(
            'Failed to create a document download URL',
          );
        }
        return data.signedUrl;
      },
      this.logger,
    );
    return { url: signedUrl, path };
  }

  /** POST /documents — store bytes and persist the document metadata row. */
  async create(
    userId: string,
    dto: CreateDocumentDto,
    file?: UploadedFileLike,
  ): Promise<DocumentDto> {
    this.assertFile(file);
    const tenantId = await this.tenant(userId);
    const { url, path } = await this.putObject(tenantId, file);

    // Compensate on insert failure so a failed metadata write never orphans the
    // just-uploaded blob in the public bucket.
    const created = await insertOrCompensate(
      this.bucket(),
      path,
      () =>
        this.prisma.documents.create({
          data: {
            tenant_id: tenantId,
            title: dto.title,
            description: dto.description ?? null,
            file_name: this.safeName(file.originalname),
            file_url: url,
            file_size: BigInt(file.buffer.length),
            // Persist the SANITISED type so the DB record matches the object.
            file_type: safeContentType(file.mimetype),
            category: dto.document_type,
            uploaded_by: userId,
            access_level:
              dto.access_level ??
              (dto.is_public === 'true' ? 'public' : 'staff'),
            related_entity_type: dto.related_entity_type ?? null,
            related_entity_id: dto.related_entity_id ?? null,
          },
          select: DOCUMENT_SELECT,
        }),
      this.logger,
    );
    this.logger.log(`Document created: ${created.id} in tenant ${tenantId}`);
    return toDocumentDto(created);
  }
}
