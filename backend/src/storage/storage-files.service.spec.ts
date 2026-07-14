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

    it('a malicious filename cannot inject path segments (stays under tenant prefix)', async () => {
      // `z/../../../secret` filename must not escape the tenant prefix — the
      // filename sanitizer strips '/', so the object key stays under tenant-1/.
      await service.upload(
        'u1',
        'shared-resources',
        'a',
        file({ originalname: 'z/../../../secret', mimetype: 'image/png' }),
      );
      const objectPath = upload.mock.calls[0][0] as string;
      expect(objectPath.startsWith('tenant-1/a/')).toBe(true);
      // no path-separators after the tenant/path prefix's filename component
      const filenamePart = objectPath.split('/').pop() as string;
      expect(filenamePart).not.toContain('/');
      // and the whole key has no traversable ".." segment
      expect(objectPath.split('/')).not.toContain('..');
    });

    it('sanitises a script-capable stored Content-Type (stored-XSS guard)', async () => {
      // A text/html (or svg) upload must be stored as a non-rendering type so a
      // public getPublicUrl() cannot execute it inline on the CDN origin.
      await service.upload(
        'u1',
        'shared-resources',
        'p',
        file({ mimetype: 'text/html', originalname: 'evil.html' }),
      );
      expect(upload.mock.calls[0][2].contentType).toBe(
        'application/octet-stream',
      );
    });

    it('keeps a safe stored Content-Type (image/png) as-is', async () => {
      await service.upload(
        'u1',
        'shared-resources',
        'p',
        file({ mimetype: 'image/png', originalname: 'a.png' }),
      );
      expect(upload.mock.calls[0][2].contentType).toBe('image/png');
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
