import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { FilesStorageService } from '../files/files-storage.service';
import { UpdateDocumentDto } from './dto/update-document.dto';
import { assertDocumentAccess } from './documents-access';
import { assertDocumentSchoolScope } from './document-school-scope.helper';
import { updateDocumentMetadata } from './documents-update.helper';
import { DOCUMENT_READ_ROLES } from './documents-write.roles';
import type { AppRole } from '../auth/app-roles';
import {
  DOCUMENT_SELECT,
  toDocumentDto,
  type DocumentDto,
  type DocumentRow,
} from './documents.mapper';
import { documentDownloadUrl } from './document-download.helper';
import {
  listDocumentAccess,
  recordDocumentAccess,
  type DocumentAccessLogDto,
} from './document-access-log.helper';
import { listVisibleDocuments } from './documents-list.helper';
import type { ListDocumentsQueryDto } from './dto/list-documents-query.dto';
import type { DocumentListResponseDto } from './dto/document-response.dto';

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
    private readonly files: FilesStorageService,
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
      where: { id, tenant_id: tenantId, deleted_at: null },
      select: DOCUMENT_SELECT,
    });
    if (!row) return null;
    assertDocumentAccess(row, roles, userId);
    await assertDocumentSchoolScope(
      this.prisma,
      tenantId,
      userId,
      row,
      DOCUMENT_READ_ROLES,
      'read',
    );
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
   * SEC (PII): after the tenant+access check, INV-STORAGE-006 mints a
   * SHORT-LIVED signed URL only for the usable canonical record bound to this
   * document, or for a pre-lifecycle object of the retired writer's exact
   * shape. NOTE (owner infra): the `uploads` bucket must be PRIVATE for
   * signing to actually restrict the bytes — while public, old public URLs
   * still resolve.
   */
  async downloadUrl(
    userId: string,
    id: string,
    roles?: readonly AppRole[],
  ): Promise<{ url: string }> {
    const row = await this.ownedDoc(userId, id, roles);
    if (!row) throw new NotFoundException('Document not found');
    const sign = this.files.getSignedDownloadUrl.bind(this.files);
    const signed = await documentDownloadUrl(this.prisma, sign, row);
    await recordDocumentAccess(
      this.prisma,
      row.tenant_id,
      row.id,
      userId,
      'downloaded',
    );
    return { url: signed };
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
    return updateDocumentMetadata(
      this.prisma,
      tenantId,
      userId,
      id,
      dto,
      roles,
    );
  }
}
