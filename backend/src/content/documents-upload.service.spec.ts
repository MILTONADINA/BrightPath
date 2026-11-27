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
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';

// Real PDF magic bytes: feature 79 FR-004 admits by DETECTED type, so the
// default fixture must actually be the PDF its label claims.
const PDF_BYTES = Buffer.from('%PDF-1.7 hello');
// A Windows PE executable ('MZ' header) — the D3 mislabeled-executable case.
const PE_BYTES = Buffer.from([0x4d, 0x5a, 0x90, 0x00, 0x03, 0x00]);

function makeFile(overrides: Partial<UploadedFileLike> = {}): UploadedFileLike {
  const buffer = overrides.buffer ?? PDF_BYTES;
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
  file_size: BigInt(14),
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

    it('quarantines a mislabeled executable: 409, quarantine key, no URL of any kind', async () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
      await expect(
        service.uploadFile(
          'u1',
          makeFile({ mimetype: 'image/jpeg', buffer: PE_BYTES }),
        ),
      ).rejects.toMatchObject({ code: ErrorCode.SECURITY_FILE_NOT_USABLE });
      expect(upload.mock.calls[0][0]).toMatch(/^t1\/quarantine\//);
      expect(upload.mock.calls[0][2].contentType).toBe(
        'application/octet-stream',
      );
      expect(getPublicUrl).not.toHaveBeenCalled();
      expect(createSignedUrl).not.toHaveBeenCalled();
    });

    it('rejects empty content with 415 and stores nothing', async () => {
      await expect(
        service.uploadFile('u1', makeFile({ buffer: Buffer.alloc(0) })),
      ).rejects.toMatchObject({
        code: ErrorCode.SECURITY_CONTENT_TYPE_UNSUPPORTED,
      });
      expect(upload).not.toHaveBeenCalled();
    });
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
      // FR-004: a missing label cannot agree with the detected type, so the
      // upload is quarantined (409) and recorded only as octet-stream.
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
      prisma.documents.create.mockResolvedValue(CREATED_ROW);
      await expect(
        service.create(
          'u1',
          { title: 'T', document_type: 'academic' },
          makeFile({ mimetype: '' }),
        ),
      ).rejects.toMatchObject({ code: ErrorCode.SECURITY_FILE_NOT_USABLE });
      expect(prisma.documents.create.mock.calls[0][0].data.file_type).toBe(
        'application/octet-stream',
      );
    });

    it('create quarantines an upload whose detected type is an executable despite an image label and never publishes or serves it inline', async () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
      prisma.documents.create.mockResolvedValue({
        ...CREATED_ROW,
        file_url: '',
      });
      const err = await service
        .create(
          'u1',
          { title: 'T', document_type: 'academic' },
          makeFile({
            mimetype: 'image/png',
            originalname: 'holiday.png',
            buffer: PE_BYTES,
          }),
        )
        .then(
          () => {
            throw new Error('expected the quarantined upload to answer 409');
          },
          (e: unknown) => e as DomainException,
        );
      // Typed 409 FILE_NOT_USABLE ("Awaiting safety check"), no hostile echo.
      expect(err).toBeInstanceOf(DomainException);
      expect(err.getStatus()).toBe(409);
      expect(err.code).toBe(ErrorCode.SECURITY_FILE_NOT_USABLE);
      expect(JSON.stringify(err.getResponse())).not.toContain('holiday');
      // Bytes stored ONLY under the server-minted quarantine key as the
      // non-rendering type — never as the client's image/png label.
      expect(upload).toHaveBeenCalledTimes(1);
      const [path, , opts] = upload.mock.calls[0];
      expect(path).toMatch(/^t1\/quarantine\/[0-9a-f-]{36}$/);
      expect(opts.contentType).toBe('application/octet-stream');
      // Never published: no public URL computed, no signed URL minted.
      expect(getPublicUrl).not.toHaveBeenCalled();
      expect(createSignedUrl).not.toHaveBeenCalled();
      // The record is inert: quarantined lifecycle, detected type beside it,
      // empty file_url and a non-rendering file_type (never served inline).
      const data = prisma.documents.create.mock.calls[0][0].data;
      expect(data).toMatchObject({
        tenant_id: 't1',
        lifecycle_state: 'quarantined',
        detected_mime: 'application/x-msdownload',
        file_type: 'application/octet-stream',
        file_url: '',
        safe_name: 'holiday.png',
      });
      expect(data.content_digest).toMatch(/^[0-9a-f]{64}$/);
      expect(remove).not.toHaveBeenCalled();
    });

    it('rejects unrecognised content with 415 before touching storage or the tenant', async () => {
      await expect(
        service.create(
          'u1',
          { title: 'T', document_type: 'academic' },
          makeFile({ buffer: Buffer.from([0x00, 0x01, 0x02, 0x03]) }),
        ),
      ).rejects.toMatchObject({
        code: ErrorCode.SECURITY_CONTENT_TYPE_UNSUPPORTED,
      });
      expect(prisma.profiles.findUnique).not.toHaveBeenCalled();
      expect(upload).not.toHaveBeenCalled();
      expect(prisma.documents.create).not.toHaveBeenCalled();
    });

    it('stores an admitted upload under its DETECTED type with the detected columns', async () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
      prisma.documents.create.mockResolvedValue(CREATED_ROW);
      await service.create(
        'u1',
        { title: 'T', document_type: 'academic' },
        makeFile({ mimetype: 'application/pdf; charset=binary' }),
      );
      expect(upload.mock.calls[0][2].contentType).toBe('application/pdf');
      expect(prisma.documents.create.mock.calls[0][0].data).toMatchObject({
        lifecycle_state: null,
        detected_mime: 'application/pdf',
        file_type: 'application/pdf',
        safe_name: 'my_report_.pdf',
        file_name: 'my_report_.pdf',
      });
    });

    it('sanitises a script-capable stored Content-Type (stored-XSS guard)', async () => {
      // `uploads` is public; a text/html object would execute inline on the
      // storage origin. Both the stored object and the persisted file_type must
      // be the non-rendering octet-stream, never the raw text/html.
      // FR-004: real script-capable markup is now also quarantined (409).
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
      prisma.documents.create.mockResolvedValue(CREATED_ROW);
      await expect(
        service.create(
          'u1',
          { title: 'T', document_type: 'academic' },
          makeFile({
            mimetype: 'text/html',
            originalname: 'evil.html',
            buffer: Buffer.from('<html><script>alert(1)</script>'),
          }),
        ),
      ).rejects.toMatchObject({ code: ErrorCode.SECURITY_FILE_NOT_USABLE });
      expect(upload.mock.calls[0][2].contentType).toBe(
        'application/octet-stream',
      );
      expect(prisma.documents.create.mock.calls[0][0].data.file_type).toBe(
        'application/octet-stream',
      );
    });
  });
});
