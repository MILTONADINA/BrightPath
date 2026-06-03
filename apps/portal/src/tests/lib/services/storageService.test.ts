/**
 * Tests for lib/services/storageService.ts
 * This module re-exports from lib/storage/storageService and adds uploadCourseMaterial.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';

const mockUploadFile = vi.fn();

vi.mock('@/lib/storage/storageService', () => ({
  uploadFile: (...args: unknown[]) => mockUploadFile(...args),
  requestUploadUrl: vi.fn(),
  putFileToPresignedUrl: vi.fn(),
  confirmUpload: vi.fn(),
  getFile: vi.fn(),
  deleteFile: vi.fn(),
}));

import {
  uploadCourseMaterial,
  uploadFile,
  requestUploadUrl,
  putFileToPresignedUrl,
  confirmUpload,
  getFile,
  deleteFile,
} from '@/lib/services/storageService';

describe('storageService (services re-export)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('re-exports uploadFile from storage/storageService', () => {
    expect(typeof uploadFile).toBe('function');
  });

  it('re-exports requestUploadUrl', () => {
    expect(typeof requestUploadUrl).toBe('function');
  });

  it('re-exports putFileToPresignedUrl', () => {
    expect(typeof putFileToPresignedUrl).toBe('function');
  });

  it('re-exports confirmUpload', () => {
    expect(typeof confirmUpload).toBe('function');
  });

  it('re-exports getFile', () => {
    expect(typeof getFile).toBe('function');
  });

  it('re-exports deleteFile', () => {
    expect(typeof deleteFile).toBe('function');
  });

  describe('uploadCourseMaterial', () => {
    it('calls uploadFile with document category and course entity type', async () => {
      const fakeRecord = {
        id: 'file-1',
        path: 'uploads/course/doc.pdf',
        fileName: 'doc.pdf',
        category: 'document',
        mimeType: 'application/pdf',
        fileSize: 1024,
        tenantId: 'tid',
        uploadedBy: 'user-1',
        createdAt: '2025-01-01',
      };
      mockUploadFile.mockResolvedValue(fakeRecord);

      const file = new File(['content'], 'doc.pdf', { type: 'application/pdf' });
      const result = await uploadCourseMaterial('tenant-1', file);

      expect(mockUploadFile).toHaveBeenCalledWith(file, 'document', 'course', undefined);
      expect(result.filePath).toBe('uploads/course/doc.pdf');
      expect(result.fileName).toBe('doc.pdf');
    });

    it('ignores the tenantId parameter (server-side enforcement)', async () => {
      const fakeRecord = { path: 'path/to/file', fileName: 'file.pdf' };
      mockUploadFile.mockResolvedValue(fakeRecord);

      const file = new File(['x'], 'file.pdf', { type: 'application/pdf' });
      // tenantId is intentionally ignored per the API contract comment
      await uploadCourseMaterial('any-tenant-id', file);
      expect(mockUploadFile).toHaveBeenCalledTimes(1);
    });

    it('propagates errors from uploadFile', async () => {
      mockUploadFile.mockRejectedValue(new Error('Upload failed'));
      const file = new File(['x'], 'fail.pdf', { type: 'application/pdf' });
      await expect(uploadCourseMaterial('tid', file)).rejects.toThrow('Upload failed');
    });
  });
});
