import { Test, TestingModule } from '@nestjs/testing';
import { FilesStorageService } from './files-storage.service';
import { SupabaseService } from '../supabase/supabase.service';
import { PrismaService } from '../prisma/prisma.service';
import { ErrorCode } from '../common/errors/error-codes';

/**
 * DATA-LOSS / PII regression suite for FilesStorageService.deleteFile.
 *
 * The delete used to stamp deleted_at and defer the object removal to a
 * "background GC job" that did not exist anywhere in this repo — so deleted
 * student photos / medical scans / ID documents stayed downloadable forever to
 * anyone holding (or able to mint) a signed URL.
 *
 * The job now exists (purgeExpiredFileObjects, wired to Vercel Cron via
 * files-cron.controller), so the user-facing delete stays RECOVERABLE and the
 * bytes are destroyed after the retention window. These tests assert the delete
 * itself does not destroy anything — purging here would make a single ADMIN
 * mis-click irreversibly lose a medical scan, with no restore endpoint.
 * The reaper's own destruction behaviour is covered in
 * files-storage-gc.helper.spec.ts.
 */
describe('FilesStorageService — delete is recoverable, not destructive', () => {
  const TENANT = 'tenant-1';
  const PATH = 'tenant-1/document/2026/abc.pdf';

  let service: FilesStorageService;
  let remove: jest.Mock;
  let bucketFrom: jest.Mock;
  let findFirst: jest.Mock;
  let update: jest.Mock;

  const record = {
    id: 'file-1',
    tenant_id: TENANT,
    path: PATH,
    file_name: 'abc.pdf',
    mime_type: 'application/pdf',
    size_bytes: BigInt(10),
    category: 'document',
    url: '',
    entity_type: null,
    entity_id: null,
    uploaded_by: 'user-1',
    created_at: new Date(),
    deleted_at: null,
  };

  beforeEach(async () => {
    remove = jest
      .fn()
      .mockResolvedValue({ data: [{ name: PATH }], error: null });
    bucketFrom = jest.fn().mockReturnValue({ remove });
    // First lookup = the record being deleted; second = the "still referenced
    // by a live row?" guard, which finds nothing here.
    findFirst = jest
      .fn()
      .mockResolvedValueOnce(record)
      .mockResolvedValueOnce(null);
    update = jest.fn().mockResolvedValue({ ...record, deleted_at: new Date() });

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        FilesStorageService,
        {
          provide: SupabaseService,
          useValue: {
            getClient: jest
              .fn()
              .mockReturnValue({ storage: { from: bucketFrom } }),
          },
        },
        {
          provide: PrismaService,
          useValue: {
            file_records: { findFirst, update },
            user_roles: {
              findMany: jest
                .fn()
                .mockResolvedValue([{ role: 'admin', organization_id: null }]),
            },
          },
        },
      ],
    }).compile();

    service = module.get(FilesStorageService);
  });

  it('does NOT remove the object — the reaper does that after the retention window', async () => {
    await service.deleteFile('file-1', TENANT, 'user-1');

    expect(remove).not.toHaveBeenCalled();
    expect(bucketFrom).not.toHaveBeenCalled();
  });

  it('still soft-deletes the row (audit trail retained, not a hard delete)', async () => {
    await service.deleteFile('file-1', TENANT, 'user-1');

    expect(update).toHaveBeenCalledWith({
      where: { id: 'file-1', tenant_id: TENANT },
      data: { deleted_at: expect.any(Date) },
    });
    // The row itself is never destroyed.
    expect(
      (service as unknown as { prisma: { file_records: object } }).prisma
        .file_records,
    ).not.toHaveProperty('delete');
  });

  it('resolves and stamps the row even though storage is never contacted', async () => {
    remove.mockResolvedValue({ data: null, error: { message: 'bucket down' } });

    await expect(
      service.deleteFile('file-1', TENANT, 'user-1'),
    ).resolves.toBeUndefined();
    expect(update).toHaveBeenCalledTimes(1);
  });

  it('never touches storage for a file that is not in the caller tenant', async () => {
    findFirst.mockReset();
    findFirst.mockResolvedValue(null);

    await expect(
      service.deleteFile('file-1', 'other-tenant', 'user-1'),
    ).rejects.toMatchObject({ code: ErrorCode.FILE_NOT_FOUND });

    expect(findFirst).toHaveBeenCalledWith({
      where: { id: 'file-1', tenant_id: 'other-tenant', deleted_at: null },
      select: {
        id: true,
        uploaded_by: true,
        entity_type: true,
        entity_id: true,
      },
    });
    expect(remove).not.toHaveBeenCalled();
    expect(update).not.toHaveBeenCalled();
  });
});
