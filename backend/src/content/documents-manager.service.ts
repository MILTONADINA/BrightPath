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

/** TTL (seconds) for the per-request signed download URL (1 hour). */
const SIGNED_DOWNLOAD_TTL_SECONDS = 3600;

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
      where: { id, tenant_id: tenantId, deleted_at: null },
      select: DOCUMENT_SELECT,
    });
    if (!row) return null;
    // Attribute-level authz on top of the controller's READ_ROLES gate: a
    // 'confidential'/'admin_only' document is readable only by admin-tier roles
    // or the uploader — a broad read-role (TEACHER/LIBRARIAN/…) is not enough.
    // Throws a uniform NotFound, so denial is indistinguishable from absence.
    assertDocumentAccess(row, roles, userId);
    return row;
  }

  /** GET /documents/:id — the single document, mapped to the portal shape. */
  async getById(
    userId: string,
    id: string,
    roles?: readonly AppRole[],
  ): Promise<DocumentDto> {
    const row = await this.ownedDoc(userId, id, roles);
    if (!row) throw new NotFoundException('Document not found');
    return toDocumentDto(row);
  }

  /**
   * GET /documents/:id/download — a URL the client can fetch the bytes from.
   *
   * SEC (PII): the persisted `file_url` is a PERMANENT world-readable getPublicUrl
   * link (medical/ID/HR attachments). After the tenant+access check, derive the
   * object path and mint a SHORT-LIVED signed URL (mirrors files.service.ts);
   * return '' rather than leaking the public link if signing is unavailable.
   * NOTE (owner infra): the `uploads` bucket must be PRIVATE for signing to
   * actually restrict the bytes — while public, getPublicUrl paths still resolve.
   */
  async downloadUrl(
    userId: string,
    id: string,
    roles?: readonly AppRole[],
  ): Promise<{ url: string }> {
    const row = await this.ownedDoc(userId, id, roles);
    if (!row) throw new NotFoundException('Document not found');
    const signed = await this.signedUrlFor(row.file_url);
    return { url: signed ?? '' };
  }

  /**
   * Parse the storage bucket + object path out of a persisted public URL of the
   * form `<host>/storage/v1/object/public/<bucket>/<path>` (query stripped).
   * Returns null when the URL is not a recognisable Supabase storage link.
   */
  private deriveStoragePath(
    fileUrl: string,
  ): { bucket: string; path: string } | null {
    const marker = '/object/public/';
    const idx = fileUrl.indexOf(marker);
    if (idx === -1) return null;
    const rest = fileUrl.slice(idx + marker.length);
    const slash = rest.indexOf('/');
    if (slash === -1) return null;
    const bucket = rest.slice(0, slash);
    const path = decodeURIComponent(rest.slice(slash + 1).split('?')[0]);
    if (!bucket || !path) return null;
    return { bucket, path };
  }

  /** Mint a short-lived signed URL for the object behind a stored public URL. */
  private async signedUrlFor(fileUrl: string): Promise<string | null> {
    const parsed = this.deriveStoragePath(fileUrl);
    if (!parsed) return null;
    try {
      const { data, error } = await this.supabase
        .getClient()
        .storage.from(parsed.bucket)
        .createSignedUrl(parsed.path, SIGNED_DOWNLOAD_TTL_SECONDS);
      if (error || !data?.signedUrl) return null;
      return data.signedUrl;
    } catch {
      return null;
    }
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
    roles?: readonly AppRole[],
  ): Promise<DocumentAccessLogDto[]> {
    const row = await this.ownedDoc(userId, id, roles);
    if (!row) throw new NotFoundException('Document not found');
    return [];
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
    const existing = await this.prisma.documents.findFirst({
      where: { id, tenant_id: tenantId, deleted_at: null },
      select: { id: true, access_level: true, uploaded_by: true },
    });
    if (!existing) throw new NotFoundException('Document not found');
    // R68: gate the metadata write by the SAME per-document confidentiality tier
    // as the read path — WRITE_ROLES includes HOD/REGISTRAR (barred from reading
    // a confidential doc), so without this they could PATCH access_level:'public'
    // on a confidential doc then read the PII (a two-step boundary bypass).
    assertDocumentAccess(existing, roles, userId);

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
