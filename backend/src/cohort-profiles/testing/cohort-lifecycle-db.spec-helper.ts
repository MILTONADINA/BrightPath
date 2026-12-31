/**
 * TEST support: the real persistence for the feature-08 lifecycles, a whole
 * migration chain replayed into PGlite behind the real PrismaService. Only
 * host repo-contract suites may use it (the chain lives above backend/).
 */
import { resolve } from 'node:path';
import type { Prisma } from '@prisma/client';
import { injectedPrisma } from '../../auth/duty-conflicts/injected-double.spec-helper';
import type { PrismaService } from '../../prisma/prisma.service';
import {
  startReleaseAuthorityDb,
  type ReleaseAuthorityDb,
} from '../../release-authority/testing/release-authority-pglite.fixtures';

/**
 * The PGlite socket server desynchronises or drops its one connection after a
 * statement raises. Call this after every expected database error: it spends
 * queries until the pool answers two in a row.
 */
export async function reconnect(db: ReleaseAuthorityDb): Promise<void> {
  let healthy = 0;
  for (let attempt = 0; attempt < 8 && healthy < 2; attempt += 1) {
    healthy = await db.prisma.$queryRaw<{ ok: number }[]>`SELECT 1 AS ok`
      .then((rows) => (rows?.[0]?.ok === 1 ? healthy + 1 : 0))
      .catch(() => 0);
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  if (healthy < 2) throw new Error('PGlite connection did not recover');
}

/** Bounds a read that states no `take` of its own. */
const READER_TAKE = 100;

/**
 * The same database for a reader that goes on after a statement raised inside
 * one of its calls: the server drops its one connection then, so it is
 * recovered before the error reaches the reader, as a real server would have
 * kept it. Only the reads of the membership readers are offered.
 */
export function readerSurvivingRaisedStatements(
  db: ReleaseAuthorityDb,
): Promise<PrismaService> {
  const recovered = async <T>(read: () => PromiseLike<T>): Promise<T> => {
    try {
      return await read();
    } catch (error) {
      await reconnect(db);
      throw error;
    }
  };
  return injectedPrisma({
    $queryRaw: (query: Prisma.Sql) =>
      recovered(() => db.prisma.$queryRaw(query)),
    cohort_membership_versions: {
      findMany: (args: Prisma.cohort_membership_versionsFindManyArgs) =>
        recovered(() =>
          db.prisma.cohort_membership_versions.findMany({
            ...args,
            take: args.take ?? READER_TAKE,
          }),
        ),
    },
    cohort_members: db.prisma.cohort_members,
  });
}

export function startCohortLifecycleDb(): Promise<ReleaseAuthorityDb> {
  process.env.MIGRATIONS_DIR = resolve(
    __dirname,
    '../../../../supabase/migrations',
  );
  process.env.PGLITE_REPLAY_MODULE = resolve(
    __dirname,
    '../../../../scripts/lib/pglite-whole-chain-replay.mjs',
  );
  return startReleaseAuthorityDb('boot-sign-in');
}
