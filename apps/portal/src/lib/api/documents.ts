/**
 * Document Management API Service
 *
 * Handles file uploads, access control, and document management.
 * All endpoints are authenticated via JWT - tenant context is derived from token.
 */

import { backendApi } from './backendApi';
import { attachWhenReady, uploadFile } from '@/lib/storage/storageService';

/**
 * The Document-Manager write routes are live: upload-file, create, metadata
 * update and delete all have authenticated backend controllers.
 */
export const DOCUMENTS_WRITE_AVAILABLE = true;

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
  access_level:
    | 'public'
    | 'staff'
    | 'staff_only'
    | 'specific_users'
    | 'owner_only'
    | 'confidential'
    | 'admin_only';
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
  documentType?: Document['document_type'];
  relatedEntityType?: string;
  relatedEntityId?: string;
  search?: string;
  page?: number;
  limit?: number;
}

export interface DocumentListResponse {
  items: Document[];
  pageInfo: {
    page: number;
    limit: number;
    total: number;
    hasMore: boolean;
  };
}

// ============================================
// API Functions
// ============================================

/**
 * Upload a document (INV-STORAGE-006): the bytes go through the canonical
 * lifecycle (reserve → PUT → confirm, category `document`), then POST
 * /documents binds the opaque file id with the metadata once the backend
 * inspection made it usable (FILE.NOT_READY is retried on a bounded backoff).
 * No bytes reach a domain route and no provider path or URL is returned.
 */
export async function uploadDocument(
  input: UploadDocumentInput,
  _userId?: string
): Promise<Document> {
  const uploaded = await uploadFile(input.file, 'document');
  const body = {
    file_id: uploaded.id,
    title: input.title,
    description: input.description || undefined,
    document_type: input.document_type,
    folder: input.folder || undefined,
    tags: input.tags ? JSON.stringify(input.tags) : undefined,
    is_public: input.is_public !== undefined ? String(input.is_public) : undefined,
    access_level: input.access_level || undefined,
    related_entity_type: input.related_entity_type || undefined,
    related_entity_id: input.related_entity_id || undefined,
    organization_id: input.organization_id || undefined,
  };
  const { data } = await attachWhenReady(() => backendApi.post<Document>('/documents', body));
  return data;
}

/**
 * Update document metadata
 */
export async function updateDocument(id: string, input: UpdateDocumentInput): Promise<Document> {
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
): Promise<DocumentListResponse> {
  const { data } = await backendApi.get<DocumentListResponse>('/documents', {
    params,
  });
  if (
    !data ||
    !Array.isArray(data.items) ||
    typeof data.pageInfo !== 'object' ||
    data.pageInfo === null ||
    !Number.isInteger(data.pageInfo.page) ||
    data.pageInfo.page < 1 ||
    !Number.isInteger(data.pageInfo.limit) ||
    data.pageInfo.limit < 1 ||
    data.pageInfo.limit > 100 ||
    !Number.isInteger(data.pageInfo.total) ||
    data.pageInfo.total < 0 ||
    typeof data.pageInfo.hasMore !== 'boolean'
  ) {
    throw new Error('Invalid document list response');
  }
  return data;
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
 * Compatibility no-op: there is no separate client POST contract. The live
 * detail/download/delete backend operations record their own access events in
 * `document_access_logs`, and GET /documents/:id/access-logs reads that ledger.
 * Parameters remain to preserve existing call sites without double-logging.
 */
export async function logDocumentAccess(
  _documentId: string,
  _userId: string,
  _action: DocumentAccessLog['action'],
  _ipAddress?: string
): Promise<void> {
  // Server-side document operations own logging; avoid a duplicate event.
  return;
}

/**
 * Download document (tracks access)
 */
export async function downloadDocument(id: string, _userId?: string): Promise<string> {
  const { data } = await backendApi.get<{ url: string }>(`/documents/${id}/download`);
  return data.url;
}

/**
 * Get document access logs
 */
export async function getDocumentAccessLogs(documentId: string): Promise<DocumentAccessLog[]> {
  const { data } = await backendApi.get<DocumentAccessLog[]>(
    `/documents/${documentId}/access-logs`
  );
  return data;
}
