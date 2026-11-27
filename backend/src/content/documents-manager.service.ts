import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseService } from '../supabase/supabase.service';
import { UpdateDocumentDto } from './dto/update-document.dto';
import {
  assertDocumentAccess,
  documentSchoolScopeWhere,
} from './documents-access';
import type { AppRole } from '../auth/app-roles';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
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
import { updateDocumentMetadata } from './documents-update.helper';

export type { DocumentAccessLogDto } from './document-access-log.helper';

/**
 * DocumentsManagerService — tenant- and school-scoped (INV-TENANCY-013) reads and metadata updates for the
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
    scope?: ActorOrganizationScope,
  ): Promise<DocumentRow | null> {
    const tenantId = await this.tenant(userId);
    if (!tenantId) return null;
    const row = await this.prisma.documents.findFirst({
      where: {
        id,
        tenant_id: tenantId,
        ...LIVE_USABLE_DOCUMENT,
        ...documentSchoolScopeWhere(scope, userId),
      },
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
    scope?: ActorOrganizationScope,
  ): Promise<DocumentListResponseDto> {
    const tenantId = await this.tenant(userId);
    if (!tenantId) throw new NotFoundException('Tenant not found');
    return listVisibleDocuments(
      this.prisma,
      tenantId,
      userId,
      roles,
      query,
      scope,
    );
  }

  /** GET /documents/:id — the single document, mapped to the portal shape. */
  async getById(
    userId: string,
    id: string,
    roles?: readonly AppRole[],
    scope?: ActorOrganizationScope,
  ): Promise<DocumentDto> {
    const row = await this.ownedDoc(userId, id, roles, scope);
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
    scope?: ActorOrganizationScope,
  ): Promise<{ url: string }> {
    const tenantId = await this.tenant(userId);
    if (!tenantId) throw new NotFoundException('Document not found');
    // Feature 79: attachment name, FILE_NOT_USABLE for quarantined/rejected.
    return serveDocumentDownload(this.prisma, this.supabase, {
      tenantId,
      userId,
      id,
      roles,
      scope,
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
    scope?: ActorOrganizationScope,
  ): Promise<DocumentAccessLogDto[]> {
    const row = await this.ownedDoc(userId, id, roles, scope);
    if (!row) throw new NotFoundException('Document not found');
    return listDocumentAccess(this.prisma, row.tenant_id, row.id);
  }

  /** PATCH /documents/:id — update the persistable metadata fields. */
  async update(
    userId: string,
    id: string,
    dto: UpdateDocumentDto,
    roles?: readonly AppRole[],
    scope?: ActorOrganizationScope,
  ): Promise<DocumentDto> {
    const tenantId = await this.tenant(userId);
    if (!tenantId) throw new NotFoundException('Document not found');
    return updateDocumentMetadata(this.prisma, {
      tenantId,
      userId,
      id,
      dto,
      roles,
      scope,
    });
  }
}
