// Test support for the feature 24 lifecycle repo-contract specs: every committed
// migration replayed into an in-process PostgreSQL (PGlite), served over the
// wire protocol on a loopback port so the real Prisma client can run the real
// services against the real schema. Jest cannot load PGlite itself.
// stdout: one JSON line {"port": n, "files": n, "failures": [...]}.
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import process from 'node:process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { replayChain } from '../../../scripts/lib/pglite-whole-chain-replay.mjs';
import { oneReadyPerTurn } from '../release-authority/testing/pglite-one-ready-per-turn.mjs';

const backend = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
// pglite-socket is a dependency of the `prisma` CLI package, resolved from there.
const viaPrisma = createRequire(
  createRequire(join(backend, 'noop.js')).resolve('prisma/package.json'),
);
const viaDev = createRequire(viaPrisma.resolve('@prisma/dev'));
const { PGLiteSocketServer } = await import(
  pathToFileURL(viaDev.resolve('@electric-sql/pglite-socket')).href
);

const { db, files, failures } = await replayChain(
  join(backend, '..', 'supabase', 'migrations'),
);
await db.exec(
  "SET TIME ZONE 'UTC'; ALTER DATABASE postgres SET timezone TO 'UTC';",
);
oneReadyPerTurn(db);
const server = new PGLiteSocketServer({ db, port: 0, host: '127.0.0.1' });
await server.start();
const port = Number(String(server.getServerConn()).split(':').pop());
process.stdout.write(
  `${JSON.stringify({ port, files: files.length, failures })}\n`,
);
process.stdin.resume();
process.stdin.on('end', async () => {
  await server.stop();
  await db.close();
  process.exit(0);
});
