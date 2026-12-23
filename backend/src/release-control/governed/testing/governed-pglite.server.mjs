// TEST support (feature 55 GR-AC6): the repository's whole migration chain on an
// in-process PostgreSQL (PGlite), reachable over the wire protocol on loopback
// so the real Prisma client runs the real queries against the real constraints.
// argv: <repository root>. stdout: one JSON line. Ends when stdin closes.
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import process from 'node:process';

const root = process.argv[2];
const { replayChain } = await import(
  pathToFileURL(join(root, 'scripts/lib/pglite-whole-chain-replay.mjs')).href
);
// pglite-socket is a dependency of the `prisma` CLI package, resolved from there.
const viaPrisma = createRequire(
  createRequire(join(root, 'backend/noop.js')).resolve('prisma/package.json'),
);
const { PGLiteSocketServer } = await import(
  pathToFileURL(
    createRequire(viaPrisma.resolve('@prisma/dev')).resolve(
      '@electric-sql/pglite-socket',
    ),
  ).href
);

const { db, failures } = await replayChain(join(root, 'supabase/migrations'));
await db.exec(
  "SET TIME ZONE 'UTC'; ALTER DATABASE postgres SET timezone TO 'UTC';",
);
const server = new PGLiteSocketServer({ db, port: 0, host: '127.0.0.1' });
await server.start();
const port = Number(String(server.getServerConn()).split(':').pop());
process.stdout.write(`${JSON.stringify({ port, failures })}\n`);
process.stdin.resume();
process.stdin.on('end', async () => {
  await server.stop();
  await db.close();
  process.exit(0);
});
