/** Feature 55 GR-11: a legacy purge whose transaction fails after the delete. */
import { Logger } from '@nestjs/common';
import { asPrisma } from '../../release-control/governed/testing/governed-memory.spec-helper';
import {
  StorageRemoveClient,
  StorageRemoveListClient,
  purgeExpiredFileObjects,
  purgeStoredObject,
} from '../files-storage-gc.helper';

const TENANT = 'tenant-1';
const BUCKET = 'uploads';
const rows = ['a', 'b'].map((id) => ({
  id,
  tenant_id: TENANT,
  path: `${TENANT}/document/${id}.pdf`,
}));

/** What the second listing says: the store's answer after the lost commit. */
type Listing = 'present' | 'absent' | 'silent';

/**
 * The nth transaction runs its work, then fails to commit. `heldAfterwards`
 * publishes a legal hold on the record's object once that commit is lost.
 */
function setup(
  failingCommit: number | number[],
  listing: Listing = 'silent',
  heldAfterwards = false,
  due: Array<(typeof rows)[number] & { promoted_path?: string }> = rows,
) {
  let commits = 0;
  let lost = false;
  const tx = {
    file_records: {
      findMany: jest.fn().mockResolvedValue(due),
      findFirst: jest.fn().mockResolvedValue(null),
      delete: jest.fn(async (_args: { where: { id: string } }) => ({})),
    },
    $queryRaw: jest.fn(async () =>
      lost && heldAfterwards
        ? [{ id: 'object-a', organization_id: null, legal_hold: true }]
        : [],
    ),
  };
  const prisma = asPrisma({
    ...tx,
    $transaction: async (run: (client: unknown) => Promise<unknown>) => {
      const result = await run(tx);
      commits += 1;
      if ([failingCommit].flat().includes(commits)) {
        lost = true;
        throw new Error('commit lost');
      }
      return result;
    },
  });
  const remove = jest.fn(async (_paths: string[]) => ({ error: null }));
  const list = jest.fn(
    async (_folder: string, options: { search: string; limit: number }) =>
      listing === 'silent'
        ? { data: null, error: { message: 'storage unavailable' } }
        : {
            data: listing === 'present' ? [{ name: options.search }] : [],
            error: null,
          },
  );
  const client: StorageRemoveListClient = {
    storage: { from: () => ({ remove, list }) },
  };
  const logged: string[] = [];
  const logger = new Logger('LegacyPurge');
  for (const level of ['log', 'warn', 'error'] as const)
    jest
      .spyOn(logger, level)
      .mockImplementation((line: string) => void logged.push(line));
  const dropped = () =>
    tx.file_records.delete.mock.calls.map(([args]) => args.where.id);
  return {
    prisma,
    client,
    logger,
    remove,
    list,
    logged,
    dropped,
    bucket: BUCKET,
  };
}

describe('GR-11 legacy purge after a lost commit', () => {
  it('counts the record failed, sweeps the rest and claims nothing kept', async () => {
    // Two hold checks in the scan come first, then one purge per record.
    const s = setup(3);
    expect(await purgeExpiredFileObjects(s)).toEqual({
      scanned: 2,
      purged: 1,
      failed: 1,
    });
    expect(s.remove).toHaveBeenCalledTimes(2);
    expect(s.logged.join('\n')).toContain('bytes may already be gone');
    expect(s.logged.join('\n')).not.toContain('STILL retrievable');
  });

  // The deletes of record "a": the lost one, then whatever the re-list decides.
  it('lists the bytes again and drops a record whose bytes are gone', async () => {
    const s = setup(3, 'absent');
    expect(await purgeExpiredFileObjects(s)).toEqual({
      scanned: 2,
      purged: 2,
      failed: 0,
    });
    expect(s.dropped()).toEqual(['a', 'a', 'b']);
    expect(s.remove).toHaveBeenCalledTimes(2);
  });

  it('keeps a record that is held over bytes no longer listed, for review', async () => {
    const s = setup(3, 'absent', true);
    expect(await purgeExpiredFileObjects(s)).toMatchObject({ failed: 1 });
    expect(s.dropped().filter((id) => id === 'a')).toHaveLength(1);
    expect(s.logged.join('\n')).toContain('manual review required');
  });

  it('keeps a record whose bytes are still listed', async () => {
    const s = setup(3, 'present');
    expect(await purgeExpiredFileObjects(s)).toEqual({
      scanned: 2,
      purged: 1,
      failed: 1,
    });
    expect(s.dropped()).toEqual(['a', 'b']);
  });

  it('keeps the record when the second transaction fails too, and sweeps on', async () => {
    const s = setup([3, 4], 'absent');
    expect(await purgeExpiredFileObjects(s)).toEqual({
      scanned: 2,
      purged: 1,
      failed: 1,
    });
    expect(s.logged.join('\n')).toContain('second failure');
  });

  it('keeps the record when the store cannot be listed', async () => {
    const s = setup(3, 'absent');
    const client: StorageRemoveClient = {
      storage: { from: () => ({ remove: s.remove }) },
    };
    expect(await purgeExpiredFileObjects({ ...s, client })).toEqual({
      scanned: 2,
      purged: 1,
      failed: 1,
    });
    expect(s.dropped()).toEqual(['a', 'b']);
    expect(s.logged.join('\n')).not.toContain('second failure');
  });

  const promoted = (path: string) => [
    { ...rows[0], promoted_path: path },
    rows[1],
  ];

  it('keeps a record while either of its two copies is still listed', async () => {
    const due = promoted(`${TENANT}/promoted/a.pdf`);
    const s = setup(3, 'absent', false, due);
    // The promoted copy is gone; the staging object "a.pdf" under document is not.
    s.list.mockImplementation(async (folder, options) => ({
      data: folder === `${TENANT}/document` ? [{ name: options.search }] : [],
      error: null,
    }));
    expect(await purgeExpiredFileObjects(s)).toMatchObject({ failed: 1 });
    expect(s.dropped()).toEqual(['a', 'b']);
  });

  it('lists only the safe path of a record whose promoted path is not', async () => {
    const due = promoted('tenant-2/promoted/a.pdf');
    const s = setup(3, 'absent', false, due);
    expect(await purgeExpiredFileObjects(s)).toMatchObject({ failed: 0 });
    expect(s.list.mock.calls.map(([folder]) => folder)).toEqual([
      `${TENANT}/document`,
    ]);
  });

  it('a single purge does not claim bytes it may have deleted are kept', async () => {
    const s = setup(1);
    expect(
      await purgeStoredObject({
        ...s,
        tenantId: TENANT,
        path: rows[0].path,
      }),
    ).toBe('failed');
    expect(s.remove).toHaveBeenCalledTimes(1);
    expect(s.logged.join('\n')).toContain('commit lost');
    expect(s.logged.join('\n')).not.toContain('STILL retrievable');
  });
});
