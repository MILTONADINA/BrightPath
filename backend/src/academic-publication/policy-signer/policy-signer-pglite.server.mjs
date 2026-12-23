// TEST support (PPS-5/PPS-6). Jest cannot load PGlite, so a real PostgreSQL
// holding the repository's whole migration chain runs in this child process.
// It replays the chain up to the migration before the drafter column, records
// policy rows as the previous release left them, applies the rest of the chain
// and serves the database on a loopback port.
// stdout: one JSON line. The process ends when stdin closes.
import { createRequire } from 'node:module';
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { randomUUID } from 'node:crypto';
import assert from 'node:assert/strict';
import process from 'node:process';

const DRAFTER_MIGRATION = '20261223013000_publication_policy_drafter.sql';
const backend = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
const root = resolve(backend, '..');
const migrations = join(root, 'supabase/migrations');
const viaPrisma = createRequire(
  createRequire(join(backend, 'noop.js')).resolve('prisma/package.json'),
);
const viaDev = createRequire(viaPrisma.resolve('@prisma/dev'));
const { PGLiteSocketServer } = await import(
  pathToFileURL(viaDev.resolve('@electric-sql/pglite-socket')).href
);
const { replayChain, MIGRATION_FILE } = await import(
  pathToFileURL(join(root, 'scripts/lib/pglite-whole-chain-replay.mjs')).href
);

const chain = readdirSync(migrations)
  .filter((file) => MIGRATION_FILE.test(file))
  .sort();
const at = chain.indexOf(DRAFTER_MIGRATION);
assert.ok(at > 0, `${DRAFTER_MIGRATION} is not in the chain`);
const { db, failures } = await replayChain(migrations, { upTo: chain[at - 1] });
assert.deepEqual(failures, []);
await db.exec(
  "SET TIME ZONE 'UTC'; ALTER DATABASE postgres SET timezone TO 'UTC';",
);

const tenantId = randomUUID();
const schoolId = randomUUID();
const otherSchoolId = randomUUID();
await db.query(
  `INSERT INTO public.tenants (id, name, type, slug, country_code)
   VALUES ($1::uuid, 'Policy fixture', 'school', $1::uuid::text, 'KE')`,
  [tenantId],
);
for (const id of [schoolId, otherSchoolId]) {
  await db.transaction(async (tx) => {
    await tx.query(
      `INSERT INTO public.organizations (id, tenant_id, name, type, is_active)
       VALUES ($1, $2, 'Policy school', 'school', true)`,
      [id, tenantId],
    );
    await tx.query(
      `INSERT INTO public.schools (tenant_id, organization_id, name, type, level)
       VALUES ($1, $2, 'Policy school', 'k12', 'secondary')`,
      [tenantId, id],
    );
  });
}
// Audit rows reference public.users, so each acting principal exists there.
const principals = Array.from({ length: 8 }, () => randomUUID());
for (const id of principals) {
  await db.query(
    `INSERT INTO public.users (id, email, first_name, last_name)
     VALUES ($1::uuid, $1::uuid::text || '@example.test', 'Policy', 'Holder')`,
    [id],
  );
}
// As the previous release wrote them: one signed version and one open draft.
for (const [version, signed] of [
  [1, true],
  [2, false],
]) {
  await db.query(
    `INSERT INTO public.academic_publication_policies
       (tenant_id, organization_id, version, moderation_required, appeal_enabled,
        signed_by, signed_at)
     VALUES ($1, $2, $3, false, false, $4, $5)`,
    [
      tenantId,
      schoolId,
      version,
      signed ? randomUUID() : null,
      signed ? '2026-12-01T00:00:00Z' : null,
    ],
  );
}
const snapshot = async () =>
  (
    await db.query(
      `SELECT to_jsonb(p) - 'drafted_by' AS row
         FROM public.academic_publication_policies p ORDER BY version`,
    )
  ).rows.map((entry) => entry.row);
const before = await snapshot();
for (const file of chain.slice(at))
  await db.exec(readFileSync(join(migrations, file), 'utf8'));
const after = await snapshot();

// The server's own limit is 1. After a database error the pool may open its
// next connection before the server has let go of the old one, which the
// default refuses ("Connection terminated unexpectedly" in the next test).
const server = new PGLiteSocketServer({
  db,
  port: 0,
  host: '127.0.0.1',
  maxConnections: 10,
});
await server.start();
const port = Number(String(server.getServerConn()).split(':').pop());
process.stdout.write(
  `${JSON.stringify({ port, tenantId, schoolId, otherSchoolId, principals, before, after })}\n`,
);
process.stdin.resume();
process.stdin.on('end', async () => {
  await server.stop();
  await db.close();
  process.exit(0);
});
