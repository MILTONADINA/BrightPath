/**
 * Feature 30 FR-056 / AS-R3-AC2: the durable roster mark against a real
 * PostgreSQL (PGlite) that replays the whole migration chain. Every question
 * builds a new store and resolver, as a restarted instance does: nothing but
 * the database carries the mark from one question to the next.
 */
import { resolve } from 'node:path';
import { Logger } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import {
  startReleaseAuthorityDb,
  type ReleaseAuthorityDb,
} from '../../release-authority/testing/release-authority-pglite.fixtures';
import type { OperatorRoster } from './authority-source.ports';
import { AuthoritySourceResolver } from './authority-source.resolver';
import { operatorGrantTables } from './authority-source.operator-grant.spec-helper';
import { rosterFixture } from './authority-source.spec-helper';
import { PrismaOperatorRosterMark } from './operator-roster-mark.store';

jest.setTimeout(180_000);

let db: ReleaseAuthorityDb;
let prisma: PrismaService;
const saved = { ...process.env };

beforeAll(async () => {
  jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
  process.env.MIGRATIONS_DIR = resolve(
    __dirname,
    '../../../../supabase/migrations',
  );
  process.env.PGLITE_REPLAY_MODULE = resolve(
    __dirname,
    '../../../../scripts/lib/pglite-whole-chain-replay.mjs',
  );
  db = await startReleaseAuthorityDb('boot-sign-in');
  prisma = db.prisma;
});
afterAll(async () => {
  await db.stop();
  process.env = saved;
  jest.restoreAllMocks();
});

/** A roster that is valid now, signed with its own throwaway key. */
function roster(sequence: number, personId = 'op-1'): OperatorRoster {
  const now = Date.now();
  return rosterFixture({
    sequence,
    personId,
    capabilities: ['profile.budget.record', 'release.manifest.read'],
    issuedAt: new Date(now - 60_000),
    expiresAt: new Date(now + 3_600_000),
    entry: {
      effective_from: new Date(now - 60_000).toISOString(),
      expires_at: new Date(now + 3_600_000).toISOString(),
    },
  }).current();
}

function ask(current: OperatorRoster, capability: string) {
  const profile = { status: 'active', archived_at: null };
  const stored = operatorGrantTables(() => ['op-1']); // FR-094
  return new AuthoritySourceResolver(
    {
      ...stored,
      profiles: {
        ...stored.profiles,
        findFirst: () => Promise.resolve(profile),
      },
    } as never,
    undefined,
    undefined,
    undefined,
    { current: () => Promise.resolve(current) },
    new PrismaOperatorRosterMark(prisma),
  ).decide({ capability, personId: 'op-1' });
}

const WRITE = 'profile.budget.record';
const READ = 'release.manifest.read';
const refused = (reason: string) => ({ granted: false, reason });
const rows = () =>
  prisma.$queryRawUnsafe<{ sequence: bigint }[]>(
    'SELECT sequence FROM public.platform_operator_roster_marks ORDER BY sequence',
  );
const stored = async () => (await rows()).map((r) => Number(r.sequence));

describe('AS-R3-AC2 durable roster mark', () => {
  const one = roster(1);
  const two = roster(2);

  it('refuses a read while nothing is recorded, and records nothing', async () => {
    await expect(ask(one, READ)).resolves.toEqual(
      refused('ROSTER_SEQUENCE_UNKNOWN'),
    );
    await expect(stored()).resolves.toEqual([]);
  });

  it('records on a write path, then admits a read of exactly that roster', async () => {
    await expect(ask(one, WRITE)).resolves.toEqual({ granted: true });
    await expect(ask(one, READ)).resolves.toEqual({ granted: true });
    await expect(stored()).resolves.toEqual([1]);
  });

  it('refuses a newer roster on a read path without raising the mark', async () => {
    await expect(ask(two, READ)).resolves.toEqual(
      refused('ROSTER_SEQUENCE_UNKNOWN'),
    );
    await expect(stored()).resolves.toEqual([1]);
  });

  it('refuses an older roster after a restart', async () => {
    await expect(ask(two, WRITE)).resolves.toEqual({ granted: true });
    await expect(ask(one, WRITE)).resolves.toEqual(
      refused('ROSTER_SUPERSEDED'),
    );
    await expect(ask(one, READ)).resolves.toEqual(refused('ROSTER_SUPERSEDED'));
    await expect(stored()).resolves.toEqual([1, 2]);
  });

  it('refuses another roster at the recorded order after a restart', async () => {
    const other = roster(2, 'op-1');
    await expect(ask(other, WRITE)).resolves.toEqual(
      refused('ROSTER_SUPERSEDED'),
    );
    await expect(ask(two, WRITE)).resolves.toEqual({ granted: true });
    await expect(stored()).resolves.toEqual([1, 2]);
  });

  it.each([
    ['anon', []],
    ['authenticated', []],
    ['service_role', ['SELECT', 'INSERT']],
  ])('gives the %s role exactly %j', async (role, granted) => {
    const held: string[] = [];
    for (const right of ['SELECT', 'INSERT', 'UPDATE', 'DELETE', 'TRUNCATE']) {
      const [row] = await prisma.$queryRawUnsafe<{ held: boolean }[]>(
        `SELECT has_table_privilege('${role}', 'public.platform_operator_roster_marks', '${right}') AS held`,
      );
      if (row.held) held.push(right);
    }
    expect(held).toEqual(granted);
  });

  it.each([
    'UPDATE public.platform_operator_roster_marks SET sequence = 1 WHERE sequence = 2',
    'DELETE FROM public.platform_operator_roster_marks',
    'TRUNCATE public.platform_operator_roster_marks',
  ])('refuses the table owner too: %s', async (sql) => {
    await expect(
      refusedBy('insufficient_privilege', sql),
    ).resolves.toBeDefined();
    await expect(stored()).resolves.toEqual([1, 2]);
  });

  it('has row security on and refuses a malformed row', async () => {
    const [table] = await prisma.$queryRawUnsafe<{ relrowsecurity: boolean }[]>(
      `SELECT relrowsecurity FROM pg_class WHERE oid = 'public.platform_operator_roster_marks'::regclass`,
    );
    expect(table.relrowsecurity).toBe(true);
    for (const values of [`0, repeat('a', 64)`, `7, 'short'`]) {
      await expect(
        refusedBy(
          'check_violation',
          `INSERT INTO public.platform_operator_roster_marks (sequence, digest) VALUES (${values})`,
        ),
      ).resolves.toBeDefined();
    }
    await expect(stored()).resolves.toEqual([1, 2]);
  });
});

/**
 * Runs a statement that must fail with exactly this condition. The failure is
 * caught inside the database (the test socket server drops its connection on
 * some errors); a statement that succeeds, or fails otherwise, rejects.
 */
function refusedBy(condition: string, sql: string) {
  return prisma.$executeRawUnsafe(
    `DO $probe$ BEGIN ${sql}; RAISE EXCEPTION 'not refused'; EXCEPTION WHEN ${condition} THEN NULL; END $probe$`,
  );
}
