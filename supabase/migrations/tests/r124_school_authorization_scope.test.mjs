import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';

const here = dirname(fileURLToPath(import.meta.url));
const migrationPath = join(
  here,
  '..',
  '20260904210000_school_authorization_scope.sql',
);
const migration = await readFile(migrationPath, 'utf8');
const prismaSchema = await readFile(
  join(here, '..', '..', '..', 'backend', 'prisma', 'schema.prisma'),
  'utf8',
);

const ids = {
  authUser: '10000000-0000-4000-8000-000000000001',
  tenantA: '20000000-0000-4000-8000-000000000001',
  tenantB: '20000000-0000-4000-8000-000000000002',
  groupA: '30000000-0000-4000-8000-000000000001',
  leafA: '30000000-0000-4000-8000-000000000002',
  standaloneB: '30000000-0000-4000-8000-000000000003',
  schoolA: '40000000-0000-4000-8000-000000000001',
};

async function baseSchema() {
  const db = new PGlite();
  await db.exec(`
    CREATE ROLE anon;
    CREATE ROLE authenticated;
    CREATE ROLE service_role;
    CREATE SCHEMA auth;
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE
      AS 'SELECT ''${ids.authUser}''::uuid';
    CREATE TABLE public.tenants (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      name text NOT NULL,
      type text NOT NULL,
      slug text UNIQUE NOT NULL,
      country_code text,
      currency text,
      status text,
      timezone text
    );
    CREATE TABLE public.organizations (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      tenant_id uuid NOT NULL REFERENCES public.tenants(id),
      name text NOT NULL,
      type text NOT NULL,
      address text,
      city text,
      phone text,
      email text,
      settings jsonb DEFAULT '{}',
      parent_organization_id uuid REFERENCES public.organizations(id)
        ON DELETE SET NULL,
      is_active boolean DEFAULT true
    );
    CREATE TABLE public.schools (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      tenant_id uuid NOT NULL REFERENCES public.tenants(id),
      organization_id uuid REFERENCES public.organizations(id) ON DELETE CASCADE,
      name text NOT NULL,
      type text,
      level text,
      address text,
      city text,
      country text,
      phone text,
      email text,
      is_active boolean DEFAULT true
    );
    CREATE TABLE public.profiles (
      id uuid PRIMARY KEY,
      tenant_id uuid,
      full_name text,
      email text
    );
    CREATE TABLE public.user_roles (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      user_id uuid NOT NULL,
      tenant_id uuid NOT NULL,
      role text NOT NULL,
      UNIQUE (user_id, tenant_id, role)
    );
  `);
  return db;
}

async function seedUnpairedLeaves(db) {
  await db.exec(`
    INSERT INTO public.tenants (id, name, type, slug) VALUES
      ('${ids.tenantA}', 'Network A', 'group', 'network-a'),
      ('${ids.tenantB}', 'Standalone B', 'school', 'standalone-b');
    INSERT INTO public.organizations
      (id, tenant_id, name, type, parent_organization_id, settings)
    VALUES
      ('${ids.groupA}', '${ids.tenantA}', 'Network A', 'group', NULL, '{}'),
      ('${ids.leafA}', '${ids.tenantA}', 'School A', 'school', '${ids.groupA}',
       '{"country_code":"KE","region":"Nairobi","institution_level":"secondary"}'),
      ('${ids.standaloneB}', '${ids.tenantB}', 'Standalone B', 'primary', NULL, '{}');
  `);
}

test('R124 backfills only unambiguous leaf profiles and future standalone signup creates an atomic pair', async () => {
  const db = await baseSchema();
  try {
    await seedUnpairedLeaves(db);
    await db.exec(migration);

    const profiles = await db.query(`
      SELECT organization_id::text, name, country, city
      FROM public.schools ORDER BY organization_id
    `);
    assert.deepEqual(profiles.rows, [
      {
        organization_id: ids.leafA,
        name: 'School A',
        country: 'KE',
        city: 'Nairobi',
      },
      {
        organization_id: ids.standaloneB,
        name: 'Standalone B',
        country: null,
        city: null,
      },
    ]);

    const created = await db.query(
      `SELECT * FROM public.initialize_tenant_for_signup(
         $1::uuid, 'New School', 'NG', 'NGN', 'secondary',
         'Owner', 'owner@example.test'
       )`,
      [ids.authUser],
    );
    const pair = await db.query(
      `SELECT count(*)::int AS count
       FROM public.schools
       WHERE tenant_id = $1 AND organization_id = $2`,
      [created.rows[0].tenant_id, created.rows[0].organization_id],
    );
    assert.equal(pair.rows[0].count, 1);
  } finally {
    await db.close();
  }
});

test('R124 constraints reject group-root, cross-tenant, duplicate, and orphan school scopes', async () => {
  const db = await baseSchema();
  try {
    await seedUnpairedLeaves(db);
    await db.exec(migration);

    await assert.rejects(
      db.query(
        `INSERT INTO public.schools (tenant_id, organization_id, name)
         VALUES ($1, $2, 'Root masquerade')`,
        [ids.tenantA, ids.groupA],
      ),
      (error) => error.code === '23514',
    );
    await assert.rejects(
      db.query(
        `INSERT INTO public.schools (tenant_id, organization_id, name)
         VALUES ($1, $2, 'Cross tenant')`,
        [ids.tenantB, ids.leafA],
      ),
      (error) => error.code === '23514' || error.code === '23503',
    );
    await assert.rejects(
      db.query(
        `INSERT INTO public.schools (tenant_id, organization_id, name)
         VALUES ($1, $2, 'Duplicate profile')`,
        [ids.tenantA, ids.leafA],
      ),
      (error) => error.code === '23505',
    );
    await assert.rejects(
      db.query(
        `INSERT INTO public.organizations
           (tenant_id, name, type, parent_organization_id)
         VALUES ($1, 'Orphan', 'school', $2)`,
        [ids.tenantA, ids.groupA],
      ),
      (error) => error.code === '23514',
    );

    await assert.rejects(
      db.query(
        `DELETE FROM public.schools WHERE organization_id = $1`,
        [ids.leafA],
      ),
      (error) => error.code === '23514',
    );

    await db.exec('BEGIN');
    await db.query(
      `INSERT INTO public.organizations
         (id, tenant_id, name, type, parent_organization_id)
       VALUES ('30000000-0000-4000-8000-000000000005', $1, 'School D', 'school', $2)`,
      [ids.tenantA, ids.groupA],
    );
    await db.query(
      `UPDATE public.schools
       SET organization_id = '30000000-0000-4000-8000-000000000005'
       WHERE organization_id = $1`,
      [ids.leafA],
    );
    await assert.rejects(
      db.exec('COMMIT'),
      (error) => error.code === '23514',
    );
    await db.exec('ROLLBACK').catch(() => undefined);

    await db.exec('BEGIN');
    await db.query(
      `INSERT INTO public.organizations
         (id, tenant_id, name, type, parent_organization_id)
       VALUES ('30000000-0000-4000-8000-000000000004', $1, 'School C', 'school', $2)`,
      [ids.tenantA, ids.groupA],
    );
    await db.query(
      `INSERT INTO public.schools (tenant_id, organization_id, name)
       VALUES ($1, '30000000-0000-4000-8000-000000000004', 'School C')`,
      [ids.tenantA],
    );
    await db.exec('COMMIT');
  } finally {
    await db.close();
  }
});

test('R124 migration refuses to guess how to split an already shared scope', async () => {
  const db = await baseSchema();
  try {
    await db.exec(`
      INSERT INTO public.tenants (id, name, type, slug)
      VALUES ('${ids.tenantA}', 'Network A', 'group', 'network-a');
      INSERT INTO public.organizations (id, tenant_id, name, type)
      VALUES ('${ids.leafA}', '${ids.tenantA}', 'Shared', 'school');
      INSERT INTO public.schools
        (id, tenant_id, organization_id, name)
      VALUES
        ('${ids.schoolA}', '${ids.tenantA}', '${ids.leafA}', 'A'),
        ('40000000-0000-4000-8000-000000000002', '${ids.tenantA}', '${ids.leafA}', 'B');
    `);
    await assert.rejects(
      db.exec(migration),
      /several schools share one organization/,
    );
  } finally {
    await db.close();
  }
});

test('R124 migration source pins the complete topology and same-transaction signup contract', () => {
  assert.match(migration, /ALTER COLUMN organization_id SET NOT NULL/i);
  assert.match(migration, /schools_organization_id_leaf_key/i);
  assert.match(migration, /schools_tenant_organization_id_fkey/i);
  assert.match(migration, /DEFERRABLE INITIALLY DEFERRED/i);
  assert.match(
    migration,
    /initialize_tenant_for_signup[\s\S]*INSERT INTO public\.organizations[\s\S]*INSERT INTO public\.schools/i,
  );
});

test('R124 Prisma contract exposes the database-enforced one-to-one pair', () => {
  const organizations = prismaSchema.match(
    /model organizations \{[\s\S]*?\n\}/,
  )?.[0];
  const schools = prismaSchema.match(/model schools \{[\s\S]*?\n\}/)?.[0];
  assert.match(organizations ?? '', /schools\s+schools\?/);
  assert.match(
    schools ?? '',
    /organization_id\s+String\s+@unique\(map: "schools_organization_id_leaf_key"\)/,
  );
  assert.match(schools ?? '', /organizations\s+organizations\s+@relation/);
});
