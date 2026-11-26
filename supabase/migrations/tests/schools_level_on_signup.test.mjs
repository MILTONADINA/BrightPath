import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';

const here = dirname(fileURLToPath(import.meta.url));
const migrations = resolve(process.env.MIGRATIONS_DIR ?? join(here, '..'));
const MIGRATION = '20261126120000_schools_level_on_signup.sql';
const USER = '00000000-0000-4000-8000-000000000621';

async function setup() {
  const db = new PGlite();
  await db.exec(`
    CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;
    CREATE SCHEMA auth;
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$
      SELECT NULLIF(current_setting('request.jwt.claim.sub', true), '')::uuid
    $$;
    CREATE TABLE public.tenants (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(), name text NOT NULL,
      type text NOT NULL, slug text NOT NULL UNIQUE, country_code text NOT NULL,
      currency text NOT NULL, status text NOT NULL, timezone text NOT NULL
    );
    CREATE TABLE public.organizations (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      tenant_id uuid NOT NULL REFERENCES public.tenants(id),
      name text NOT NULL, type text NOT NULL, is_active boolean NOT NULL
    );
    CREATE TABLE public.schools (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      tenant_id uuid NOT NULL REFERENCES public.tenants(id),
      organization_id uuid NOT NULL UNIQUE REFERENCES public.organizations(id),
      name text NOT NULL, type text DEFAULT 'k12', level text, country text,
      is_active boolean DEFAULT true
    );
    CREATE TABLE public.profiles (
      id uuid PRIMARY KEY, tenant_id uuid REFERENCES public.tenants(id),
      full_name text, email text
    );
    CREATE TABLE public.user_roles (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL,
      tenant_id uuid NOT NULL REFERENCES public.tenants(id), role text NOT NULL,
      UNIQUE (user_id, tenant_id, role)
    );
  `);
  await db.exec(
    await readFile(
      join(migrations, '20261110124545_62_institution_model_bindings.sql'),
      'utf8',
    ).then((sql) =>
      sql.slice(
        sql.indexOf('CREATE OR REPLACE FUNCTION public.initialize_tenant_for_signup'),
        sql.indexOf('-- Section 3'),
      ),
    ),
  );
  await db.exec(await readFile(join(migrations, MIGRATION), 'utf8'));
  await db.query(`SELECT set_config('request.jwt.claim.sub', $1, false)`, [USER]);
  return db;
}

function signup(db, extra) {
  return db.query(
    `SELECT * FROM public.initialize_tenant_for_signup(
      $1::uuid, 'Level School', 'KE', 'KES', 'primary', 'Founder', 'f@example.test'
      ${extra}
    )`,
    [USER],
  );
}

test('BP-INSTITUTION-MODEL-SEMANTICS-001 signup RPC writes the validated level into schools.level', async () => {
  const db = await setup();
  try {
    const result = await signup(db, `, 'junior-secondary'`);
    assert.equal(result.rows[0].message, 'Success');
    const school = await db.query(
      'SELECT type, level FROM public.schools WHERE organization_id = $1',
      [result.rows[0].organization_id],
    );
    assert.deepEqual(school.rows[0], { type: 'primary', level: 'junior-secondary' });
  } finally {
    await db.close();
  }
});

test('BP-INSTITUTION-MODEL-SEMANTICS-001 signup RPC leaves level null when omitted (fail closed)', async () => {
  const db = await setup();
  try {
    const result = await signup(db, '');
    const school = await db.query(
      'SELECT type, level FROM public.schools WHERE organization_id = $1',
      [result.rows[0].organization_id],
    );
    assert.deepEqual(school.rows[0], { type: 'primary', level: null });
  } finally {
    await db.close();
  }
});

test('BP-INSTITUTION-MODEL-SEMANTICS-001 signup RPC refuses an out-of-vocabulary level and writes nothing', async () => {
  const db = await setup();
  try {
    await assert.rejects(signup(db, `, 'k12'`), /Unknown institution level/);
    const count = await db.query('SELECT count(*)::int AS n FROM public.schools');
    assert.equal(count.rows[0].n, 0);
  } finally {
    await db.close();
  }
});

test('BP-INSTITUTION-MODEL-SEMANTICS-001 only the 8-arg signature remains and it keeps service_role-only execute', async () => {
  const db = await setup();
  try {
    const overloads = await db.query(`
      SELECT pg_get_function_identity_arguments(p.oid) AS args, p.prosecdef
      FROM pg_proc p WHERE p.proname = 'initialize_tenant_for_signup'`);
    assert.equal(overloads.rows.length, 1);
    assert.equal(overloads.rows[0].prosecdef, true);
    assert.match(overloads.rows[0].args, /p_institution_level text$/);
    const grants = await db.query(`
      SELECT r AS role,
        has_function_privilege(r, 'public.initialize_tenant_for_signup(uuid, text, text, text, text, text, text, text)', 'EXECUTE') AS can
      FROM unnest(ARRAY['anon', 'authenticated', 'service_role']) AS r`);
    assert.deepEqual(
      grants.rows.map((row) => [row.role, row.can]),
      [['anon', false], ['authenticated', false], ['service_role', true]],
    );
  } finally {
    await db.close();
  }
});
