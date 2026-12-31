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
  let updateMany: jest.Mock;
  let update: jest.Mock;
  let findMany: jest.Mock;

  beforeEach(async () => {
    remove = jest
      .fn()
      .mockResolvedValue({ data: [{ name: PATH }], error: null });
    bucketFrom = jest.fn().mockReturnValue({ remove });
    // AZ-012: one conditional updateMany (tenant + school + not deleted).
    updateMany = jest.fn().mockResolvedValue({ count: 1 });
    update = jest.fn();
    // A tenant-wide admin: the school predicate is empty for this caller.
    findMany = jest
      .fn()
      .mockResolvedValue([{ role: 'admin', organization_id: null }]);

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
            file_records: { updateMany, update },
            user_roles: { findMany },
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

    expect(updateMany).toHaveBeenCalledWith({
      where: { id: 'file-1', tenant_id: TENANT, deleted_at: null },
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
    expect(updateMany).toHaveBeenCalledTimes(1);
  });

  it('never touches storage for a file that is not in the caller tenant', async () => {
    updateMany.mockResolvedValue({ count: 0 });

    await expect(
      service.deleteFile('file-1', 'other-tenant', 'user-1'),
    ).rejects.toMatchObject({ code: ErrorCode.FILE_NOT_FOUND });

    expect(updateMany).toHaveBeenCalledWith({
      where: { id: 'file-1', tenant_id: 'other-tenant', deleted_at: null },
      data: { deleted_at: expect.any(Date) },
    });
    expect(remove).not.toHaveBeenCalled();
    // The only write is the conditional one, which matched nothing.
    expect(updateMany).toHaveBeenCalledTimes(1);
    expect(update).not.toHaveBeenCalled();
  });
});

/** Feature 55 GR-11: a rejected upload is not deleted while it is held. */
describe('FilesStorageService — rejected upload under an evidence hold', () => {
  const TENANT = 'tenant-1';
  const PATH = 'tenant-1/document/2026/held.pdf';

  const confirmHtml = async (held: boolean) => {
    const remove = jest.fn().mockResolvedValue({ data: [], error: null });
    const list = jest.fn().mockResolvedValue({
      data: [
        { name: 'held.pdf', metadata: { mimetype: 'text/html', size: 10 } },
      ],
      error: null,
    });
    const tx = {
      $queryRaw: (sql: TemplateStringsArray) =>
        Promise.resolve(
          sql.join('?').includes('file_objects')
            ? [{ id: 'o1', organization_id: 'school-1', legal_hold: false }]
            : [],
        ),
      evidence_holds: {
        findFirst: () => Promise.resolve(held ? { id: 'hold-1' } : null),
      },
    };
    const module = await Test.createTestingModule({
      providers: [
        FilesStorageService,
        {
          provide: SupabaseService,
          useValue: {
            getClient: () => ({ storage: { from: () => ({ remove, list }) } }),
          },
        },
        {
          provide: PrismaService,
          useValue: {
            file_records: { findFirst: () => Promise.resolve(null) },
            file_upload_intents: {
              findFirst: () => Promise.resolve({ id: 'intent-1' }),
            },
            $transaction: (run: (client: object) => unknown) => run(tx),
          },
        },
      ],
    }).compile();
    const refused = module
      .get(FilesStorageService)
      .confirmUpload(
        { path: PATH, category: 'document' },
        TENANT,
        'user-1',
        'held.pdf',
        'application/pdf',
        10,
      );
    return { refused, remove };
  };

  it('refuses the upload and keeps the held bytes', async () => {
    const { refused, remove } = await confirmHtml(true);
    await expect(refused).rejects.toMatchObject({
      code: ErrorCode.FILE_TYPE_NOT_ALLOWED,
      details: { objectRemoved: false },
    });
    expect(remove).not.toHaveBeenCalled();
  });

  it('deletes the rejected bytes when nothing holds them', async () => {
    const { refused, remove } = await confirmHtml(false);
    await expect(refused).rejects.toMatchObject({
      code: ErrorCode.FILE_TYPE_NOT_ALLOWED,
      details: { objectRemoved: true },
    });
    expect(remove).toHaveBeenCalledWith([PATH]);
  });
});
