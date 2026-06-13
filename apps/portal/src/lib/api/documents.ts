/**
 * Document Management API Service
 *
 * Handles file uploads, access control, and document management.
 * All endpoints are authenticated via JWT - tenant context is derived from token.
 */

import { backendApi } from './backendApi';

/**
 * The Document-Manager backend CRUD (controller, service, tables) is not yet
 * built — the only @Controller('documents') route in backend/src is
 * DELETE :id, so the read endpoints (GET /documents, GET /documents/folders)
 * 404. Reads therefore degrade gracefully: a 404 (feature unbuilt) returns an
 * empty result so the dashboard renders its honest empty state instead of a
 * hard "Failed to load" error screen (mirroring the sibling maintenance /
 * catering / stores dashboards). A real failure (5xx / network / 403) is
 * re-thrown so genuine errors still surface the error UI. Writes are gated
 * behind DOCUMENTS_WRITE_AVAILABLE so the Upload control is disabled honestly
 * until the backend lands. Flip the flag and drop the 404-swallow once the
 * routes ship.
 */
function is404(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    (error as { response?: { status?: number } }).response?.status === 404
  );
}

/**
 * GET that tolerates an unbuilt (404) read endpoint by returning a fallback,
 * but re-throws any real error (5xx / network / auth) so it still surfaces.
 */
async function safeReadGet<T>(url: string, fallback: T, config?: object): Promise<T> {
  try {
    const { data } = config
      ? await backendApi.get<T>(url, config)
      : await backendApi.get<T>(url);
    return (data ?? fallback) as T;
  } catch (error) {
    if (is404(error)) return fallback;
    throw error;
  }
}

/**
 * Whether the Document-Manager write backend (POST /documents,
 * POST /documents/upload-file) exists. Currently false — the backend only
 * implements DELETE :id — so the UI disables the Upload control rather than
 * firing a request that always 404s. Flip to true once the routes ship.
 */
export const DOCUMENTS_WRITE_AVAILABLE = false;

// ============================================
// Types
// ============================================

export interface Document {
  id: string;
  tenant_id: string;
  organization_id?: string | null;
  title: string;
  description?: string | null;
  document_type: 'academic' | 'administrative' | 'financial' | 'medical' | 'other';
  file_url: string;
  file_name: string;
  file_size: number;
  mime_type: string;
  folder?: string | null;
  tags?: string[];
  is_public: boolean;
  uploaded_by: string;
  access_level: 'public' | 'staff' | 'specific_users' | 'owner_only';
  related_entity_type?: string | null;
  related_entity_id?: string | null;
  version: number;
  parent_document_id?: string | null;
  created_at: string;
  updated_at: string;
}

export interface DocumentAccessLog {
  id: string;
  document_id: string;
  user_id: string;
  action: 'viewed' | 'downloaded' | 'shared' | 'deleted';
  ip_address?: string | null;
  created_at: string;
}

export interface UploadDocumentInput {
  title: string;
  description?: string;
  document_type: Document['document_type'];
  file: File;
  folder?: string;
  tags?: string[];
  is_public?: boolean;
  access_level?: Document['access_level'];
  related_entity_type?: string;
  related_entity_id?: string;
  organization_id?: string;
}

export interface UpdateDocumentInput {
  title?: string;
  description?: string;
  document_type?: Document['document_type'];
  folder?: string;
  tags?: string[];
  is_public?: boolean;
  access_level?: Document['access_level'];
}

export interface DocumentListParams {
  organizationId?: string;
  documentType?: Document['document_type'];
  folder?: string;
  relatedEntityType?: string;
  relatedEntityId?: string;
  search?: string;
  tags?: string[];
  limit?: number;
  offset?: number;
}

// ============================================
// API Functions
// ============================================

/**
 * Upload file to storage
 */
export async function uploadFileToStorage(
  file: File,
  _path?: string
): Promise<{ url: string; error: Error | null }> {
  try {
    const formData = new FormData();
    formData.append('file', file);
    const { data } = await backendApi.post<{ url: string }>('/documents/upload-file', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return { url: data.url, error: null };
  } catch (error) {
    return { url: '', error: error as Error };
  }
}

/**
 * Upload document with metadata
 */
export async function uploadDocument(
  input: UploadDocumentInput,
  _userId?: string
): Promise<Document> {
  const formData = new FormData();
  formData.append('file', input.file);
  formData.append('title', input.title);
  if (input.description) formData.append('description', input.description);
  formData.append('document_type', input.document_type);
  if (input.folder) formData.append('folder', input.folder);
  if (input.tags) formData.append('tags', JSON.stringify(input.tags));
  if (input.is_public !== undefined) formData.append('is_public', String(input.is_public));
  if (input.access_level) formData.append('access_level', input.access_level);
  if (input.related_entity_type) formData.append('related_entity_type', input.related_entity_type);
  if (input.related_entity_id) formData.append('related_entity_id', input.related_entity_id);
  if (input.organization_id) formData.append('organization_id', input.organization_id);

  const { data } = await backendApi.post<Document>('/documents', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return data;
}

/**
 * Update document metadata
 */
export async function updateDocument(
  id: string,
  input: UpdateDocumentInput
): Promise<Document> {
  const { data } = await backendApi.patch<Document>(`/documents/${id}`, input);
  return data;
}

/**
 * Delete document
 */
export async function deleteDocument(id: string, _userId?: string): Promise<void> {
  await backendApi.delete(`/documents/${id}`);
}

/**
 * Fetch documents with filters
 */
export async function fetchDocuments(
  params: DocumentListParams = {}
): Promise<Document[]> {
  // Degrades to [] on a 404 (backend CRUD unbuilt) so the dashboard shows its
  // empty state; a real 5xx/network error still propagates to the error UI.
  return safeReadGet<Document[]>('/documents', [], { params });
}

/**
 * Fetch document by ID
 */
export async function fetchDocumentById(id: string): Promise<Document> {
  const { data } = await backendApi.get<Document>(`/documents/${id}`);
  return data;
}

/**
 * Log document access.
 *
 * GATED (audit wave C): the backend has no documents controller / audit table,
 * so this access-telemetry POST 404s and would surface as a console error on
 * every view/download. Access logging is best-effort telemetry — not a UX
 * blocker — so we no-op here until a documents audit table exists. The
 * parameters are kept to preserve the call-site contract.
 */
export async function logDocumentAccess(
  _documentId: string,
  _userId: string,
  _action: DocumentAccessLog['action'],
  _ipAddress?: string
): Promise<void> {
  // Intentionally no network call: endpoint does not exist yet (see audit C).
  return;
}

/**
 * Download document (tracks access)
 */
export async function downloadDocument(
  id: string,
  _userId?: string
): Promise<string> {
  const { data } = await backendApi.get<{ url: string }>(`/documents/${id}/download`);
  return data.url;
}

/**
 * Get document access logs
 */
export async function getDocumentAccessLogs(
  documentId: string
): Promise<DocumentAccessLog[]> {
  const { data } = await backendApi.get<DocumentAccessLog[]>(
    `/documents/${documentId}/access-logs`
  );
  return data;
}

/**
 * Get folders list
 */
export async function getDocumentFolders(
  organizationId?: string
): Promise<string[]> {
  // Degrades to [] on a 404 (backend CRUD unbuilt) so the folder filter renders
  // empty; a real 5xx/network error still propagates to the error UI.
  return safeReadGet<string[]>('/documents/folders', [], {
    params: { organizationId },
  });
}
