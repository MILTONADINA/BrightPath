/** Feature 55 GR-11: a legacy purge whose transaction fails after the delete. */
import { Logger } from '@nestjs/common';
import { createClient } from '@supabase/supabase-js';
import { asPrisma } from '../../release-control/governed/testing/governed-memory.spec-helper';
import {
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

/** The nth transaction runs its work, then fails to commit. */
function setup(failingCommit: number) {
  let commits = 0;
  const tx = {
    file_records: {
      findMany: jest.fn().mockResolvedValue(rows),
      findFirst: jest.fn().mockResolvedValue(null),
      delete: jest.fn().mockResolvedValue({}),
    },
    $queryRaw: jest.fn().mockResolvedValue([]),
  };
  const prisma = asPrisma({
    ...tx,
    $transaction: async (run: (client: unknown) => Promise<unknown>) => {
      const result = await run(tx);
      commits += 1;
      if (commits === failingCommit) throw new Error('commit lost');
      return result;
    },
  });
  // A real client with its two storage calls replaced; nothing is reached.
  const client = createClient('http://127.0.0.1:1', 'test-key');
  const bucket = client.storage.from(BUCKET);
  const remove = jest
    .spyOn(bucket, 'remove')
    .mockResolvedValue({ data: [], error: null });
  jest.spyOn(client.storage, 'from').mockReturnValue(bucket);
  const logged: string[] = [];
  const logger = new Logger('LegacyPurge');
  for (const level of ['log', 'warn', 'error'] as const)
    jest
      .spyOn(logger, level)
      .mockImplementation((line: string) => void logged.push(line));
  return { prisma, client, logger, remove, logged, bucket: BUCKET };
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
