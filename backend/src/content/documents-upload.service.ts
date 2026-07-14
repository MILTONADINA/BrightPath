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
  DOCUMENT_SELECT,
  toDocumentDto,
  type DocumentDto,
} from './documents.mapper';

const STORAGE_BUCKET = 'uploads';
/** 50 MB upload ceiling (DoS guard, matches the documents feature budget). */
const MAX_FILE_BYTES = 50 * 1024 * 1024;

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

  /** Upload the bytes to storage and return the public URL + object path. */
  private async putObject(
    tenantId: string,
    file: UploadedFileLike,
  ): Promise<{ url: string; path: string }> {
    const path = `${tenantId}/documents/${randomUUID()}-${this.safeName(file.originalname)}`;
    const client = this.supabase.getClient();
    const { error } = await client.storage
      .from(STORAGE_BUCKET)
      .upload(path, file.buffer, {
        // SECURITY: sanitise the stored Content-Type — `uploads` is public, so a
        // script-capable type (text/html, svg) would execute inline on the
        // storage origin (stored XSS). Downgrade to octet-stream at rest.
        contentType: safeContentType(file.mimetype),
        upsert: false,
      });
    if (error) {
      this.logger.warn(`Storage upload failed for "${path}": ${error.message}`);
      throw new InternalServerErrorException(
        'Failed to store the uploaded file',
      );
    }
    const { data } = client.storage.from(STORAGE_BUCKET).getPublicUrl(path);
    return { url: data.publicUrl, path };
  }

  /** POST /documents/upload-file — store bytes, return the storage URL. */
  async uploadFile(
    userId: string,
    file?: UploadedFileLike,
  ): Promise<{ url: string }> {
    this.assertFile(file);
    const tenantId = await this.tenant(userId);
    const { url } = await this.putObject(tenantId, file);
    return { url };
  }

  /** POST /documents — store bytes and persist the document metadata row. */
  async create(
    userId: string,
    dto: CreateDocumentDto,
    file?: UploadedFileLike,
  ): Promise<DocumentDto> {
    this.assertFile(file);
    const tenantId = await this.tenant(userId);
    const { url } = await this.putObject(tenantId, file);

    const created = await this.prisma.documents.create({
      data: {
        tenant_id: tenantId,
        title: dto.title,
        description: dto.description ?? null,
        file_name: this.safeName(file.originalname),
        file_url: url,
        file_size: BigInt(file.buffer.length),
        // Persist the SANITISED type so the DB record matches the stored object.
        file_type: safeContentType(file.mimetype),
        category: dto.document_type,
        uploaded_by: userId,
        access_level:
          dto.access_level ?? (dto.is_public === 'true' ? 'public' : 'staff'),
        related_entity_type: dto.related_entity_type ?? null,
        related_entity_id: dto.related_entity_id ?? null,
      },
      select: DOCUMENT_SELECT,
    });
    this.logger.log(`Document created: ${created.id} in tenant ${tenantId}`);
    return toDocumentDto(created);
  }
}
