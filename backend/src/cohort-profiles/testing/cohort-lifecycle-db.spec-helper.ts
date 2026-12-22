/**
 * TEST support: the real persistence for the feature-08 lifecycles, a whole
 * migration chain replayed into PGlite behind the real PrismaService. Only
 * host repo-contract suites may use it (the chain lives above backend/).
 */
import { resolve } from 'node:path';
import {
  startReleaseAuthorityDb,
  type ReleaseAuthorityDb,
} from '../../release-authority/testing/release-authority-pglite.fixtures';

/**
 * The PGlite socket drops its connection after some raised errors; one spent
 * query makes the pool open a fresh one before the next assertion.
 */
export async function reconnect(db: ReleaseAuthorityDb): Promise<void> {
  await db.prisma.$queryRawUnsafe('SELECT 1').catch(() => undefined);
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
