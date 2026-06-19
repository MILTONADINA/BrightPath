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
  uploadFile,
  deleteFile,
  downloadFile,
  getPublicUrl,
  listFiles,
  createSignedUrl,
} from '@/lib/api/storage';

describe('api/storage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGet.mockResolvedValue({ data: {} });
    mockPost.mockResolvedValue({ data: {} });
    mockDelete.mockResolvedValue({});
  });

  // ---- uploadFile ----

  it('uploadFile calls POST /storage/upload with FormData containing file, bucket, path', async () => {
    mockPost.mockResolvedValue({ data: { publicUrl: 'https://cdn.example.com/img.png', path: 'uploads/img.png' } });

    const file = new File(['content'], 'test.png', { type: 'image/png' });
    const result = await uploadFile(file, 'documents', 'uploads/img.png');

    expect(mockPost).toHaveBeenCalledWith(
      '/storage/upload',
      expect.any(FormData),
      { headers: { 'Content-Type': 'multipart/form-data' } }
    );
    expect(result.publicUrl).toBe('https://cdn.example.com/img.png');
    expect(result.path).toBe('uploads/img.png');
  });

  it('uploadFile includes correct FormData fields', async () => {
    mockPost.mockResolvedValue({ data: { publicUrl: 'https://cdn.example.com/doc.pdf', path: 'docs/doc.pdf' } });
    const file = new File(['data'], 'doc.pdf', { type: 'application/pdf' });
    await uploadFile(file, 'reports', 'docs/doc.pdf');

    const formData: FormData = mockPost.mock.calls[0][1] as FormData;
    expect(formData.get('bucket')).toBe('reports');
    expect(formData.get('path')).toBe('docs/doc.pdf');
    expect(formData.get('file')).toBe(file);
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
    const result = await downloadFile('images', 'photos/img.png');
    expect(mockGet).toHaveBeenCalledWith('/storage/download', {
      params: { bucket: 'images', path: 'photos/img.png' },
      responseType: 'blob',
    });
    expect(result).toBe(blob);
  });

  // ---- getPublicUrl ----

  it('getPublicUrl calls GET /storage/public-url and returns the url string', async () => {
    mockGet.mockResolvedValue({ data: { publicUrl: 'https://cdn.example.com/file.pdf' } });
    const result = await getPublicUrl('reports', 'annual/report.pdf');
    expect(mockGet).toHaveBeenCalledWith('/storage/public-url', {
      params: { bucket: 'reports', path: 'annual/report.pdf' },
    });
    expect(result).toBe('https://cdn.example.com/file.pdf');
  });

  // ---- listFiles ----

  it('listFiles calls GET /storage/list with bucket and path params', async () => {
    const files = [{ name: 'img1.png', id: 'f1' }, { name: 'img2.png', id: 'f2' }];
    mockGet.mockResolvedValue({ data: files });
    const result = await listFiles('images', 'gallery/');
    expect(mockGet).toHaveBeenCalledWith('/storage/list', {
      params: { bucket: 'images', path: 'gallery/' },
    });
    expect(result).toHaveLength(2);
    expect(result[0].name).toBe('img1.png');
  });

  // ---- createSignedUrl ----

  it('createSignedUrl calls POST /storage/signed-url and returns the url string', async () => {
    mockPost.mockResolvedValue({ data: { signedUrl: 'https://cdn.example.com/signed/file.pdf?token=abc' } });
    const result = await createSignedUrl('private', 'docs/secret.pdf', 7200);
    expect(mockPost).toHaveBeenCalledWith('/storage/signed-url', {
      bucket: 'private',
      path: 'docs/secret.pdf',
      expiresIn: 7200,
    });
    expect(result).toBe('https://cdn.example.com/signed/file.pdf?token=abc');
  });

  it('createSignedUrl uses default expiresIn of 3600', async () => {
    mockPost.mockResolvedValue({ data: { signedUrl: 'https://cdn.example.com/signed/file.pdf?token=xyz' } });
    await createSignedUrl('private', 'docs/file.pdf');
    expect(mockPost).toHaveBeenCalledWith('/storage/signed-url', expect.objectContaining({ expiresIn: 3600 }));
  });
});
