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
  attachWhenReady,
  isFileNotReadyError,
  FileNotReadyError,
  ATTACH_READY_DELAYS_MS,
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

  // INV-STORAGE-007: the name is display metadata the backend normalizes; the
  // portal must send the file's own name, never a rewritten one.
  it.each(['Essay (1).pdf', "John's essay.docx", 'Résumé.pdf', 'Q&A notes.pdf', 'ጽሑፍ.pdf'])(
    'sends the everyday name %s unaltered',
    async (name) => {
      mockPost.mockResolvedValue({ data: FAKE_UPLOAD_URL_RESPONSE });
      await requestUploadUrl(makeFile(name), 'assignment');
      expect(mockPost).toHaveBeenCalledWith('/files/upload-url', {
        filename: name,
        mimeType: 'application/pdf',
        fileSize: 2048,
        category: 'assignment',
      });
    },
  );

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

describe('attachWhenReady (INV-STORAGE-006 inspection wait)', () => {
  const apiError = (status: number, code: string) =>
    Object.assign(new Error(code), {
      response: { status, data: { error: { code } } },
    });

  it('recognises only the typed FILE.NOT_READY 409', () => {
    expect(isFileNotReadyError(apiError(409, 'FILE.NOT_READY'))).toBe(true);
    expect(isFileNotReadyError(apiError(409, 'FILE.ALREADY_ATTACHED'))).toBe(false);
    expect(isFileNotReadyError(apiError(422, 'FILE.NOT_READY'))).toBe(false);
    expect(isFileNotReadyError(new Error('network'))).toBe(false);
    expect(isFileNotReadyError(null)).toBe(false);
  });

  it('returns the first success without waiting', async () => {
    const wait = vi.fn(async () => undefined);
    await expect(attachWhenReady(async () => 'ok', [5], wait)).resolves.toBe('ok');
    expect(wait).not.toHaveBeenCalled();
  });

  it('retries FILE.NOT_READY on the given backoff, then resolves', async () => {
    const wait = vi.fn(async (_ms: number) => undefined);
    let calls = 0;
    const result = await attachWhenReady(
      async () => {
        calls += 1;
        if (calls < 3) throw apiError(409, 'FILE.NOT_READY');
        return 'attached';
      },
      [10, 20, 30],
      wait,
    );
    expect(result).toBe('attached');
    expect(wait.mock.calls.map(([ms]) => ms)).toEqual([10, 20]);
  });

  it('gives up with FileNotReadyError after the bounded wait', async () => {
    const wait = vi.fn(async () => undefined);
    const attach = vi.fn(async () => {
      throw apiError(409, 'FILE.NOT_READY');
    });
    await expect(attachWhenReady(attach, [1, 1], wait)).rejects.toBeInstanceOf(
      FileNotReadyError,
    );
    expect(attach).toHaveBeenCalledTimes(3);
  });

  it('surfaces every other failure immediately', async () => {
    for (const failure of [
      apiError(422, 'FILE.REJECTED'),
      apiError(409, 'FILE.ALREADY_ATTACHED'),
      apiError(404, 'FILE.NOT_FOUND'),
      new Error('network down'),
    ]) {
      const attach = vi.fn(async () => {
        throw failure;
      });
      await expect(attachWhenReady(attach, [1], vi.fn())).rejects.toBe(failure);
      expect(attach).toHaveBeenCalledTimes(1);
    }
  });

  it('bounds the default wait to a short, finite schedule', () => {
    expect(ATTACH_READY_DELAYS_MS.length).toBeGreaterThan(0);
    expect(ATTACH_READY_DELAYS_MS.reduce((a, b) => a + b, 0)).toBeLessThanOrEqual(30_000);
  });
});
