/**
 * INV-CONC-037 / INV-CONC-001: real-PostgreSQL proof for withNaturalKeyLock.
 *
 * Unit specs mock Prisma, so they cannot notice that `pg_advisory_xact_lock()`
 * returns `void` and that `$queryRaw` cannot deserialize a void column. This
 * suite runs the production helper against a runner-owned PostgreSQL database.
 */
import { PrismaPg } from '@prisma/adapter-pg';
import { Prisma, PrismaClient } from '@prisma/client';
import { Pool } from 'pg';
import { withNaturalKeyLock } from './natural-key-lock.helper';

function ownedDatabaseUrl(): string {
  const raw = process.env.BP_NATURAL_KEY_LOCK_POSTGRES_URL;
  if (!raw) throw new Error('BP_NATURAL_KEY_LOCK_POSTGRES_URL is required');
  const url = new URL(raw);
  if (
    !['localhost', '127.0.0.1', '::1'].includes(url.hostname) ||
    !/^brightpath_natural_key_lock_[a-z0-9_]+$/.test(url.pathname.slice(1))
  ) {
    throw new Error(
      'The natural-key lock proof requires its dedicated local database',
    );
  }
  return raw;
}

if (!process.env.BP_NATURAL_KEY_LOCK_POSTGRES_URL) {
  describe('natural-key lock PostgreSQL harness admission', () => {
    it('requires an explicitly supplied runner-owned database, without ambient fallback', () => {
      expect(ownedDatabaseUrl).toThrow(
        'BP_NATURAL_KEY_LOCK_POSTGRES_URL is required',
      );
    });
  });
}

// INV-VERIFY-014: behavioural cases register only against a real database; the
// owning runner floors their count so a skip can never read as a pass.
const describePg = process.env.BP_NATURAL_KEY_LOCK_POSTGRES_URL
  ? describe
  : (_name: string, _suite: () => void): void => undefined;

const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

// pg_locks spans the whole cluster; scope every probe to this database.
const CURRENT_DB_LOCKS = `database = (SELECT oid FROM pg_database WHERE datname = current_database())`;

describePg('withNaturalKeyLock against real PostgreSQL', () => {
  let pool: Pool;
  let prisma: PrismaClient;

  beforeAll(() => {
    pool = new Pool({ connectionString: ownedDatabaseUrl(), max: 8 });
    prisma = new PrismaClient({
      adapter: new PrismaPg(pool, { schema: 'public' }),
    });
  });

  afterAll(async () => {
    await prisma.$disconnect();
    await pool.end();
  });

  async function waitingAdvisoryLocks(): Promise<number> {
    const { rows } = await pool.query<{ n: string }>(
      `SELECT count(*)::text AS n FROM pg_locks
       WHERE locktype = 'advisory' AND NOT granted AND ${CURRENT_DB_LOCKS}`,
    );
    return Number(rows[0].n);
  }

  async function waitForWaiter(expected: number): Promise<void> {
    for (let i = 0; i < 100; i += 1) {
      if ((await waitingAdvisoryLocks()) === expected) return;
      await sleep(20);
    }
    throw new Error(`expected ${expected} waiting advisory lock(s)`);
  }

  it('bug witness: $queryRaw cannot read the void result of the advisory lock', async () => {
    await expect(
      prisma.$transaction(async (tx) =>
        tx.$queryRaw(
          Prisma.sql`SELECT pg_advisory_xact_lock(hashtextextended(${'bp-void-witness'}, 0))`,
        ),
      ),
    ).rejects.toThrow(/void/i);
  });

  it('acquires the transaction lock and returns the work result without error', async () => {
    await expect(
      withNaturalKeyLock(prisma, 'proof-runs', ['tenant-a', 1], async (tx) => {
        const { 0: row } = await tx.$queryRaw<
          Array<{ held: number }>
        >`SELECT count(*)::int AS held FROM pg_locks
          WHERE locktype = 'advisory' AND granted AND pid = pg_backend_pid()
            AND database = (SELECT oid FROM pg_database WHERE datname = current_database())`;
        return row.held;
      }),
    ).resolves.toBeGreaterThanOrEqual(1);
  });

  it('releases the lock when the transaction ends', async () => {
    await withNaturalKeyLock(prisma, 'proof-release', ['t'], async () => 1);
    await expect(
      pool
        .query(
          `SELECT 1 FROM pg_locks
           WHERE locktype = 'advisory' AND granted AND ${CURRENT_DB_LOCKS}`,
        )
        .then((r) => r.rowCount),
    ).resolves.toBe(0);
  });

  it('serializes two contenders on the same natural key', async () => {
    const events: string[] = [];
    let releaseFirst!: () => void;
    const firstMayFinish = new Promise<void>((r) => (releaseFirst = r));
    let firstEntered!: () => void;
    const firstIn = new Promise<void>((r) => (firstEntered = r));

    const first = withNaturalKeyLock(
      prisma,
      'proof-serial',
      ['tenant-a', 'same'],
      async () => {
        events.push('first:start');
        firstEntered();
        await firstMayFinish;
        events.push('first:end');
        return 'first';
      },
    );
    await firstIn;
    const second = withNaturalKeyLock(
      prisma,
      'proof-serial',
      ['tenant-a', 'same'],
      async () => {
        events.push('second:start');
        return 'second';
      },
    );

    // The database, not the application, holds the second contender back.
    // Always release the first transaction, even if an assertion throws, so it
    // cannot hang until Prisma's transaction timeout.
    try {
      await waitForWaiter(1);
      expect(events).toEqual(['first:start']);
    } finally {
      releaseFirst();
    }

    await expect(Promise.all([first, second])).resolves.toEqual([
      'first',
      'second',
    ]);
    expect(events).toEqual(['first:start', 'first:end', 'second:start']);
  });

  it('does not block contenders on different natural keys', async () => {
    let releaseFirst!: () => void;
    const firstMayFinish = new Promise<void>((r) => (releaseFirst = r));
    let firstEntered!: () => void;
    const firstIn = new Promise<void>((r) => (firstEntered = r));

    const first = withNaturalKeyLock(
      prisma,
      'proof-parallel',
      ['tenant-a', 'one'],
      async () => {
        firstEntered();
        await firstMayFinish;
        return 'one';
      },
    );
    await firstIn;
    await expect(
      withNaturalKeyLock(
        prisma,
        'proof-parallel',
        ['tenant-a', 'two'],
        async () => 'two',
      ),
    ).resolves.toBe('two');
    expect(await waitingAdvisoryLocks()).toBe(0);
    releaseFirst();
    await expect(first).resolves.toBe('one');
  });
});
