/**
 * Tests for lib/api/documents.ts
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';

const mockGet = vi.fn();
const mockPost = vi.fn();
const mockPatch = vi.fn();
const mockDelete = vi.fn();

vi.mock('@/lib/api/backendApi', () => ({
  backendApi: {
    get: (...args: unknown[]) => mockGet(...args),
    post: (...args: unknown[]) => mockPost(...args),
    patch: (...args: unknown[]) => mockPatch(...args),
    delete: (...args: unknown[]) => mockDelete(...args),
  },
}));

import {
  uploadFileToStorage,
  uploadDocument,
  updateDocument,
  deleteDocument,
  fetchDocuments,
  fetchDocumentById,
  logDocumentAccess,
  downloadDocument,
  getDocumentAccessLogs,
  getDocumentFolders,
  DOCUMENTS_WRITE_AVAILABLE,
} from '@/lib/api/documents';

// An axios-shaped error carrying an HTTP status, as the backend client rejects with.
function httpError(status: number): Error & { response: { status: number } } {
  const err = new Error(`Request failed with status code ${status}`) as Error & {
    response: { status: number };
  };
  err.response = { status };
  return err;
}

const sampleDocument = {
  id: 'doc1',
  tenant_id: 't1',
  title: 'School Report',
  document_type: 'academic' as const,
  file_url: 'https://example.com/doc1.pdf',
  file_name: 'report.pdf',
  file_size: 204800,
  mime_type: 'application/pdf',
  is_public: false,
  uploaded_by: 'user1',
  access_level: 'staff' as const,
  version: 1,
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
};

// Minimal File mock for tests
function makeFile(name = 'test.pdf', type = 'application/pdf'): File {
  const blob = new Blob(['test content'], { type });
  return new File([blob], name, { type });
}

describe('api/documents', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGet.mockResolvedValue({ data: [] });
    mockPost.mockResolvedValue({ data: {} });
    mockPatch.mockResolvedValue({ data: {} });
    mockDelete.mockResolvedValue({});
  });

  // ---- Upload ----

  it('uploadFileToStorage calls POST /documents/upload-file and returns url', async () => {
    mockPost.mockResolvedValue({ data: { url: 'https://example.com/uploaded.pdf' } });
    const result = await uploadFileToStorage(makeFile());
    expect(mockPost).toHaveBeenCalledWith(
      '/documents/upload-file',
      expect.any(FormData),
      { headers: { 'Content-Type': 'multipart/form-data' } }
    );
    expect(result.url).toBe('https://example.com/uploaded.pdf');
    expect(result.error).toBeNull();
  });

  it('uploadFileToStorage returns error on failure', async () => {
    mockPost.mockRejectedValue(new Error('Upload failed'));
    const result = await uploadFileToStorage(makeFile());
    expect(result.url).toBe('');
    expect(result.error).toBeInstanceOf(Error);
    expect(result.error!.message).toBe('Upload failed');
  });

  it('uploadDocument calls POST /documents with FormData', async () => {
    mockPost.mockResolvedValue({ data: sampleDocument });
    const result = await uploadDocument({
      title: 'School Report',
      document_type: 'academic',
      file: makeFile('report.pdf'),
      is_public: false,
      access_level: 'staff',
    });
    expect(mockPost).toHaveBeenCalledWith(
      '/documents',
      expect.any(FormData),
      { headers: { 'Content-Type': 'multipart/form-data' } }
    );
    expect(result.id).toBe('doc1');
    expect(result.title).toBe('School Report');
  });

  // ---- Update / Delete ----

  it('updateDocument calls PATCH /documents/:id', async () => {
    mockPatch.mockResolvedValue({ data: { ...sampleDocument, title: 'Updated Report' } });
    const result = await updateDocument('doc1', { title: 'Updated Report' });
    expect(mockPatch).toHaveBeenCalledWith('/documents/doc1', { title: 'Updated Report' });
    expect(result.title).toBe('Updated Report');
  });

  it('deleteDocument calls DELETE /documents/:id', async () => {
    await deleteDocument('doc1');
    expect(mockDelete).toHaveBeenCalledWith('/documents/doc1');
  });

  // ---- Fetch ----

  it('fetchDocuments calls GET /documents with empty params', async () => {
    mockGet.mockResolvedValue({ data: [sampleDocument] });
    const result = await fetchDocuments();
    expect(mockGet).toHaveBeenCalledWith('/documents', { params: {} });
    expect(result).toHaveLength(1);
    expect(result[0].title).toBe('School Report');
  });

  it('fetchDocuments passes filters to GET /documents', async () => {
    mockGet.mockResolvedValue({ data: [] });
    await fetchDocuments({
      documentType: 'academic',
      folder: 'reports',
      search: 'annual',
    });
    expect(mockGet).toHaveBeenCalledWith('/documents', {
      params: { documentType: 'academic', folder: 'reports', search: 'annual' },
    });
  });

  it('fetchDocumentById calls GET /documents/:id', async () => {
    mockGet.mockResolvedValue({ data: sampleDocument });
    const result = await fetchDocumentById('doc1');
    expect(mockGet).toHaveBeenCalledWith('/documents/doc1');
    expect(result.id).toBe('doc1');
    expect(result.mime_type).toBe('application/pdf');
  });

  // ---- Access / Download ----

  it('logDocumentAccess is a gated no-op (no documents audit table yet)', async () => {
    // Access logging is best-effort telemetry and the backend has no documents
    // audit controller/table yet (audit wave C), so this resolves without
    // firing a guaranteed-404 POST. Restore the assertion when the table lands.
    await expect(logDocumentAccess('doc1', 'user1', 'downloaded')).resolves.toBeUndefined();
    expect(mockPost).not.toHaveBeenCalled();
  });

  it('downloadDocument calls GET /documents/:id/download and returns url', async () => {
    mockGet.mockResolvedValue({ data: { url: 'https://example.com/doc1-download.pdf' } });
    const url = await downloadDocument('doc1');
    expect(mockGet).toHaveBeenCalledWith('/documents/doc1/download');
    expect(url).toBe('https://example.com/doc1-download.pdf');
  });

  it('getDocumentAccessLogs calls GET /documents/:id/access-logs', async () => {
    mockGet.mockResolvedValue({
      data: [{ id: 'log1', document_id: 'doc1', user_id: 'user1', action: 'viewed' }],
    });
    const result = await getDocumentAccessLogs('doc1');
    expect(mockGet).toHaveBeenCalledWith('/documents/doc1/access-logs');
    expect(result).toHaveLength(1);
    expect(result[0].action).toBe('viewed');
  });

  // ---- Folders ----

  it('getDocumentFolders calls GET /documents/folders', async () => {
    mockGet.mockResolvedValue({ data: ['reports', 'invoices', 'policies'] });
    const result = await getDocumentFolders('org1');
    expect(mockGet).toHaveBeenCalledWith('/documents/folders', {
      params: { organizationId: 'org1' },
    });
    expect(result).toHaveLength(3);
    expect(result[0]).toBe('reports');
  });

  it('getDocumentFolders works without organizationId', async () => {
    mockGet.mockResolvedValue({ data: ['general'] });
    const result = await getDocumentFolders();
    expect(mockGet).toHaveBeenCalledWith('/documents/folders', {
      params: { organizationId: undefined },
    });
    expect(result).toHaveLength(1);
  });

  // ---- Graceful 404 degradation (R22-03) ----
  // The Document-Manager backend CRUD is unbuilt (only DELETE :id exists), so the
  // read endpoints 404. The reads must NOT throw on 404 — they degrade to empty so
  // DocumentManager renders its honest empty state instead of a hard "Failed to
  // load" error screen. A real failure (5xx/network) must still propagate.
  describe('graceful 404 degradation (unbuilt backend)', () => {
    it('fetchDocuments returns [] when GET /documents 404s', async () => {
      mockGet.mockRejectedValueOnce(httpError(404));
      const result = await fetchDocuments();
      expect(result).toEqual([]);
    });

    it('getDocumentFolders returns [] when GET /documents/folders 404s', async () => {
      mockGet.mockRejectedValueOnce(httpError(404));
      const result = await getDocumentFolders('org1');
      expect(result).toEqual([]);
    });

    it('falls back to [] when GET /documents returns null data', async () => {
      mockGet.mockResolvedValueOnce({ data: null });
      const result = await fetchDocuments();
      expect(result).toEqual([]);
    });

    it('fetchDocuments RE-THROWS a real 500 so genuine errors still surface', async () => {
      mockGet.mockRejectedValueOnce(httpError(500));
      await expect(fetchDocuments()).rejects.toThrow();
    });

    it('getDocumentFolders RE-THROWS a real 500 so genuine errors still surface', async () => {
      mockGet.mockRejectedValueOnce(httpError(500));
      await expect(getDocumentFolders()).rejects.toThrow();
    });

    it('fetchDocuments RE-THROWS a bare network error (no response) so it still surfaces', async () => {
      mockGet.mockRejectedValueOnce(new Error('Network Error'));
      await expect(fetchDocuments()).rejects.toThrow();
    });
  });

  // ---- Dead write-path guard (R22-03) ----
  // No POST /documents or /documents/upload-file handler exists; the dashboard
  // disables the Upload control via this flag rather than firing a request that
  // always 404s. Keep false until the backend write routes land.
  it('DOCUMENTS_WRITE_AVAILABLE is false while the backend write CRUD is absent', () => {
    expect(DOCUMENTS_WRITE_AVAILABLE).toBe(false);
  });
});
