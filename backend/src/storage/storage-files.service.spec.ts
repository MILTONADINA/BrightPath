import { BadRequestException, NotFoundException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseService } from '../supabase/supabase.service';
import { StorageFilesService } from './storage-files.service';
import { servableStorageRecord } from './storage-servable.spec-helper';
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
  const prisma = {
    profiles: { findUnique: jest.fn() },
    file_upload_intents: { findFirst: jest.fn() },
    file_records: {
      findFirst: async () =>
        servableStorageRecord('tenant-1/attachment/2026/x.pdf'),
    },
  };
  const supabase = { getClient: () => ({ storage: { from } }) };

  beforeEach(async () => {
    jest.clearAllMocks();
    const moduleRef = await Test.createTestingModule({
      providers: [
        StorageFilesService,
        { provide: PrismaService, useValue: prisma },
        { provide: SupabaseService, useValue: supabase },
      ],
    }).compile();
    service = moduleRef.get(StorageFilesService);
    prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 'tenant-1' });
    prisma.file_upload_intents.findFirst.mockResolvedValue({
      path: 'tenant-1/attachment/2026/x.pdf',
    });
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

  describe('download (INV-AUTHZ-055: reservation-derived key)', () => {
    const RID = '6f1d2c4e-8a9b-4c3d-9e2f-1a2b3c4d5e6f';
    const CALLER = {
      tenantId: 'tenant-1',
      scope: { tenantWide: false, organizationIds: ['school-1'] },
    };
    const blob = {
      arrayBuffer: async () => new TextEncoder().encode('data').buffer,
      type: 'application/pdf',
    };

    it.each(['evil', 'uploads', 'shared-resources'])(
      'rejects a caller-supplied bucket %s even with a valid reservation identifier',
      async (bucket) => {
        await expect(
          service.download(CALLER, { reservationId: RID, bucket }),
        ).rejects.toBeInstanceOf(BadRequestException);
        expect(prisma.file_upload_intents.findFirst).not.toHaveBeenCalled();
        expect(from).not.toHaveBeenCalled();
        expect(download).not.toHaveBeenCalled();
      },
    );

    it.each([
      'tenant-2/secret.pdf',
      'tenant-1/attachment/2026/x.pdf',
      'tenant-1/../tenant-2/secret.pdf',
      'tenant-1/%2e%2e/tenant-2/secret.pdf',
      'tenant-1/%2f../tenant-2/secret.pdf',
      'tenant-1//secret.pdf',
      '/tenant-1/secret.pdf',
      'tenant-1/..\\tenant-2/secret.pdf',
    ])(
      'rejects a caller-supplied path %s before lookup or storage',
      async (path) => {
        await expect(
          service.download(CALLER, { reservationId: RID, path }),
        ).rejects.toBeInstanceOf(BadRequestException);
        expect(prisma.file_upload_intents.findFirst).not.toHaveBeenCalled();
        expect(from).not.toHaveBeenCalled();
        expect(download).not.toHaveBeenCalled();
      },
    );

    it.each([
      'tenant-2/secret.pdf',
      'tenant-1/../tenant-2/secret.pdf',
      'tenant-1/%2e%2e/tenant-2/secret.pdf',
      'tenant-1/%2f../tenant-2/secret.pdf',
      'tenant-1//secret.pdf',
      '/tenant-1/secret.pdf',
      'tenant-1/..\\tenant-2/secret.pdf',
    ])(
      '404s a reservation containing an unsafe stored path %s',
      async (path) => {
        prisma.file_upload_intents.findFirst.mockResolvedValue({ path });
        await expect(service.download(CALLER, RID)).rejects.toBeInstanceOf(
          NotFoundException,
        );
        expect(from).not.toHaveBeenCalled();
        expect(download).not.toHaveBeenCalled();
      },
    );

    it('404s and never reads storage when no in-scope reservation matches', async () => {
      prisma.file_upload_intents.findFirst.mockResolvedValue(null);
      await expect(service.download(CALLER, RID)).rejects.toBeInstanceOf(
        NotFoundException,
      );
      expect(download).not.toHaveBeenCalled();
    });

    it('404s when the object is missing', async () => {
      download.mockResolvedValue({ data: null, error: { message: 'nope' } });
      await expect(service.download(CALLER, RID)).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });

    it('streams the reservation object from the server bucket with a safe type', async () => {
      download.mockResolvedValue({ data: blob, error: null });
      const res = await service.download(CALLER, RID);
      expect(from).toHaveBeenCalledWith('file-promoted');
      expect(download).toHaveBeenCalledWith(
        'tenant-1/attachment/2026/x.pdf/promoted',
      );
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
      await expect(service.download(CALLER, RID)).rejects.toBeInstanceOf(
        BadRequestException,
      );
    });

    it('neutralises a stored text/html type (stored-XSS guard)', async () => {
      download.mockResolvedValue({
        data: {
          arrayBuffer: async () => new TextEncoder().encode('<script>').buffer,
          type: 'text/html',
        },
        error: null,
      });
      const res = await service.download(CALLER, RID);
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
