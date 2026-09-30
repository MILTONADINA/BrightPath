/**
 * Tests for lib/storage/storageService.ts
 * The 3-step upload flow: requestUploadUrl → putFileToPresignedUrl → confirmUpload
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';

const mockPost = vi.fn();
const mockGet = vi.fn();
const mockDelete = vi.fn();

vi.mock('@/lib/backend-api', () => ({
  backendApi: {
    post: (...args: unknown[]) => mockPost(...args),
    get: (...args: unknown[]) => mockGet(...args),
    delete: (...args: unknown[]) => mockDelete(...args),
  },
}));

// Mock fetch for putFileToPresignedUrl
const mockFetch = vi.fn();
global.fetch = mockFetch;

import {
  requestUploadUrl,
  putFileToPresignedUrl,
  confirmUpload,
  uploadFile,
  getFile,
  deleteFile,
  type FileRecord,
  type UploadUrlResponse,
} from '@/lib/storage/storageService';

const FAKE_UPLOAD_URL_RESPONSE: UploadUrlResponse = {
  reservationId: 'a1b2c3d4-e5f6-4890-abcd-ef1234567890',
  uploadUrl: 'https://storage.example.com/presigned-url',
  expiresIn: 3600,
};

const FAKE_FILE_RECORD: FileRecord = {
  id: 'file-1',
  path: 'uploads/doc.pdf',
  category: 'document',
  fileName: 'doc.pdf',
  mimeType: 'application/pdf',
  fileSize: 2048,
  tenantId: 'tenant-1',
  uploadedBy: 'user-1',
  createdAt: '2025-01-01T00:00:00Z',
};

function makeFile(name = 'doc.pdf', type = 'application/pdf', size = 2048): File {
  const content = 'x'.repeat(size);
  return new File([content], name, { type });
}

describe('requestUploadUrl', () => {
  beforeEach(() => vi.clearAllMocks());

  it('posts file metadata to /files/upload-url', async () => {
    mockPost.mockResolvedValue({ data: FAKE_UPLOAD_URL_RESPONSE });
    const file = makeFile();
    const result = await requestUploadUrl(file, 'document');
    expect(mockPost).toHaveBeenCalledWith('/files/upload-url', {
      filename: 'doc.pdf',
      mimeType: 'application/pdf',
      fileSize: 2048,
      category: 'document',
    });
    expect(result).toEqual(FAKE_UPLOAD_URL_RESPONSE);
  });

  it('includes the correct category', async () => {
    mockPost.mockResolvedValue({ data: FAKE_UPLOAD_URL_RESPONSE });
    await requestUploadUrl(makeFile(), 'avatar');
    expect(mockPost.mock.calls[0][1].category).toBe('avatar');
  });
});

describe('putFileToPresignedUrl', () => {
  beforeEach(() => vi.clearAllMocks());

  it('PUTs the file binary to the presigned URL', async () => {
    mockFetch.mockResolvedValue({ ok: true, status: 200, statusText: 'OK' });
    const file = makeFile();
    await putFileToPresignedUrl('https://storage.example.com/url', file);
    expect(mockFetch).toHaveBeenCalledWith(
      'https://storage.example.com/url',
      expect.objectContaining({ method: 'PUT', body: file }),
    );
  });

  it('sets Content-Type header to file mime type', async () => {
    mockFetch.mockResolvedValue({ ok: true, status: 200, statusText: 'OK' });
    const file = makeFile('img.png', 'image/png');
    await putFileToPresignedUrl('https://example.com/url', file);
    const opts = mockFetch.mock.calls[0][1];
    expect(opts.headers['Content-Type']).toBe('image/png');
  });

  it('throws on non-ok response', async () => {
    mockFetch.mockResolvedValue({ ok: false, status: 403, statusText: 'Forbidden' });
    const file = makeFile();
    await expect(putFileToPresignedUrl('https://example.com/url', file)).rejects.toThrow('403');
  });
});

describe('confirmUpload', () => {
  beforeEach(() => vi.clearAllMocks());

  it('posts to /files/confirm with the opaque reservationId and category — never a path (INV-STORAGE-005)', async () => {
    mockPost.mockResolvedValue({ data: FAKE_FILE_RECORD });
    const result = await confirmUpload(FAKE_UPLOAD_URL_RESPONSE.reservationId, 'document');
    expect(mockPost).toHaveBeenCalledWith('/files/confirm', {
      reservationId: FAKE_UPLOAD_URL_RESPONSE.reservationId,
      category: 'document',
      entityType: undefined,
      entityId: undefined,
    });
    expect(mockPost.mock.calls[0][1]).not.toHaveProperty('path');
    expect(result).toEqual(FAKE_FILE_RECORD);
  });

  it('passes entityType and entityId when provided', async () => {
    mockPost.mockResolvedValue({ data: FAKE_FILE_RECORD });
    await confirmUpload(FAKE_UPLOAD_URL_RESPONSE.reservationId, 'document', 'course', 'course-42');
    const body = mockPost.mock.calls[0][1];
    expect(body.entityType).toBe('course');
    expect(body.entityId).toBe('course-42');
  });
});

describe('uploadFile (end-to-end wrapper)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockPost
      .mockResolvedValueOnce({ data: FAKE_UPLOAD_URL_RESPONSE }) // requestUploadUrl
      .mockResolvedValueOnce({ data: FAKE_FILE_RECORD }); // confirmUpload
    mockFetch.mockResolvedValue({ ok: true, status: 200, statusText: 'OK' });
  });

  it('orchestrates the 3-step flow and returns FileRecord', async () => {
    const file = makeFile();
    const result = await uploadFile(file, 'document', 'course', 'c-1');
    expect(result).toEqual(FAKE_FILE_RECORD);
    expect(mockPost).toHaveBeenCalledTimes(2);
    expect(mockFetch).toHaveBeenCalledTimes(1);
  });

  it('uses the presigned URL from step 1 in the PUT call', async () => {
    const file = makeFile();
    await uploadFile(file, 'document');
    expect(mockFetch.mock.calls[0][0]).toBe(FAKE_UPLOAD_URL_RESPONSE.uploadUrl);
  });

  it('confirms with the reservationId from step 1 and never a provider path', async () => {
    const file = makeFile();
    await uploadFile(file, 'document');
    const confirmBody = mockPost.mock.calls[1][1];
    expect(confirmBody.reservationId).toBe(FAKE_UPLOAD_URL_RESPONSE.reservationId);
    expect(confirmBody).not.toHaveProperty('path');
  });

  it('passes entityType and entityId to confirmUpload', async () => {
    const file = makeFile();
    await uploadFile(file, 'assignment', 'homework', 'hw-99');
    const confirmBody = mockPost.mock.calls[1][1];
    expect(confirmBody.entityType).toBe('homework');
    expect(confirmBody.entityId).toBe('hw-99');
  });
});

describe('getFile', () => {
  beforeEach(() => vi.clearAllMocks());

  it('fetches file metadata by ID', async () => {
    mockGet.mockResolvedValue({ data: FAKE_FILE_RECORD });
    const result = await getFile('file-1');
    expect(mockGet).toHaveBeenCalledWith('/files/file-1');
    expect(result).toEqual(FAKE_FILE_RECORD);
  });
});

describe('deleteFile', () => {
  beforeEach(() => vi.clearAllMocks());

  it('calls DELETE /files/:id', async () => {
    mockDelete.mockResolvedValue({});
    await deleteFile('file-1');
    expect(mockDelete).toHaveBeenCalledWith('/files/file-1');
  });

  it('propagates errors', async () => {
    mockDelete.mockRejectedValue(new Error('Forbidden'));
    await expect(deleteFile('file-1')).rejects.toThrow('Forbidden');
  });
});
