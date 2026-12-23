/** Feature 55 GR-11: a legacy purge whose transaction fails after the delete. */
import type { Logger } from '@nestjs/common';
import type { SupabaseClient } from '@supabase/supabase-js';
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
  const remove = jest.fn().mockResolvedValue({ error: null });
  const client = {
    storage: { from: () => ({ remove }) },
  } as Pick<SupabaseClient, 'storage'> as SupabaseClient;
  const logged: string[] = [];
  const write = (line: string) => void logged.push(line);
  const logger = { log: write, warn: write, error: write } as Pick<
    Logger,
    'log' | 'warn' | 'error'
  > as Logger;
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
