import { Logger } from '@nestjs/common';
import {
  purgeStoredObject,
  purgeExpiredFileObjects,
  removeExactStoredObject,
  PURGE_FAILED_MARKER,
} from './files-storage-gc.helper';

const T = 'tenant-1';
const SAFE = 'tenant-1/document/2026/abc.pdf';

describe('purgeStoredObject refuses an unsafe key at the point of destruction', () => {
  it('never queries or removes a path outside the tenant prefix', async () => {
    const logger = new Logger('t');
    const err = jest.spyOn(logger, 'error').mockImplementation(() => undefined);
    const remove = jest.fn();
    const prisma: any = { file_records: { findFirst: jest.fn() } };
    const out = await purgeStoredObject({
      prisma,
      client: { storage: { from: () => ({ remove }) } } as any,
      logger,
      bucket: 'b',
      tenantId: T,
      path: 'tenant-2/document/x.pdf',
    });
    expect(out).toBe('failed');
    expect(prisma.file_records.findFirst).not.toHaveBeenCalled();
    expect(remove).not.toHaveBeenCalled();
    expect(err).toHaveBeenCalledWith(
      expect.stringContaining(PURGE_FAILED_MARKER),
    );
  });
});

describe('removeExactStoredObject verifies the outcome by listing', () => {
  const client = (list: jest.Mock, remove: jest.Mock = jest.fn()) =>
    ({ storage: { from: () => ({ list, remove }) } }) as any;
  const present = { data: [{ name: 'abc.pdf' }], error: null };
  const absent = { data: [{ name: 'other.pdf' }], error: null };

  it('is indeterminate when the pre-listing errors and never removes', async () => {
    const remove = jest.fn();
    const list = jest
      .fn()
      .mockResolvedValue({ data: null, error: { message: 'x' } });
    await expect(
      removeExactStoredObject(client(list, remove), 'b', SAFE),
    ).resolves.toBe('indeterminate');
    expect(remove).not.toHaveBeenCalled();
    expect(list).toHaveBeenCalledWith('tenant-1/document/2026', {
      search: 'abc.pdf',
      limit: 100,
    });
  });

  it('reports already-absent without calling remove', async () => {
    const remove = jest.fn();
    const list = jest.fn().mockResolvedValue(absent);
    await expect(
      removeExactStoredObject(client(list, remove), 'b', SAFE),
    ).resolves.toBe('already-absent');
    expect(remove).not.toHaveBeenCalled();
  });

  it('reports failed when remove errors, removed when the object is gone afterwards', async () => {
    const remove = jest.fn().mockResolvedValue({ error: { message: 'x' } });
    const list = jest.fn().mockResolvedValue(present);
    await expect(
      removeExactStoredObject(client(list, remove), 'b', SAFE),
    ).resolves.toBe('failed');
    remove.mockResolvedValue({ error: null });
    list.mockResolvedValueOnce(present).mockResolvedValueOnce(absent);
    await expect(
      removeExactStoredObject(client(list, remove), 'b', SAFE),
    ).resolves.toBe('removed');
    expect(remove).toHaveBeenLastCalledWith([SAFE]);
  });

  it('never trusts a provider ok: still present afterwards is failed, unreadable afterwards is indeterminate', async () => {
    const remove = jest.fn().mockResolvedValue({ error: null });
    const list = jest
      .fn()
      .mockResolvedValueOnce(present)
      .mockResolvedValueOnce(present);
    await expect(
      removeExactStoredObject(client(list, remove), 'b', SAFE),
    ).resolves.toBe('failed');
    list.mockReset();
    list
      .mockResolvedValueOnce(present)
      .mockResolvedValueOnce({ data: null, error: { message: 'x' } });
    await expect(
      removeExactStoredObject(client(list, remove), 'b', SAFE),
    ).resolves.toBe('indeterminate');
  });

  it('is indeterminate when the provider throws', async () => {
    const list = jest.fn().mockRejectedValue(new Error('net'));
    await expect(
      removeExactStoredObject(client(list), 'b', 'noslash.pdf'),
    ).resolves.toBe('indeterminate');
  });

  it('lists the root folder for a key without a slash', async () => {
    const list = jest.fn().mockResolvedValue({ data: [], error: null });
    await removeExactStoredObject(client(list), 'b', 'root.pdf');
    expect(list).toHaveBeenCalledWith('', { search: 'root.pdf', limit: 100 });
  });
});

describe('purgeExpiredFileObjects promoted copy', () => {
  it('keeps the row for retry when the promoted copy purge fails, without touching the staging object', async () => {
    const logger = new Logger('t');
    jest.spyOn(logger, 'error').mockImplementation(() => undefined);
    jest.spyOn(logger, 'warn').mockImplementation(() => undefined);
    const remove = jest
      .fn()
      .mockResolvedValue({ data: [], error: { message: 'down' } });
    const prisma: any = {
      file_records: {
        findMany: jest.fn().mockResolvedValue([
          {
            id: 'r1',
            path: SAFE,
            tenant_id: T,
            promoted_path: 'tenant-1/promoted/r1/h',
          },
        ]),
        findFirst: jest.fn().mockResolvedValue(null),
        delete: jest.fn(),
        update: jest.fn(),
        updateMany: jest.fn(),
      },
      // GR-11: the hold check locks no rows here, so nothing is held.
      $queryRaw: jest.fn().mockResolvedValue([]),
      $transaction(run: (tx: unknown) => unknown) {
        return run(this);
      },
    };
    const out = await purgeExpiredFileObjects({
      prisma,
      client: { storage: { from: () => ({ remove }) } } as any,
      logger,
      bucket: 'b',
    });
    expect(out).toMatchObject({ purged: 0, failed: 1 });
    expect(remove).toHaveBeenCalledTimes(1);
    expect(remove).toHaveBeenCalledWith(['tenant-1/promoted/r1/h']);
  });
});
