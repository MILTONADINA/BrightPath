/**
 * Tests for lib/api/storage.ts
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';

const mockGet = vi.fn();
const mockPost = vi.fn();
const mockDelete = vi.fn();

vi.mock('@/lib/api/backendApi', () => ({
  backendApi: {
    get: (...args: unknown[]) => mockGet(...args),
    post: (...args: unknown[]) => mockPost(...args),
    delete: (...args: unknown[]) => mockDelete(...args),
  },
}));

import {
  deleteFile,
  downloadFile,
  listFiles,
  createSignedUrl,
} from '@/lib/api/storage';

// FR-007: these tests pin the upload mechanics for when a file profile is enabled.
// The V1 denial (uploads disabled, no bytes sent) is proven in
// src/tests/ux-file-upload-denial.test.ts. The gate is opened here only.
vi.mock('@/lib/files/portal-upload-gate', () => ({
  portalFileUploadsInBuild: () => true,
  assertPortalFileUploadsInBuild: () => undefined,
}));

describe('api/storage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGet.mockResolvedValue({ data: {} });
    mockPost.mockResolvedValue({ data: {} });
    mockDelete.mockResolvedValue({});
  });

  // ---- deleteFile ----

  it('deleteFile is a gated no-op and never calls the backend', async () => {
    // The backend manages files via the /files module (presigned URLs keyed by
    // UUID), not a generic bucket/path storage proxy, so the legacy
    // /storage/file DELETE would 404. Physical cleanup is handled server-side by
    // a GC job after soft-delete, so this best-effort client call is a no-op.
    await expect(deleteFile('documents', 'uploads/img.png')).resolves.toBeUndefined();
    expect(mockDelete).not.toHaveBeenCalled();
  });

  // ---- downloadFile ----

  it('downloadFile calls GET /storage/download with responseType blob', async () => {
    const blob = new Blob(['data'], { type: 'image/png' });
    mockGet.mockResolvedValue({ data: blob });
    const result = await downloadFile({ reservationId: 'reservation-1' });
    expect(mockGet).toHaveBeenCalledWith('/storage/download', {
      params: { reservationId: 'reservation-1' },
      responseType: 'blob',
    });
    expect(result).toBe(blob);
  });

  // ---- listFiles ----

  it('listFiles refuses generic discovery without requesting or returning bucket contents', async () => {
    const files = [{ name: 'img1.png', id: 'f1' }, { name: 'img2.png', id: 'f2' }];
    mockGet.mockResolvedValue({ data: files });
    await expect(listFiles('images', 'gallery/')).rejects.toThrow('Storage listing is not available.');
    expect(mockGet).not.toHaveBeenCalled();
    expect(mockPost).not.toHaveBeenCalled();
    expect(mockDelete).not.toHaveBeenCalled();
  });

  // ---- createSignedUrl ----

  it('createSignedUrl calls POST /storage/signed-url and returns the url string', async () => {
    mockPost.mockResolvedValue({ data: { signedUrl: 'https://cdn.example.com/signed/file.pdf?token=abc' } });
    const result = await createSignedUrl({ sharedResourceId: 'resource-1', fileIndex: 1 }, 120, 'view');
    expect(mockPost).toHaveBeenCalledWith('/storage/signed-url', {
      sharedResourceId: 'resource-1',
      fileIndex: 1,
      expiresIn: 120,
      purpose: 'view',
    });
    expect(result).toBe('https://cdn.example.com/signed/file.pdf?token=abc');
  });

  it('createSignedUrl defaults to a short-lived download', async () => {
    mockPost.mockResolvedValue({ data: { signedUrl: 'https://cdn.example.com/signed/file.pdf?token=xyz' } });
    await createSignedUrl({ reservationId: 'reservation-1' });
    expect(mockPost).toHaveBeenCalledWith('/storage/signed-url', { reservationId: 'reservation-1', expiresIn: 300, purpose: 'download' });
  });
});
