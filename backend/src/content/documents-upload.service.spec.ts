import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException } from '@nestjs/common';
import { DocumentsUploadService } from './documents-upload.service';
import { PrismaService } from '../prisma/prisma.service';
import { FilesScanService } from '../files/files-scan.service';
import { FileIngestState } from '../files/file-ingest-state';

const FILE_ID = 'a1b2c3d4-e5f6-4890-abcd-ef1234567890';
const KEY = 't1/document/2026/0f0e.pdf';
const D = new Date('2026-01-01T00:00:00Z');

function usableUpload(over: Record<string, unknown> = {}) {
  return {
    id: FILE_ID,
    tenant_id: 't1',
    path: KEY,
    file_name: 'policy.pdf',
    mime_type: 'application/pdf',
    size_bytes: BigInt(4096),
    object_etag: '"e"',
    ingest_state: FileIngestState.USABLE,
    scan_attempts: 1,
    scan_started_at: null,
    ...over,
  };
}

function documentRow(over: Record<string, unknown> = {}) {
  return {
    id: 'd1',
    tenant_id: 't1',
    title: 'Policy',
    description: null,
    file_name: 'policy.pdf',
    file_url: KEY,
    file_size: BigInt(4096),
    file_type: 'application/pdf',
    category: 'administrative',
    uploaded_by: 'u1',
    access_level: 'staff',
    related_entity_type: null,
    related_entity_id: null,
    created_at: D,
    updated_at: D,
    ...over,
  };
}

/**
 * INV-STORAGE-006: a document is created from the caller's own USABLE
 * `document` upload named by opaque id, bound in the create transaction; no
 * bytes are written here and the stored key never leaves the backend.
 */
describe('DocumentsUploadService', () => {
  let service: DocumentsUploadService;
  let prisma: any;
  let scan: { reconcileFile: jest.Mock };
  const dto = {
    file_id: FILE_ID,
    title: 'Policy',
    document_type: 'administrative',
  };

  beforeEach(async () => {
    prisma = {
      profiles: {
        findUnique: jest.fn().mockResolvedValue({ tenant_id: 't1' }),
      },
      documents: {
        create: jest.fn().mockResolvedValue(documentRow()),
        findFirst: jest.fn(),
      },
      file_records: {
        findFirst: jest
          .fn()
          .mockResolvedValueOnce(null)
          .mockResolvedValue(usableUpload()),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
    };
    prisma.$transaction = jest.fn((fn: (tx: unknown) => unknown) => fn(prisma));
    scan = { reconcileFile: jest.fn() };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        DocumentsUploadService,
        { provide: PrismaService, useValue: prisma },
        { provide: FilesScanService, useValue: scan },
      ],
    }).compile();
    service = module.get(DocumentsUploadService);
  });

  afterEach(() => jest.clearAllMocks());

  it('creates the row from the canonical record, binds it, and never returns the key', async () => {
    const out = await service.create('u1', dto);

    expect(prisma.file_records.findFirst).toHaveBeenLastCalledWith(
      expect.objectContaining({
        where: {
          id: FILE_ID,
          tenant_id: 't1',
          uploaded_by: 'u1',
          category: 'document',
          deleted_at: null,
        },
      }),
    );
    const data = prisma.documents.create.mock.calls[0][0].data;
    expect(data).toMatchObject({
      tenant_id: 't1',
      uploaded_by: 'u1',
      file_name: 'policy.pdf',
      file_url: KEY,
      file_size: BigInt(4096),
      file_type: 'application/pdf',
      category: 'administrative',
      access_level: 'staff',
    });
    expect(prisma.file_records.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        data: { entity_type: 'document', entity_id: 'd1' },
      }),
    );
    expect(out.file_url).toBe('');
    expect(JSON.stringify(out)).not.toContain(KEY);
  });

  it("derives access_level 'public' from is_public 'true' when absent", async () => {
    await service.create('u1', { ...dto, is_public: 'true' });
    expect(prisma.documents.create.mock.calls[0][0].data.access_level).toBe(
      'public',
    );
  });

  it('keeps an explicit access_level', async () => {
    await service.create('u1', { ...dto, access_level: 'confidential' });
    expect(prisma.documents.create.mock.calls[0][0].data.access_level).toBe(
      'confidential',
    );
  });

  it('replays a lost-response create onto the document the upload is bound to', async () => {
    prisma.file_records.findFirst.mockReset();
    prisma.file_records.findFirst.mockResolvedValue({
      entity_id: 'd-existing',
    });
    prisma.documents.findFirst.mockResolvedValue(
      documentRow({ id: 'd-existing' }),
    );
    const out = await service.create('u1', dto);
    expect(out.id).toBe('d-existing');
    expect(prisma.documents.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          id: 'd-existing',
          tenant_id: 't1',
          uploaded_by: 'u1',
          deleted_at: null,
        },
      }),
    );
    expect(prisma.documents.create).not.toHaveBeenCalled();
  });

  it.each([
    ["someone else's (or a missing) upload", null, 'FILE.NOT_FOUND'],
    [
      'an upload still being inspected',
      usableUpload({
        ingest_state: FileIngestState.SCAN_PENDING,
        scan_started_at: new Date(),
      }),
      'FILE.NOT_READY',
    ],
    [
      'a rejected upload',
      usableUpload({ ingest_state: FileIngestState.REJECTED }),
      'FILE.REJECTED',
    ],
  ])('never creates a document from %s', async (_label, record, code) => {
    prisma.file_records.findFirst.mockReset();
    prisma.file_records.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValue(record);
    await expect(service.create('u1', dto)).rejects.toMatchObject({ code });
    expect(prisma.documents.create).not.toHaveBeenCalled();
  });

  it('surfaces a bind conflict so the create transaction rolls back', async () => {
    prisma.file_records.updateMany.mockResolvedValue({ count: 0 });
    await expect(service.create('u1', dto)).rejects.toMatchObject({
      code: 'FILE.ALREADY_ATTACHED',
    });
  });

  it('rejects a caller with no tenant before any file work', async () => {
    prisma.profiles.findUnique.mockResolvedValue({ tenant_id: null });
    await expect(service.create('u1', dto)).rejects.toBeInstanceOf(
      BadRequestException,
    );
    expect(prisma.file_records.findFirst).not.toHaveBeenCalled();
  });
});
