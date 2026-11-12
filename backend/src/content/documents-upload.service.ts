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
import {
  admitUpload,
  admissionColumns,
  putQuarantinedObject,
  quarantinedException,
  type UploadAdmission,
} from './documents-upload-admission.helper';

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
 * Document-Manager feature. Tenant is ALWAYS resolved from the JWT subject.
 * Feature 79 FR-004: every upload passes `admitUpload` first — the DETECTED
 * type governs, rejected content never reaches storage (415), and a
 * mislabeled executable / script-capable / mismatched file is quarantined as
 * octet-stream with no public or signed URL and answers 409 FILE_NOT_USABLE.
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

  private bucket(): StorageBucket {
    return this.supabase.getClient().storage.from(STORAGE_BUCKET);
  }

  /** Store admitted bytes under the DETECTED type; returns URL + object path. */
  private async putObject(
    tenantId: string,
    buffer: Buffer,
    admission: UploadAdmission,
  ): Promise<{ url: string; path: string }> {
    const path = `${tenantId}/documents/${randomUUID()}-${admission.safeName}`;
    const file = { buffer, mimetype: admission.storedMime };
    const url = await putStorageObject(this.bucket(), path, file, this.logger);
    return { url, path };
  }

  /**
   * POST /documents/upload-file — store bytes, return a SHORT-LIVED SIGNED URL
   * (+ the object path); never the permanent public URL (R76). A quarantined
   * upload is stored only under the quarantine key and answers 409.
   */
  async uploadFile(
    userId: string,
    file?: UploadedFileLike,
  ): Promise<{ url: string; path: string }> {
    this.assertFile(file);
    const admission = admitUpload(file); // FR-004: 415 before any I/O
    const tenantId = await this.tenant(userId);
    const buffer = file.buffer;
    if (admission.lifecycleState === 'quarantined') {
      await putQuarantinedObject(this.bucket(), tenantId, buffer);
      throw quarantinedException(admission);
    }
    const { path } = await this.putObject(tenantId, buffer, admission);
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

  /**
   * POST /documents — store bytes and persist the document metadata row. A
   * quarantined upload persists an inert `lifecycle_state = 'quarantined'` row
   * with an empty file_url (nothing to publish or serve) and answers 409.
   */
  async create(
    userId: string,
    dto: CreateDocumentDto,
    file?: UploadedFileLike,
  ): Promise<DocumentDto> {
    this.assertFile(file);
    const admission = admitUpload(file); // FR-004: 415 before any I/O
    const tenantId = await this.tenant(userId);
    const buffer = file.buffer;
    const quarantined = admission.lifecycleState === 'quarantined';
    const { url, path } = quarantined
      ? {
          url: '',
          path: await putQuarantinedObject(this.bucket(), tenantId, buffer),
        }
      : await this.putObject(tenantId, buffer, admission);

    // Compensate on insert failure so a failed metadata write never orphans the
    // just-uploaded blob (admitted or quarantined).
    const created = await insertOrCompensate(
      this.bucket(),
      path,
      () =>
        this.prisma.documents.create({
          data: {
            tenant_id: tenantId,
            title: dto.title,
            description: dto.description ?? null,
            file_url: url,
            file_size: BigInt(buffer.length),
            ...admissionColumns(admission),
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
    if (quarantined) throw quarantinedException(admission);
    this.logger.log(`Document created: ${created.id}`);
    return toDocumentDto(created);
  }
}
