import { BadRequestException, NotFoundException } from '@nestjs/common';
import { StorageFilesService } from './storage-files.service';
import {
  StorageTransferErrorCode,
  StorageTransferException,
} from './storage-transfer.errors';

describe('StorageFilesService', () => {
  let service: StorageFilesService;
  const upload = jest.fn();
  const download = jest.fn();
  const getPublicUrl = jest.fn();
  const from = jest.fn(() => ({ upload, download, getPublicUrl }));
  const prisma = { profiles: { findUnique: jest.fn() } };
  const supabase = { getClient: () => ({ storage: { from } }) };

  beforeEach(() => {
    jest.clearAllMocks();
    service = new StorageFilesService(prisma as never, supabase as never);
    prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 'tenant-1' });
  });

  describe('upload (FR-012: disabled legacy client-path route)', () => {
    it('refuses before any tenant lookup or provider call', () => {
      expect(() => service.upload()).toThrow(StorageTransferException);
      try {
        service.upload();
      } catch (e) {
        expect((e as StorageTransferException).code).toBe(
          StorageTransferErrorCode.LEGACY_UPLOAD_DISABLED,
        );
        expect((e as StorageTransferException).getStatus()).toBe(403);
      }
      expect(prisma.profiles.findUnique).not.toHaveBeenCalled();
      expect(from).not.toHaveBeenCalled();
      expect(upload).not.toHaveBeenCalled();
      expect(getPublicUrl).not.toHaveBeenCalled();
    });
  });

  describe('download', () => {
    const blob = {
      arrayBuffer: async () => new TextEncoder().encode('data').buffer,
      type: 'application/pdf',
    };

    it('rejects an unsupported bucket', async () => {
      await expect(
        service.download('u1', 'evil', 'tenant-1/x'),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('refuses a path outside the caller tenant prefix (cross-tenant)', async () => {
      await expect(
        service.download('u1', 'shared-resources', 'tenant-2/secret.pdf'),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(download).not.toHaveBeenCalled();
    });

    it('rejects a `..` path-traversal that would escape the tenant prefix', async () => {
      // tenant-1/../tenant-2/obj passes startsWith('tenant-1/') but normalizes
      // to tenant-2/obj — must be blocked before it reaches storage.
      await expect(
        service.download(
          'u1',
          'shared-resources',
          'tenant-1/../tenant-2/secret.pdf',
        ),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(download).not.toHaveBeenCalled();
    });

    it('404s when the object is missing', async () => {
      download.mockResolvedValue({ data: null, error: { message: 'nope' } });
      await expect(
        service.download('u1', 'shared-resources', 'tenant-1/x.pdf'),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('streams a tenant-owned object with a safe content type', async () => {
      download.mockResolvedValue({ data: blob, error: null });
      const res = await service.download(
        'u1',
        'shared-resources',
        'tenant-1/resources/x.pdf',
      );
      expect(download).toHaveBeenCalledWith('tenant-1/resources/x.pdf');
      expect(Buffer.isBuffer(res.buffer)).toBe(true);
      expect(res.contentType).toBe('application/pdf');
    });

    it('rejects an oversized object on its declared Blob size (DoS guard)', async () => {
      // The Blob's size is checked BEFORE arrayBuffer(), so an object over the
      // 50MB ceiling is never materialized into a Buffer.
      download.mockResolvedValue({
        data: { ...blob, size: 51 * 1024 * 1024 },
        error: null,
      });
      await expect(
        service.download('u1', 'shared-resources', 'tenant-1/huge.bin'),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('neutralises a stored text/html type (stored-XSS guard)', async () => {
      download.mockResolvedValue({
        data: {
          arrayBuffer: async () => new TextEncoder().encode('<script>').buffer,
          type: 'text/html',
        },
        error: null,
      });
      const res = await service.download(
        'u1',
        'shared-resources',
        'tenant-1/evil.html',
      );
      expect(res.contentType).toBe('application/octet-stream');
    });
  });

  describe('safeContentType (stored-XSS guard)', () => {
    it.each([
      'text/html',
      'text/HTML; charset=utf-8',
      'image/svg+xml',
      'application/xhtml+xml',
      'application/xml',
      'text/xml',
      'application/javascript',
      'text/ecmascript',
      '',
      undefined,
    ])('downgrades %s to octet-stream', (t) => {
      expect(StorageFilesService.safeContentType(t as string)).toBe(
        'application/octet-stream',
      );
    });

    it.each(['image/png', 'application/pdf', 'text/plain', 'image/jpeg'])(
      'passes %s through unchanged',
      (t) => {
        expect(StorageFilesService.safeContentType(t)).toBe(t);
      },
    );
  });
});
