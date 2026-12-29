// TEST support (ADR-007 practice path). Jest cannot load PGlite (it needs
// --experimental-vm-modules), so the release-authority tables live in a child
// process: a real PostgreSQL (PGlite) with the repository's own migrations,
// reachable over the PostgreSQL wire protocol on a loopback port. The real
// ReleaseAuthorityStore (Prisma + pg) connects to it; nothing is mocked.
// stdout: one JSON line {"port": n}. The process ends when stdin closes.
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';
import process from 'node:process';

const here = dirname(fileURLToPath(import.meta.url));
const backend = join(here, '..', '..', '..');
const migrations = join(
  backend,
  'test/fixtures/canonical-mount/supabase/migrations',
);
// pglite-socket is a dependency of the `prisma` CLI package, resolved from there.
const viaPrisma = createRequire(
  createRequire(join(backend, 'noop.js')).resolve('prisma/package.json'),
);
const viaDev = createRequire(viaPrisma.resolve('@prisma/dev'));
const { PGlite } = await import(
  pathToFileURL(viaDev.resolve('@electric-sql/pglite')).href
);
const { PGLiteSocketServer } = await import(
  pathToFileURL(viaDev.resolve('@electric-sql/pglite-socket')).href
);

const wholeChain =
  process.env.RELEASE_AUTHORITY_PGLITE_PROFILE === 'boot-sign-in';
// Only the host repo-contract suite replays the whole chain. Its external
// inputs are explicit and required, never a fallback above the Jest mount.
async function replayHostChain() {
  const directory = process.env.MIGRATIONS_DIR;
  const module = process.env.PGLITE_REPLAY_MODULE;
  if (!directory || !module)
    throw new Error(
      'boot-sign-in requires MIGRATIONS_DIR and PGLITE_REPLAY_MODULE',
    );
  const { replayChain } = await import(pathToFileURL(module).href);
  return replayChain(directory);
}
const replay = wholeChain ? await replayHostChain() : null;
if (replay) assert.deepEqual(replay.failures, []);
const db = replay?.db ?? (await PGlite.create());
// PGlite takes the host's zone; the pg driver adapter then reads `now()` hours off.
// A real database clock is UTC here, so the test one is too.
await db.exec(
  "SET TIME ZONE 'UTC'; ALTER DATABASE postgres SET timezone TO 'UTC';",
);
// Minimal stand-ins for what the release-authority migrations reference.
if (!wholeChain) {
  await db.exec(`CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;
  CREATE TABLE public.tenants (id uuid PRIMARY KEY);
  CREATE TABLE public.organizations (id uuid PRIMARY KEY);`);
  for (const name of [
    '20261118140000_release_authority_control_plane',
    '20261122190000_release_authority_boot_installations',
    '20261122200000_adr007_control_plane_completion',
  ])
    await db.exec(readFileSync(join(migrations, `${name}.sql`), 'utf8'));
  // ADR-007 Amendment 4 release-control runtime: modelled identity/grant tables,
  // then the repository's own migrations for the constraints under test.
  if (process.env.RELEASE_AUTHORITY_PGLITE_PROFILE === 'release-control') {
    await db.exec(
      readFileSync(join(here, 'release-control-runtime.pglite.sql'), 'utf8'),
    );
    for (const name of [
      '20261110124409_42_session_elevations',
      '20261120150000_42_session_elevations_platform_scope',
      '20261209042939_bff_session_authority_snapshot',
      '20261209110000_42_session_elevations_release_control_purpose',
      '20261209110200_42_session_elevations_release_control_binding',
      '20261209110100_30_access_grants_release_owner_role',
      '20261118120000_30_platform_grant_revocations',
      '20261209110300_30_release_owner_grant_revocation',
      // Prisma session creates return the current SEC-061 family columns.
      '20261213080000_sec061_refresh_family',
    ])
      await db.exec(readFileSync(join(migrations, `${name}.sql`), 'utf8'));
  }

  if (process.env.RELEASE_AUTHORITY_PGLITE_PROFILE !== 'release-control')
    await db.exec(`CREATE SCHEMA auth;
  CREATE TABLE auth.users (id uuid PRIMARY KEY);
  CREATE TABLE public.profiles (id uuid PRIMARY KEY, status text, archived_at timestamptz);
  CREATE TABLE public.control_plane_audit_facts (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(), action varchar(64) NOT NULL,
    resource_type varchar(64) NOT NULL, resource_id uuid, outcome_code varchar(64) NOT NULL,
    actor_id uuid, details jsonb NOT NULL DEFAULT '{}', created_at timestamptz NOT NULL DEFAULT now()
  );`);
  await db.exec(
    readFileSync(
      join(
        migrations,
        '20261210123000_release_authority_first_publication_bootstrap.sql',
      ),
      'utf8',
    ),
  );
}

// PostgreSQL answers a refused extended-protocol statement with the error and
// one ReadyForQuery, at Sync. PGlite adds one straight after the error, which
// the driver takes as its turn: the next query then fails on a stray reply and
// the route under test answers 500. Only Sync and a simple query may end a turn.
const ENDS_A_TURN = new Set(['S', 'Q'].map((type) => type.charCodeAt(0)));
const READY = 'Z'.charCodeAt(0);
const raw = db.execProtocolRawStream.bind(db);
db.execProtocolRawStream = async (message, { onRawData, ...options }) => {
  // The start-up packet has no type byte and begins with a zero length byte.
  if (message[0] === 0 || ENDS_A_TURN.has(message[0]))
    return raw(message, { ...options, onRawData });
  const chunks = [];
  await raw(message, {
    ...options,
    onRawData: (chunk) => chunks.push(Buffer.from(chunk)),
  });
  const answer = Buffer.concat(chunks);
  const kept = [];
  for (let at = 0; at < answer.length; ) {
    const end = at + 1 + answer.readInt32BE(at + 1);
    if (answer[at] !== READY) kept.push(answer.subarray(at, end));
    at = end;
  }
  if (kept.length > 0) onRawData(Buffer.concat(kept));
};

const server = new PGLiteSocketServer({ db, port: 0, host: '127.0.0.1' });
await server.start();
const port = Number(String(server.getServerConn()).split(':').pop());
process.stdout.write(`${JSON.stringify({ port })}\n`);
process.stdin.resume();
process.stdin.on('end', async () => {
  await server.stop();
  await db.close();
  process.exit(0);
});
