import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { UpdateDocumentDto } from './dto/update-document.dto';
import {
  DOCUMENT_SELECT,
  toDocumentDto,
  type DocumentDto,
  type DocumentRow,
} from './documents.mapper';

/** A single document-access-log entry (see accessLogs note below). */
export interface DocumentAccessLogDto {
  id: string;
  document_id: string;
  user_id: string;
  action: 'viewed' | 'downloaded' | 'shared' | 'deleted';
  ip_address: string | null;
  created_at: string;
}

/**
 * DocumentsManagerService — tenant-scoped reads and metadata updates for the
 * `documents` table. Tenant is ALWAYS resolved from the caller's JWT subject
 * (via profiles); a caller with no tenant gets an honest not-found, never a
 * cross-tenant row.
 */
@Injectable()
export class DocumentsManagerService {
  constructor(private readonly prisma: PrismaService) {}

  private async tenant(userId: string): Promise<string | null> {
    const u = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    return u?.tenant_id ?? null;
  }

  private async ownedDoc(
    userId: string,
    id: string,
  ): Promise<DocumentRow | null> {
    const tenantId = await this.tenant(userId);
    if (!tenantId) return null;
    return this.prisma.documents.findFirst({
      where: { id, tenant_id: tenantId, deleted_at: null },
      select: DOCUMENT_SELECT,
    });
  }

  /** GET /documents/:id — the single document, mapped to the portal shape. */
  async getById(userId: string, id: string): Promise<DocumentDto> {
    const row = await this.ownedDoc(userId, id);
    if (!row) throw new NotFoundException('Document not found');
    return toDocumentDto(row);
  }

  /**
   * GET /documents/:id/download — a URL the client can fetch the bytes from.
   * The `documents` table persists `file_url` directly, so it is returned
   * as-is after the tenant-ownership check.
   */
  async downloadUrl(userId: string, id: string): Promise<{ url: string }> {
    const row = await this.ownedDoc(userId, id);
    if (!row) throw new NotFoundException('Document not found');
    return { url: row.file_url };
  }

  /**
   * GET /documents/:id/access-logs — access telemetry for the document.
   *
   * There is no document_access_logs table in the schema, so after asserting
   * tenant ownership (404 otherwise) this returns an honest empty list rather
   * than fabricating rows. The endpoint exists so the portal stops 404-ing;
   * when an audit table lands, wire the query here.
   */
  async accessLogs(
    userId: string,
    id: string,
  ): Promise<DocumentAccessLogDto[]> {
    const row = await this.ownedDoc(userId, id);
    if (!row) throw new NotFoundException('Document not found');
    return [];
  }

  /** PATCH /documents/:id — update the persistable metadata fields. */
  async update(
    userId: string,
    id: string,
    dto: UpdateDocumentDto,
  ): Promise<DocumentDto> {
    const tenantId = await this.tenant(userId);
    if (!tenantId) throw new NotFoundException('Document not found');
    const existing = await this.prisma.documents.findFirst({
      where: { id, tenant_id: tenantId, deleted_at: null },
      select: { id: true },
    });
    if (!existing) throw new NotFoundException('Document not found');

    const data: Record<string, unknown> = { updated_at: new Date() };
    if (dto.title !== undefined) data.title = dto.title;
    if (dto.description !== undefined) data.description = dto.description;
    if (dto.document_type !== undefined) data.category = dto.document_type;
    if (dto.access_level !== undefined) {
      data.access_level = dto.access_level;
    } else if (dto.is_public !== undefined) {
      // No is_public column; translate the boolean to access_level only when an
      // explicit access_level was not supplied.
      data.access_level = dto.is_public ? 'public' : 'staff';
    }
    // folder / tags carry no column — intentionally not persisted.

    await this.prisma.documents.updateMany({
      where: { id, tenant_id: tenantId, deleted_at: null },
      data,
    });

    const row = await this.prisma.documents.findFirst({
      where: { id, tenant_id: tenantId, deleted_at: null },
      select: DOCUMENT_SELECT,
    });
    if (!row) throw new NotFoundException('Document not found');
    return toDocumentDto(row);
  }
}
