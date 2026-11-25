// Run: node --test supabase/migrations/tests/release_authority_boot_installations.test.mjs
// Applies the real ADR-007 AC-012 boot-installation migration to in-process Postgres
// (PGlite) and proves D-AC12-5 / BR-21 at the database: genesis is 0, a target's
// anti_rollback_version must strictly increase, rows are append-only, and only
// service_role can read and append; browser roles have no authority.
import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import test, { afterEach } from 'node:test';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';

const here = dirname(fileURLToPath(import.meta.url));
const migrationsDir = join(here, '..');
const TARGET = 'self-hosted:test-instance-1:local-test';
const D = (c) => `sha256:${c.repeat(64)}`;

const open = [];
afterEach(async () => {
  while (open.length > 0) await open.pop().close();
});

async function freshDb() {
  const db = new PGlite();
  open.push(db);
  // As on Supabase, service_role bypasses RLS; anon/authenticated do not.
  await db.exec('CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role BYPASSRLS;');
  const file = (await readdir(migrationsDir)).find((n) => /^\d{14}_release_authority_boot_installations\.sql$/.test(n));
  await db.exec(await readFile(join(migrationsDir, file), 'utf8'));
  return db;
}

function insert(db, version, key, digest, target = TARGET) {
  return db.query(
    `INSERT INTO public.release_authority_boot_installations
       (target_key, anti_rollback_version, idempotency_key, receipt_digest, boot_policy_digest, root_key_id)
     VALUES ($1, $2, $3, $4, $5, 'test-recovery-root')`,
    [target, version, key, digest, D('9')],
  );
}

test('genesis 0: the first installation needs version >= 1, then strictly higher only', async () => {
  const db = await freshDb();
  // Genesis is 0, so version 0 is not strictly higher (the CHECK >= 1 also refuses it).
  await assert.rejects(insert(db, 0, 'k0', D('0')), /boot_installation_not_monotonic/);
  await insert(db, 1, 'k1', D('1'));
  await assert.rejects(insert(db, 1, 'k1b', D('2')), /boot_installation_not_monotonic/);
  await insert(db, 3, 'k3', D('3'));
  await assert.rejects(insert(db, 2, 'k2', D('4')), /boot_installation_not_monotonic/);
  // Another target has its own genesis.
  await insert(db, 1, 'other-1', D('5'), 'self-hosted:other:local-test');
});

test('idempotency key and receipt digest are unique', async () => {
  const db = await freshDb();
  await insert(db, 1, 'k1', D('1'));
  await assert.rejects(insert(db, 2, 'k1', D('2')), /idempotency_key_key/);
  await assert.rejects(insert(db, 2, 'k2', D('1')), /receipt_digest_key/);
});

test('rows are append-only: no update, delete or truncate', async () => {
  const db = await freshDb();
  await insert(db, 1, 'k1', D('1'));
  await assert.rejects(db.exec("UPDATE public.release_authority_boot_installations SET root_key_id = 'x'"), /append_only/);
  await assert.rejects(db.exec('DELETE FROM public.release_authority_boot_installations'), /append_only/);
  await assert.rejects(db.exec('TRUNCATE public.release_authority_boot_installations'), /append_only/);
});

test('RLS is enabled; service_role may only select and insert; browser roles have nothing', async () => {
  const db = await freshDb();
  const rls = await db.query("SELECT relrowsecurity FROM pg_class WHERE relname = 'release_authority_boot_installations'");
  assert.equal(rls.rows[0].relrowsecurity, true);
  const grants = await db.query(
    `SELECT grantee, privilege_type FROM information_schema.role_table_grants
      WHERE table_name = 'release_authority_boot_installations' AND grantee IN ('anon', 'authenticated', 'service_role')
      ORDER BY grantee, privilege_type`,
  );
  assert.deepEqual(grants.rows, [
    { grantee: 'service_role', privilege_type: 'INSERT' },
    { grantee: 'service_role', privilege_type: 'SELECT' },
  ]);
  await db.exec('SET ROLE service_role');
  await insert(db, 1, 'k1', D('1'));
  await assert.rejects(db.exec("UPDATE public.release_authority_boot_installations SET root_key_id = 'x'"), /permission denied/);
  await db.exec('RESET ROLE; SET ROLE authenticated');
  await assert.rejects(db.query('SELECT * FROM public.release_authority_boot_installations'), /permission denied/);
});
