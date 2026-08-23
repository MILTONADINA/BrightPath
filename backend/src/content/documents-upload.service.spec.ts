import { Test, TestingModule } from '@nestjs/testing';
import {
  BadRequestException,
  InternalServerErrorException,
} from '@nestjs/common';
import {
  DocumentsUploadService,
  UploadedFileLike,
} from './documents-upload.service';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseService } from '../supabase/supabase.service';

function makeFile(overrides: Partial<UploadedFileLike> = {}): UploadedFileLike {
  const buffer = overrides.buffer ?? Buffer.from('hello world');
  return {
    originalname: 'my report!.pdf',
    mimetype: 'application/pdf',
    buffer,
    size: buffer.length,
    ...overrides,
  };
}

const CREATED_ROW = {
  id: 'd1',
  tenant_id: 't1',
  title: 'T',
  description: null,
  file_name: 'my_report_.pdf',
  file_url: 'http://cdn/obj',
  file_size: BigInt(11),
  file_type: 'application/pdf',
  category: 'academic',
  uploaded_by: 'u1',
  access_level: 'staff',
  related_entity_type: null,
  related_entity_id: null,
  created_at: new Date('2026-01-01T00:00:00Z'),
  updated_at: new Date('2026-01-01T00:00:00Z'),
};

describe('DocumentsUploadService', () => {
  let service: DocumentsUploadService;
  let prisma: {
    profiles: { findUnique: jest.Mock };
    documents: { create: jest.Mock };
  };
  let upload: jest.Mock;
  let getPublicUrl: jest.Mock;
  let remove: jest.Mock;
  let createSignedUrl: jest.Mock;

  beforeEach(async () => {
    prisma = {
      profiles: { findUnique: jest.fn() },
      documents: { create: jest.fn() },
    };
    upload = jest.fn().mockResolvedValue({ error: null });
    getPublicUrl = jest
      .fn()
      .mockReturnValue({ data: { publicUrl: 'http://cdn/obj' } });
    remove = jest.fn().mockResolvedValue({ error: null });
    createSignedUrl = jest
      .fn()
      .mockResolvedValue({ data: { signedUrl: 'http://cdn/signed?token=x' } });
    const supabase = {
      getClient: () => ({
        storage: {
          from: () => ({ upload, getPublicUrl, remove, createSignedUrl }),
        },
      }),
    };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        DocumentsUploadService,
        { provide: PrismaService, useValue: prisma },
        { provide: SupabaseService, useValue: supabase },
      ],
    }).compile();
    service = module.get(DocumentsUploadService);
  });

  afterEach(() => jest.clearAllMocks());

  describe('uploadFile', () => {
    it('stores the bytes under a tenant-scoped path and returns a SIGNED url + path', async () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
      const result = await service.uploadFile('u1', makeFile());
      // R76: returns the short-lived signed URL, NOT the permanent public one.
      expect(result.url).toBe('http://cdn/signed?token=x');
      expect(result.url).not.toBe('http://cdn/obj');
      expect(result.path.startsWith('t1/documents/')).toBe(true);
      expect(createSignedUrl).toHaveBeenCalledWith(result.path, 3600);
      const path = upload.mock.calls[0][0] as string;
      expect(path.startsWith('t1/documents/')).toBe(true);
      // filename sanitised (no spaces / punctuation)
      expect(path.endsWith('my_report_.pdf')).toBe(true);
    });

    it('rejects a missing file', async () => {
      await expect(service.uploadFile('u1', undefined)).rejects.toBeInstanceOf(
        BadRequestException,
      );
    });

    it('rejects an oversized file', async () => {
      const big = { size: 60 * 1024 * 1024 } as Partial<UploadedFileLike>;
      await expect(
        service.uploadFile('u1', makeFile(big)),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('rejects a caller with no tenant', async () => {
      prisma.profiles.findUnique.mockResolvedValue(null);
      await expect(service.uploadFile('u1', makeFile())).rejects.toBeInstanceOf(
        BadRequestException,
      );
      expect(upload).not.toHaveBeenCalled();
    });

    it('maps a storage failure to a 500', async () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
      upload.mockResolvedValue({ error: { message: 'boom' } });
      await expect(service.uploadFile('u1', makeFile())).rejects.toBeInstanceOf(
        InternalServerErrorException,
      );
    });

    it.each([
      { data: null, error: { message: 'signing unavailable' } },
      { data: null, error: null },
    ])(
      'fails and removes the object when signing has no usable URL',
      async (outcome) => {
        prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
        createSignedUrl.mockResolvedValue(outcome);

        await expect(
          service.uploadFile('u1', makeFile()),
        ).rejects.toBeInstanceOf(InternalServerErrorException);
        const uploadedPath = upload.mock.calls[0][0] as string;
        expect(remove).toHaveBeenCalledWith([uploadedPath]);
      },
    );
  });

  describe('create', () => {
    it('persists metadata and maps the row to a Document', async () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
      prisma.documents.create.mockResolvedValue(CREATED_ROW);

      const dto = await service.create(
        'u1',
        { title: 'T', document_type: 'academic', access_level: 'staff' },
        makeFile(),
      );

      expect(prisma.documents.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            tenant_id: 't1',
            title: 'T',
            category: 'academic',
            uploaded_by: 'u1',
            access_level: 'staff',
            file_url: 'http://cdn/obj',
            file_type: 'application/pdf',
          }),
        }),
      );
      expect(dto).toMatchObject({ id: 'd1', document_type: 'academic' });
    });

    it("derives access_level 'public' from is_public 'true' when absent", async () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
      prisma.documents.create.mockResolvedValue({
        ...CREATED_ROW,
        access_level: 'public',
      });
      await service.create(
        'u1',
        { title: 'T', document_type: 'academic', is_public: 'true' },
        makeFile(),
      );
      expect(prisma.documents.create.mock.calls[0][0].data.access_level).toBe(
        'public',
      );
    });

    it("derives access_level 'staff' when is_public not 'true'", async () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
      prisma.documents.create.mockResolvedValue(CREATED_ROW);
      await service.create(
        'u1',
        { title: 'T', document_type: 'academic' },
        makeFile(),
      );
      expect(prisma.documents.create.mock.calls[0][0].data.access_level).toBe(
        'staff',
      );
    });

    it('removes the just-uploaded blob when the metadata insert fails (no orphan)', async () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
      prisma.documents.create.mockRejectedValue(new Error('db down'));
      await expect(
        service.create(
          'u1',
          { title: 'T', document_type: 'academic' },
          makeFile(),
        ),
      ).rejects.toThrow('db down');
      // the object was uploaded first, then compensated by a storage remove
      const uploadedPath = upload.mock.calls[0][0] as string;
      expect(remove).toHaveBeenCalledWith([uploadedPath]);
    });

    it('rejects a missing file before touching the tenant', async () => {
      await expect(
        service.create('u1', { title: 'T', document_type: 'academic' }),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(prisma.profiles.findUnique).not.toHaveBeenCalled();
    });

    it('falls back to octet-stream when the file has no mimetype', async () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
      prisma.documents.create.mockResolvedValue(CREATED_ROW);
      await service.create(
        'u1',
        { title: 'T', document_type: 'academic' },
        makeFile({ mimetype: '' }),
      );
      expect(prisma.documents.create.mock.calls[0][0].data.file_type).toBe(
        'application/octet-stream',
      );
    });

    it('sanitises a script-capable stored Content-Type (stored-XSS guard)', async () => {
      // `uploads` is public; a text/html object would execute inline on the
      // storage origin. Both the stored object and the persisted file_type must
      // be the non-rendering octet-stream, never the raw text/html.
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
      prisma.documents.create.mockResolvedValue(CREATED_ROW);
      await service.create(
        'u1',
        { title: 'T', document_type: 'academic' },
        makeFile({ mimetype: 'text/html', originalname: 'evil.html' }),
      );
      expect(upload.mock.calls[0][2].contentType).toBe(
        'application/octet-stream',
      );
      expect(prisma.documents.create.mock.calls[0][0].data.file_type).toBe(
        'application/octet-stream',
      );
    });
  });
});
