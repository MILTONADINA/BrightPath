import { BadRequestException, NotFoundException } from '@nestjs/common';
import { StorageFilesService, UploadedFileLike } from './storage-files.service';

describe('StorageFilesService', () => {
  let service: StorageFilesService;
  const upload = jest.fn();
  const download = jest.fn();
  const getPublicUrl = jest.fn();
  const from = jest.fn(() => ({ upload, download, getPublicUrl }));
  const prisma = { profiles: { findUnique: jest.fn() } };
  const supabase = { getClient: () => ({ storage: { from } }) };

  const file = (over: Partial<UploadedFileLike> = {}): UploadedFileLike => ({
    originalname: 'report.pdf',
    mimetype: 'application/pdf',
    buffer: Buffer.from('hello'),
    size: 5,
    ...over,
  });

  beforeEach(() => {
    jest.clearAllMocks();
    service = new StorageFilesService(prisma as never, supabase as never);
    prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 'tenant-1' });
    upload.mockResolvedValue({ error: null });
    getPublicUrl.mockReturnValue({ data: { publicUrl: 'https://cdn/x' } });
  });

  describe('upload', () => {
    it('rejects an unsupported bucket', async () => {
      await expect(
        service.upload('u1', 'evil-bucket', 'p', file()),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(upload).not.toHaveBeenCalled();
    });

    it('rejects a missing file', async () => {
      await expect(
        service.upload('u1', 'shared-resources', 'p', undefined),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('rejects a file over the 50MB limit', async () => {
      await expect(
        service.upload('u1', 'shared-resources', 'p', file({ size: 99 ** 9 })),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('writes under the tenant prefix and returns {publicUrl, path}', async () => {
      const res = await service.upload(
        'u1',
        'shared-resources',
        'resources/2026',
        file(),
      );
      expect(from).toHaveBeenCalledWith('shared-resources');
      const objectPath = upload.mock.calls[0][0];
      expect(objectPath.startsWith('tenant-1/')).toBe(true);
      expect(objectPath).toContain('resources/2026');
      expect(res.publicUrl).toBe('https://cdn/x');
      expect(res.path).toBe(objectPath);
    });

    it('throws when the storage upload errors', async () => {
      upload.mockResolvedValue({ error: { message: 'boom' } });
      await expect(
        service.upload('u1', 'student-photos', 'stu1', file()),
      ).rejects.toBeTruthy();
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

    it('404s when the object is missing', async () => {
      download.mockResolvedValue({ data: null, error: { message: 'nope' } });
      await expect(
        service.download('u1', 'shared-resources', 'tenant-1/x.pdf'),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('streams a tenant-owned object with its content type', async () => {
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
  });
});
