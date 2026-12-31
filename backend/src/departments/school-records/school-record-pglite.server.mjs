// TEST support: jest cannot load PGlite, so the database runs in this child
// process: the WHOLE committed migration chain replayed into an in-process
// PostgreSQL and served on a loopback port. Only synthetic rows are written.
// Inputs: MIGRATIONS_DIR and PGLITE_REPLAY_MODULE (required, given by the host
// repo-contract test). stdout: one JSON line {"port", "failures"}.
import { createRequire } from 'node:module';
import { createInterface } from 'node:readline';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import process from 'node:process';

const backend = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const viaPrisma = createRequire(
  createRequire(join(backend, 'noop.js')).resolve('prisma/package.json'),
);
const viaDev = createRequire(viaPrisma.resolve('@prisma/dev'));
const { PGLiteSocketServer } = await import(
  pathToFileURL(viaDev.resolve('@electric-sql/pglite-socket')).href
);
const { replayChain } = await import(
  pathToFileURL(process.env.PGLITE_REPLAY_MODULE).href
);

const { db, failures } = await replayChain(process.env.MIGRATIONS_DIR);
// Seeding writes rows without their parents (users, levels): replica role
// skips triggers and FKs until the test switches back to 'origin'.
await db.exec(
  "SET TIME ZONE 'UTC'; ALTER DATABASE postgres SET timezone TO 'UTC';",
);
const server = new PGLiteSocketServer({ db, port: 0, host: '127.0.0.1' });
await server.start();
const port = Number(String(server.getServerConn()).split(':').pop());
process.stdout.write(`${JSON.stringify({ port, failures })}\n`);
// Probes: one JSON line {"sql"} in, one {"rows"} or {"error"} line out. A
// refused statement over the wire protocol drops the socket, so the database's
// own refusals are observed here.
createInterface({ input: process.stdin }).on('line', async (line) => {
  let answer;
  try {
    const results = await db.exec(JSON.parse(line).sql);
    answer = { rows: results.flatMap((r) => r.rows) };
  } catch (error) {
    answer = { error: String(error?.message ?? error) };
  }
  process.stdout.write(`${JSON.stringify(answer)}\n`);
});
process.stdin.on('end', async () => {
  await server.stop();
  await db.close();
  process.exit(0);
});
