/**
 * TEST support: the REAL release-authority persistence (PrismaService over
 * `pg`) against a real PostgreSQL (PGlite) that holds the repository's own
 * migrations, so triggers, CAS and the fence run, not a fake. Excluded from
 * the production build (tsconfig.build.json: src/** /testing/**).
 */
import { spawn } from 'node:child_process';
import { join } from 'node:path';
import { PrismaService } from '../../prisma/prisma.service';

export interface ReleaseAuthorityDb {
  prisma: PrismaService;
  stop(): Promise<void>;
}

export async function startReleaseAuthorityDb(
  profile:
    | 'release-authority'
    | 'release-control'
    | 'boot-sign-in' = 'release-authority',
): Promise<ReleaseAuthorityDb> {
  const child = spawn(
    process.execPath,
    [join(__dirname, 'release-authority-pglite.server.mjs')],
    {
      stdio: ['pipe', 'pipe', 'inherit'],
      env: { ...process.env, RELEASE_AUTHORITY_PGLITE_PROFILE: profile },
    },
  );
  const port = await new Promise<number>((resolve, reject) => {
    let buffer = '';
    child.once('error', reject);
    child.once('exit', () => reject(new Error('PGlite server exited early')));
    child.stdout.on('data', (chunk: Buffer) => {
      buffer += chunk.toString('utf8');
      const line = buffer.split('\n')[0];
      if (buffer.includes('\n'))
        resolve((JSON.parse(line) as { port: number }).port);
    });
  });
  process.env.DATABASE_URL = `postgresql://postgres@127.0.0.1:${port}/postgres`;
  process.env.PG_POOL_MAX = '1';
  const prisma = new PrismaService();
  await prisma.$connect();
  return {
    prisma,
    stop: async () => {
      await prisma.$disconnect();
      child.removeAllListeners('exit');
      child.stdin.end();
      await new Promise<void>((resolve) => {
        if (child.exitCode !== null) resolve();
        else child.once('exit', () => resolve());
      });
    },
  };
}
