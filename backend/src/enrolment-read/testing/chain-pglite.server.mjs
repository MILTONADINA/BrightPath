// TEST support: a real PostgreSQL (PGlite) holding the WHOLE committed migration
// chain, reachable over the wire protocol so the real PrismaService can use it.
// stdout: one JSON line {"port": n}. The process ends when stdin closes.
//
// pglite-socket 0.1.3 runs one protocol message at a time, so after an error in
// an extended-protocol sequence it still answers the pipelined messages, and the
// pg client reads them as replies to its NEXT statement. PostgreSQL discards
// everything up to Sync instead; the wrapper below does the same, which is what
// lets a test assert a refusal and keep using the connection.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import process from 'node:process';
import { fileURLToPath, pathToFileURL } from 'node:url';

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

const replay = await replayChain(process.env.MIGRATIONS_DIR);
assert.deepEqual(replay.failures, []);
const db = replay.db;
await db.exec(
  "SET TIME ZONE 'UTC'; ALTER DATABASE postgres SET timezone TO 'UTC';",
);

const SYNC = 'S'.charCodeAt(0);
const EXTENDED = new Set([...'PBDECH'].map((c) => c.charCodeAt(0)));
const ERROR = 'E'.charCodeAt(0);
const READY = 'Z'.charCodeAt(0);

/** The backend messages in one chunk, each with its type byte. */
function split(chunk) {
  const parts = [];
  for (let at = 0; at + 5 <= chunk.length; ) {
    const length =
      1 + new DataView(chunk.buffer, chunk.byteOffset + at + 1, 4).getInt32(0);
    parts.push({ type: chunk[at], bytes: chunk.subarray(at, at + length) });
    at += length;
  }
  return parts;
}

let skipping = false;
const skippingUntilSync = {
  get waitReady() {
    return db.waitReady;
  },
  isInTransaction: () => db.isInTransaction(),
  exec: (sql) => db.exec(sql),
  runExclusive: (work) => db.runExclusive(work),
  async execProtocolRawStream(message, options) {
    const type = message[0];
    if (skipping && type !== SYNC) return;
    skipping = false;
    // A reply may arrive in pieces; parse it only once it is whole.
    const chunks = [];
    await db.execProtocolRawStream(message, {
      ...options,
      onRawData: (chunk) => chunks.push(Uint8Array.from(chunk)),
    });
    const reply = Buffer.concat(chunks);
    if (!EXTENDED.has(type)) return options.onRawData(reply);
    for (const part of split(reply)) {
      if (part.type === ERROR) skipping = true;
      // Only Sync may answer ReadyForQuery.
      if (part.type !== READY) options.onRawData(part.bytes);
    }
  },
};

const server = new PGLiteSocketServer({
  db: skippingUntilSync,
  port: 0,
  host: '127.0.0.1',
  // pg drops a client whose query failed and dials again before the server has
  // released the old socket; the default limit of 1 would refuse that dial.
  maxConnections: 16,
});
await server.start();
const port = Number(String(server.getServerConn()).split(':').pop());
process.stdout.write(`${JSON.stringify({ port })}\n`);
process.stdin.resume();
process.stdin.on('end', async () => {
  await server.stop();
  await db.close();
  process.exit(0);
});
