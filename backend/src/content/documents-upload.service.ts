import { Injectable, BadRequestException, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { FilesScanService } from '../files/files-scan.service';
import { FileCategory } from '../files/dto';
import {
  createWithBoundFile,
  FileBindingType,
} from '../files/file-binding.helper';
import { CreateDocumentDto } from './dto/create-document.dto';
import {
  DOCUMENT_SELECT,
  toDocumentDto,
  type DocumentDto,
} from './documents.mapper';

/**
 * DocumentsUploadService — creates Document-Manager rows (INV-STORAGE-006).
 * The bytes arrive only through the canonical upload lifecycle; this service
 * binds the caller's own USABLE `document` upload to the new row in its
 * create transaction and never writes bytes or mints a public URL. The
 * stored key and metadata come from the canonical record, never the client.
 * Tenant is ALWAYS resolved from the JWT subject, never the request.
 */
@Injectable()
export class DocumentsUploadService {
  private readonly logger = new Logger(DocumentsUploadService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly scan: FilesScanService,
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

  /** POST /documents — bind the uploaded file and persist the metadata row. */
  async create(userId: string, dto: CreateDocumentDto): Promise<DocumentDto> {
    const tenantId = await this.tenant(userId);
    const created = await createWithBoundFile(this.prisma, this.scan, {
      req: {
        fileId: dto.file_id,
        tenantId,
        callerId: userId,
        category: FileCategory.DOCUMENT,
      },
      entityType: FileBindingType.DOCUMENT,
      // A create whose response was lost replays onto the bound document.
      findReplay: (documentId) =>
        this.prisma.documents.findFirst({
          where: {
            id: documentId,
            tenant_id: tenantId,
            uploaded_by: userId,
            deleted_at: null,
          },
          select: DOCUMENT_SELECT,
        }),
      create: (tx, file) =>
        tx.documents.create({
          data: {
            tenant_id: tenantId,
            title: dto.title,
            description: dto.description ?? null,
            file_name: file.file_name,
            file_url: file.path,
            file_size: file.size_bytes,
            file_type: file.mime_type,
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
    });
    this.logger.log(`Document created: ${created.id} in tenant ${tenantId}`);
    return toDocumentDto(created);
  }
}
