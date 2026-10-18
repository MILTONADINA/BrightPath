import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';

const here = dirname(fileURLToPath(import.meta.url));
const migrations = resolve(process.env.MIGRATIONS_DIR ?? join(here, '..'));
const migrationName = '20260824010000_drop_unsafe_imported_staff_rpc.sql';

test('R124 cleanup removes the unauthorised imported-staff RPC signature', async () => {
  const db = new PGlite();
  try {
    await db.exec(`
      CREATE FUNCTION public.get_imported_staff_without_auth(p_tenant_id uuid)
      RETURNS SETOF uuid
      LANGUAGE sql
      SECURITY DEFINER
      AS $$ SELECT p_tenant_id $$;
    `);

    const before = await db.query(`
      SELECT count(*)::integer AS count
      FROM pg_proc p
      JOIN pg_namespace n ON n.oid = p.pronamespace
      WHERE n.nspname = 'public'
        AND p.proname = 'get_imported_staff_without_auth'
        AND pg_get_function_identity_arguments(p.oid) = 'p_tenant_id uuid'
    `);
    assert.equal(before.rows[0].count, 1);

    await db.exec(await readFile(join(migrations, migrationName), 'utf8'));

    const after = await db.query(`
      SELECT count(*)::integer AS count
      FROM pg_proc p
      JOIN pg_namespace n ON n.oid = p.pronamespace
      WHERE n.nspname = 'public'
        AND p.proname = 'get_imported_staff_without_auth'
    `);
    assert.equal(after.rows[0].count, 0);
  } finally {
    await db.close();
  }
});

test('R124 cleanup is idempotent when the legacy RPC is absent', async () => {
  const db = new PGlite();
  try {
    const migration = await readFile(join(migrations, migrationName), 'utf8');
    await db.exec(migration);
    await db.exec(migration);
  } finally {
    await db.close();
  }
});
