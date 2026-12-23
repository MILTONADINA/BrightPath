/**
 * TEST support: the real PrismaService over `pg` against the migrated
 * in-process PostgreSQL of school-record-pglite.server.mjs.
 */
import { spawn } from 'node:child_process';
import { join } from 'node:path';
import { createInterface } from 'node:readline';
import { PrismaService } from '../../prisma/prisma.service';

const REPO_ROOT = join(__dirname, '../../../..');

export async function startSchoolRecordDb() {
  const child = spawn(
    process.execPath,
    [join(__dirname, 'school-record-pglite.server.mjs')],
    {
      stdio: ['pipe', 'pipe', 'inherit'],
      env: {
        ...process.env,
        MIGRATIONS_DIR: join(REPO_ROOT, 'supabase/migrations'),
        PGLITE_REPLAY_MODULE: join(
          REPO_ROOT,
          'scripts/lib/pglite-whole-chain-replay.mjs',
        ),
      },
    },
  );
  const lines = createInterface({ input: child.stdout })[
    Symbol.asyncIterator
  ]();
  const nextLine = async <T>(): Promise<T> => {
    const line = await lines.next();
    if (line.done) throw new Error('PGlite server exited early');
    return JSON.parse(line.value) as T;
  };
  const ready = await nextLine<{
    port: number;
    failures: { file: string; error: string }[];
  }>();
  /** Runs one statement inside the server; a refusal comes back as `error`. */
  const probe = async (
    sql: string,
  ): Promise<{ rows?: Record<string, unknown>[]; error?: string }> => {
    child.stdin.write(`${JSON.stringify({ sql })}\n`);
    return nextLine();
  };
  process.env.DATABASE_URL = `postgresql://postgres@127.0.0.1:${ready.port}/postgres`;
  process.env.PG_POOL_MAX = '1';
  const prisma = new PrismaService();
  await prisma.$connect();
  return {
    prisma,
    probe,
    failures: ready.failures,
    stop: async () => {
      await prisma.$disconnect();
      child.stdin.end();
      await new Promise<void>((resolve) => {
        if (child.exitCode !== null) resolve();
        else child.once('exit', () => resolve());
      });
    },
  };
}
