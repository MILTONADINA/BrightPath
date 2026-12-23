// TEST support (FR-027). A real PostgreSQL (PGlite) holding the whole migration
// chain, on a loopback port, in a child process because Jest cannot load PGlite.
// stdout: one line, the port number. The process ends when stdin closes.
// Inputs (required): MIGRATIONS_DIR and PGLITE_REPLAY_MODULE.
//
// Why not the release-authority server: pglite-socket hands the backend one wire
// message per call, so after an error in an extended-protocol batch the rest of
// the batch is still run and its replies reach the client out of step (a unique
// violation then corrupts the next query). PostgreSQL discards everything after
// the error until Sync; this server restores that rule.
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';
import process from 'node:process';

const backend = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const directory = process.env.MIGRATIONS_DIR;
const replayModule = process.env.PGLITE_REPLAY_MODULE;
if (!directory || !replayModule)
  throw new Error('MIGRATIONS_DIR and PGLITE_REPLAY_MODULE are required');
const viaPrisma = createRequire(
  createRequire(join(backend, 'noop.js')).resolve('prisma/package.json'),
);
const viaDev = createRequire(viaPrisma.resolve('@prisma/dev'));
const { PGLiteSocketServer } = await import(
  pathToFileURL(viaDev.resolve('@electric-sql/pglite-socket')).href
);
const { replayChain } = await import(pathToFileURL(replayModule).href);

const { db, failures } = await replayChain(directory);
assert.deepEqual(failures, []);
await db.exec(
  "SET TIME ZONE 'UTC'; ALTER DATABASE postgres SET timezone TO 'UTC';",
);

const EXTENDED = new Set(['P', 'B', 'D', 'E', 'C', 'H']);
const run = db.execProtocolRawStream.bind(db);
let discarding = false;
db.execProtocolRawStream = async (message, options) => {
  const type = String.fromCharCode(message[0]);
  if (type === 'S') discarding = false;
  else if (discarding) return;
  if (!EXTENDED.has(type)) return run(message, options);
  const chunks = [];
  await run(message, {
    ...options,
    onRawData: (chunk) => chunks.push(Buffer.from(chunk)),
  });
  const reply = Buffer.concat(chunks);
  const kept = [];
  for (let at = 0; at < reply.length;) {
    const end = at + 1 + reply.readInt32BE(at + 1);
    const code = String.fromCharCode(reply[at]);
    if (code === 'E') discarding = true;
    // ReadyForQuery belongs to Sync, never to the failed message itself.
    if (code !== 'Z') kept.push(reply.subarray(at, end));
    at = end;
  }
  options.onRawData(new Uint8Array(Buffer.concat(kept)));
};

const server = new PGLiteSocketServer({ db, port: 0, host: '127.0.0.1' });
await server.start();
const port = Number(String(server.getServerConn()).split(':').pop());
process.stdout.write(`${port}\n`);
process.stdin.resume();
process.stdin.on('end', async () => {
  await server.stop();
  await db.close();
  process.exit(0);
});
