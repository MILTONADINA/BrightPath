/**
 * Document Management API Service
 *
 * Handles file uploads, access control, and document management.
 * All endpoints are authenticated via JWT - tenant context is derived from token.
 */

import { backendApi } from './backendApi';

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
  /** Feature 79 FR-004: client transport only, never sent as a form field. */
  transport?: UploadTransport;
}

export interface UploadTransport {
  /** Upload progress, 0-100. */
  onProgress?: (percent: number) => void;
  /** Cancels the in-flight upload. */
  signal?: AbortSignal;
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
    signal: input.transport?.signal,
    onUploadProgress: (event) => {
      if (!input.transport?.onProgress || !event.total) return;
      input.transport.onProgress(Math.min(100, Math.round((event.loaded * 100) / event.total)));
    },
  });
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
