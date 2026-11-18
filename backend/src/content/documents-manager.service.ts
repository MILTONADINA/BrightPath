import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseService } from '../supabase/supabase.service';
import { UpdateDocumentDto } from './dto/update-document.dto';
import { assertDocumentAccess } from './documents-access';
import type { AppRole } from '../auth/app-roles';
import {
  DOCUMENT_SELECT,
  toDocumentDto,
  type DocumentDto,
  type DocumentRow,
} from './documents.mapper';
import { serveDocumentDownload } from './document-download.helper';
import {
  listDocumentAccess,
  recordDocumentAccess,
  type DocumentAccessLogDto,
} from './document-access-log.helper';
import {
  listVisibleDocuments,
  LIVE_USABLE_DOCUMENT,
} from './documents-list.helper';
import type { ListDocumentsQueryDto } from './dto/list-documents-query.dto';
import type { DocumentListResponseDto } from './dto/document-response.dto';
import { atTimestampVersion } from '../common/timestamp-version';

export type { DocumentAccessLogDto } from './document-access-log.helper';

/**
 * DocumentsManagerService — tenant-scoped reads and metadata updates for the
 * `documents` table. Tenant is ALWAYS resolved from the caller's JWT subject
 * (via profiles); a caller with no tenant gets an honest not-found, never a
 * cross-tenant row.
 */
@Injectable()
export class DocumentsManagerService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly supabase: SupabaseService,
  ) {}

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
    roles?: readonly AppRole[],
  ): Promise<DocumentRow | null> {
    const tenantId = await this.tenant(userId);
    if (!tenantId) return null;
    const row = await this.prisma.documents.findFirst({
      where: { id, tenant_id: tenantId, ...LIVE_USABLE_DOCUMENT },
      select: DOCUMENT_SELECT,
    });
    if (!row) return null;
    assertDocumentAccess(row, roles, userId);
    return row;
  }

  async list(
    userId: string,
    roles: readonly AppRole[] | undefined,
    query: ListDocumentsQueryDto,
  ): Promise<DocumentListResponseDto> {
    const tenantId = await this.tenant(userId);
    if (!tenantId) throw new NotFoundException('Tenant not found');
    return listVisibleDocuments(this.prisma, tenantId, userId, roles, query);
  }

  /** GET /documents/:id — the single document, mapped to the portal shape. */
  async getById(
    userId: string,
    id: string,
    roles?: readonly AppRole[],
  ): Promise<DocumentDto> {
    const row = await this.ownedDoc(userId, id, roles);
    if (!row) throw new NotFoundException('Document not found');
    await recordDocumentAccess(
      this.prisma,
      row.tenant_id,
      row.id,
      userId,
      'viewed',
    );
    return toDocumentDto(row);
  }

  /**
   * GET /documents/:id/download — a URL the client can fetch the bytes from.
   *
   * SEC (PII): the persisted `file_url` is a PERMANENT world-readable getPublicUrl
   * link (medical/ID/HR attachments). After the tenant+access check, derive the
   * object path and mint a SHORT-LIVED signed URL (mirrors files.service.ts).
   * NOTE (owner infra): the `uploads` bucket must be PRIVATE for signing to
   * actually restrict the bytes — while public, getPublicUrl paths still resolve.
   * FR-011: the disclosure receipt is committed BEFORE the URL is minted; a receipt
   * failure fails the retrieval with no URL (releaseDocumentDownload).
   */
  async downloadUrl(
    userId: string,
    id: string,
    roles?: readonly AppRole[],
  ): Promise<{ url: string }> {
    const tenantId = await this.tenant(userId);
    if (!tenantId) throw new NotFoundException('Document not found');
    // Feature 79: attachment name, FILE_NOT_USABLE for quarantined/rejected.
    return serveDocumentDownload(this.prisma, this.supabase, {
      tenantId,
      userId,
      id,
      roles,
    });
  }

  /**
   * GET /documents/:id/access-logs — access telemetry for the document.
   *
   * The baseline database already owns `document_access_logs`; query that real,
   * tenant-scoped ledger after applying the document confidentiality gate.
   */
  async accessLogs(
    userId: string,
    id: string,
    roles?: readonly AppRole[],
  ): Promise<DocumentAccessLogDto[]> {
    const row = await this.ownedDoc(userId, id, roles);
    if (!row) throw new NotFoundException('Document not found');
    return listDocumentAccess(this.prisma, row.tenant_id, row.id);
  }

  /** PATCH /documents/:id — update the persistable metadata fields. */
  async update(
    userId: string,
    id: string,
    dto: UpdateDocumentDto,
    roles?: readonly AppRole[],
  ): Promise<DocumentDto> {
    const tenantId = await this.tenant(userId);
    if (!tenantId) throw new NotFoundException('Document not found');
    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.documents.findFirst({
        where: { id, tenant_id: tenantId, deleted_at: null },
        select: {
          id: true,
          access_level: true,
          uploaded_by: true,
          updated_at: true,
        },
      });
      if (!existing) throw new NotFoundException('Document not found');
      assertDocumentAccess(existing, roles, userId);

      const data: Record<string, unknown> = { updated_at: new Date() };
      if (dto.title !== undefined) data.title = dto.title;
      if (dto.description !== undefined) data.description = dto.description;
      if (dto.document_type !== undefined) data.category = dto.document_type;
      if (dto.access_level !== undefined) {
        data.access_level = dto.access_level;
      } else if (dto.is_public === true) {
        data.access_level = 'public';
      } else if (
        dto.is_public === false &&
        existing.access_level === 'public'
      ) {
        // `is_public` is a lossy compatibility projection. False may demote an
        // actually-public row, but must preserve every existing restricted tier.
        data.access_level = 'staff';
      }

      const changed = await tx.documents.updateMany({
        where: {
          id,
          tenant_id: tenantId,
          deleted_at: null,
          access_level: existing.access_level,
          updated_at: atTimestampVersion(existing.updated_at),
        },
        data,
      });
      if (changed.count !== 1) {
        throw new NotFoundException('Document changed; retry the request');
      }

      const row = await tx.documents.findFirst({
        where: { id, tenant_id: tenantId, deleted_at: null },
        select: DOCUMENT_SELECT,
      });
      if (!row) throw new NotFoundException('Document not found');
      return toDocumentDto(row);
    });
  }
}
