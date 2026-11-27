import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';

const here = dirname(fileURLToPath(import.meta.url));
const migrations = resolve(process.env.MIGRATIONS_DIR ?? join(here, '..'));

async function setup() {
  const db = new PGlite();
  await db.exec(`
    CREATE SCHEMA auth;
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$
      SELECT NULLIF(current_setting('request.jwt.claim.sub', true), '')::uuid
    $$;
    CREATE TABLE public.tenants (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      name text NOT NULL,
      type text NOT NULL,
      slug text NOT NULL UNIQUE,
      country_code text NOT NULL,
      currency text NOT NULL,
      status text NOT NULL,
      timezone text NOT NULL
    );
    CREATE TABLE public.organizations (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      tenant_id uuid NOT NULL REFERENCES public.tenants(id),
      name text NOT NULL,
      type text NOT NULL,
      is_active boolean NOT NULL
    );
    CREATE TABLE public.profiles (
      id uuid PRIMARY KEY,
      tenant_id uuid REFERENCES public.tenants(id),
      full_name text,
      email text
    );
    CREATE TABLE public.user_roles (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      user_id uuid NOT NULL,
      tenant_id uuid NOT NULL REFERENCES public.tenants(id),
      role text NOT NULL,
      UNIQUE (user_id, tenant_id, role)
    );
  `);
  for (const migration of [
    '20260529030000_fix_signup_rpc_user_roles_school_id.sql',
    '20260529040000_fix_group_signup_rpc_user_roles_school_id.sql',
  ]) {
    await db.exec(await readFile(join(migrations, migration), 'utf8'));
  }
  return db;
}

async function setCaller(db, userId) {
  await db.query(
    `SELECT set_config('request.jwt.claim.sub', $1, false)`,
    [userId],
  );
}

test('W012 signup RPCs allocate distinct final slugs for duplicate names', async () => {
  const db = await setup();
  try {
    const users = [
      '00000000-0000-4000-8000-000000000121',
      '00000000-0000-4000-8000-000000000122',
      '00000000-0000-4000-8000-000000000123',
      '00000000-0000-4000-8000-000000000124',
    ];

    for (const userId of users.slice(0, 2)) {
      await setCaller(db, userId);
      const result = await db.query(
        `SELECT * FROM public.initialize_tenant_for_signup(
          $1::uuid, 'Same School W012', 'KE', 'KES', 'secondary',
          'Founder W012', 'founder-w012@example.test'
        )`,
        [userId],
      );
      assert.equal(result.rows.length, 1);
      assert.equal(result.rows[0].message, 'Success');
    }

    for (const userId of users.slice(2)) {
      await setCaller(db, userId);
      const result = await db.query(
        `SELECT * FROM public.initialize_tenant_for_group_signup(
          $1::uuid, 'Same Group W012', 'KE', 'KES',
          'Founder W012', 'founder-w012@example.test'
        )`,
        [userId],
      );
      assert.equal(result.rows.length, 1);
      assert.equal(result.rows[0].message, 'Success');
    }

    const rows = await db.query(`
      SELECT name, slug FROM public.tenants
      WHERE name IN ('Same School W012', 'Same Group W012')
      ORDER BY name, slug
    `);
    assert.equal(rows.rows.length, 4);
    assert.equal(new Set(rows.rows.map((row) => row.slug)).size, 4);
    assert.equal(
      rows.rows.filter((row) => row.name === 'Same School W012').length,
      2,
    );
    assert.equal(
      rows.rows.filter((row) => row.name === 'Same Group W012').length,
      2,
    );
  } finally {
    await db.close();
  }
});
