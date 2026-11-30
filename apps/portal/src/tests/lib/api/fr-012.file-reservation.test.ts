/**
 * Feature 26 FR-012 (BP-FILE-TRANSFER-001) portal row test: bytes move only
 * to the exact one-purpose capability selected by the server reservation; the
 * client never chooses, sends back or keeps a bucket path or signed URL.
 */
import { describe, it, expect, beforeEach, vi } from 'vitest';

const mockPost = vi.fn();
vi.mock('@/lib/api/backendApi', () => ({
  backendApi: { post: (...args: unknown[]) => mockPost(...args) },
}));
// Upload mechanics only: the FR-007 V1 denial is proven in src/tests/ux-file-upload-denial.test.ts.
vi.mock('@/lib/files/portal-upload-gate', () => ({
  portalFileUploadsInBuild: () => true,
  assertPortalFileUploadsInBuild: () => undefined,
}));

import { uploadThroughReservation, fileContentPath } from '@/lib/api/file-reservation';

const INTENT = 'b7c1e9a2-3f4d-4e5f-8a6b-7c8d9e0f1a2b';
const SIGNED = 'https://xyz.supabase.co/storage/v1/object/upload/sign/uploads/t/doc.pdf?token=abc';
const SERVER_PATH = 't/document/2026/doc.pdf';

describe('FR-012 portal reservation upload', () => {
  const mockFetch = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubGlobal('fetch', mockFetch);
    Object.defineProperty(window.navigator, 'onLine', { value: true, configurable: true });
    mockFetch.mockResolvedValue({ ok: true, status: 200 });
    mockPost
      .mockResolvedValueOnce({
        data: { intentId: INTENT, uploadUrl: SIGNED, path: SERVER_PATH, expiresIn: 600 },
      })
      .mockResolvedValueOnce({
        data: {
          id: 'file-1',
          filename: 'doc.pdf',
          mimeType: 'application/pdf',
          fileSize: 4,
          category: 'document',
          path: SERVER_PATH,
          url: '',
          signedUrl: SIGNED,
        },
      });
  });

  it('reserves without a path, PUTs to the issued capability and confirms by intentId only', async () => {
    const file = new File(['%PDF'], 'doc.pdf', { type: 'application/pdf' });
    await uploadThroughReservation(file, { category: 'document', entityType: 'course', entityId: 'c-1' });

    const [reservePath, reserveBody] = mockPost.mock.calls[0];
    expect(reservePath).toBe('/files/upload-url');
    expect(reserveBody).not.toHaveProperty('path');

    expect(mockFetch).toHaveBeenCalledTimes(1);
    const [putUrl, init] = mockFetch.mock.calls[0];
    expect(putUrl).toBe(SIGNED);
    expect(init).toMatchObject({ method: 'PUT', credentials: 'omit', cache: 'no-store' });

    const [confirmPath, confirmBody] = mockPost.mock.calls[1];
    expect(confirmPath).toBe('/files/confirm');
    expect(confirmBody).toEqual({
      intentId: INTENT,
      category: 'document',
      entityType: 'course',
      entityId: 'c-1',
    });
    expect(JSON.stringify(confirmBody)).not.toContain(SERVER_PATH);
    expect(JSON.stringify(confirmBody)).not.toContain('token=');
  });

  it('returns only a non-authorizing reference: no path, url or signedUrl survives', async () => {
    const file = new File(['%PDF'], 'doc.pdf', { type: 'application/pdf' });
    const result = await uploadThroughReservation(file, { category: 'document' });
    expect(result).toEqual({
      id: 'file-1',
      fileName: 'doc.pdf',
      mimeType: 'application/pdf',
      fileSize: 4,
      category: 'document',
    });
    const serialized = JSON.stringify(result);
    expect(serialized).not.toContain(SERVER_PATH);
    expect(serialized).not.toContain('supabase.co');
  });

  it('does not confirm when the PUT to the capability fails', async () => {
    mockFetch.mockResolvedValueOnce({ ok: false, status: 403 });
    const file = new File(['%PDF'], 'doc.pdf', { type: 'application/pdf' });
    await expect(uploadThroughReservation(file, { category: 'document' })).rejects.toThrow('403');
    expect(mockPost).toHaveBeenCalledTimes(1);
  });

  it('refuses to start offline (nothing is queued for replay)', async () => {
    Object.defineProperty(window.navigator, 'onLine', { value: false, configurable: true });
    const file = new File(['%PDF'], 'doc.pdf', { type: 'application/pdf' });
    await expect(uploadThroughReservation(file, { category: 'document' })).rejects.toThrow('offline');
    expect(mockPost).not.toHaveBeenCalled();
    expect(mockFetch).not.toHaveBeenCalled();
  });

  it('reads go through the backend proxy path, never a stored URL', () => {
    expect(fileContentPath('file-1')).toBe('/files/file-1/content');
  });
});
