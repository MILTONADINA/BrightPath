/**
 * documents.mapper — translates a `documents` table row into the exact shape
 * the portal Document-Manager consumes (apps/portal/src/lib/api/documents.ts).
 *
 * The portal `Document` interface carries fields the `documents` table does not
 * have a column for (organization_id, folder, tags, version, parent_document_id).
 * Those are surfaced as honest defaults (null / [] / 1) rather than fabricated
 * values, and the two column names that differ (category → document_type,
 * file_type → mime_type) are mapped here so callers never leak DB shape.
 */

/** The subset of `documents` columns the mapper reads. */
export interface DocumentRow {
  id: string;
  tenant_id: string;
  title: string;
  description: string | null;
  file_name: string;
  file_url: string;
  file_size: bigint | number;
  file_type: string;
  category: string;
  uploaded_by: string;
  access_level: string | null;
  related_entity_type: string | null;
  related_entity_id: string | null;
  created_at: Date;
  updated_at: Date;
}

/** The portal-facing Document DTO (mirrors documents.ts `Document`). */
export interface DocumentDto {
  id: string;
  tenant_id: string;
  organization_id: string | null;
  title: string;
  description: string | null;
  document_type: string;
  file_url: string;
  file_name: string;
  file_size: number;
  mime_type: string;
  folder: string | null;
  tags: string[];
  is_public: boolean;
  uploaded_by: string;
  access_level: string;
  related_entity_type: string | null;
  related_entity_id: string | null;
  version: number;
  parent_document_id: string | null;
  created_at: string;
  updated_at: string;
}

/** Map a persisted row to the portal Document contract. */
export function toDocumentDto(row: DocumentRow): DocumentDto {
  const accessLevel = row.access_level ?? 'staff';
  return {
    id: row.id,
    tenant_id: row.tenant_id,
    // No organization_id column on `documents` — surfaced as null.
    organization_id: null,
    title: row.title,
    description: row.description ?? null,
    document_type: row.category,
    // SEC (PII): NEVER surface the persisted `row.file_url` here — it is a
    // PERMANENT, world-readable getPublicUrl link to medical/ID/HR bytes, and
    // possession of it alone reads confidential content with no auth. The DTO
    // therefore carries an empty placeholder; `GET /documents/:id/download`
    // (documents-manager.service.ts) is the AUTHORITATIVE way to fetch bytes —
    // it mints a short-lived, tenant-guarded signed URL per request.
    file_url: '',
    file_name: row.file_name,
    file_size: Number(row.file_size),
    mime_type: row.file_type,
    // No folder / tags columns — honest empty defaults.
    folder: null,
    tags: [],
    is_public: accessLevel === 'public',
    uploaded_by: row.uploaded_by,
    access_level: accessLevel,
    related_entity_type: row.related_entity_type ?? null,
    related_entity_id: row.related_entity_id ?? null,
    // No version / parent_document_id columns — first-version default.
    version: 1,
    parent_document_id: null,
    created_at: row.created_at.toISOString(),
    updated_at: row.updated_at.toISOString(),
  };
}

/** Columns selected for a DocumentRow (shared by the read/update services). */
export const DOCUMENT_SELECT = {
  id: true,
  tenant_id: true,
  title: true,
  description: true,
  file_name: true,
  file_url: true,
  file_size: true,
  file_type: true,
  category: true,
  uploaded_by: true,
  access_level: true,
  related_entity_type: true,
  related_entity_id: true,
  created_at: true,
  updated_at: true,
} as const;
