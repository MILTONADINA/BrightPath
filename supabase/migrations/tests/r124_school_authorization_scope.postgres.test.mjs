import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import pg from 'pg';

const { Client } = pg;
const here = dirname(fileURLToPath(import.meta.url));
const migrationPath = resolve(
  process.env.MIGRATIONS_DIR ?? join(here, '..'),
  '20260904210000_school_authorization_scope.sql',
);
const migration = await readFile(migrationPath, 'utf8');

const ids = {
  authUser: '10000000-0000-4000-8000-000000000001',
  otherUser: '10000000-0000-4000-8000-000000000002',
  tenantA: '20000000-0000-4000-8000-000000000001',
  tenantB: '20000000-0000-4000-8000-000000000002',
  groupA: '30000000-0000-4000-8000-000000000001',
  leafA: '30000000-0000-4000-8000-000000000002',
  standaloneB: '30000000-0000-4000-8000-000000000003',
  movedLeaf: '30000000-0000-4000-8000-000000000004',
  schoolA: '40000000-0000-4000-8000-000000000001',
};

function dedicatedDatabaseUrl() {
  const raw = process.env.R124_SCHOOL_SCOPE_POSTGRES_URL;
  if (!raw) throw new Error('R124_SCHOOL_SCOPE_POSTGRES_URL is required');
  const url = new URL(raw);
  if (
    !['localhost', '127.0.0.1', '::1'].includes(url.hostname) ||
    !/^brightpath_r124_school_scope_[a-z0-9_]+$/.test(url.pathname.slice(1))
  ) {
    throw new Error(
      'R124_SCHOOL_SCOPE_POSTGRES_URL must target a dedicated local brightpath_r124_school_scope_* database',
    );
  }
  return raw;
}

async function withClient(run) {
  const client = new Client({ connectionString: dedicatedDatabaseUrl() });
  await client.connect();
  try {
    return await run(client);
  } finally {
    await client.query('ROLLBACK').catch(() => undefined);
    await client.end();
  }
}

async function ensureSupabaseRoles(client) {
  for (const role of ['anon', 'authenticated', 'service_role']) {
    const present = await client.query(
      'SELECT 1 FROM pg_roles WHERE rolname = $1',
      [role],
    );
    if (present.rowCount === 0) {
      await client.query(`CREATE ROLE ${role}`);
    }
  }
}

async function resetBaseSchema(client) {
  await client.query('ROLLBACK').catch(() => undefined);
  await ensureSupabaseRoles(client);
  await client.query(`
    DROP SCHEMA IF EXISTS public CASCADE;
    DROP SCHEMA IF EXISTS auth CASCADE;
    CREATE SCHEMA public;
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
}

async function seedUnpairedLeaves(client) {
  await client.query(`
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

async function initializeMigratedPair(client) {
  await resetBaseSchema(client);
  await seedUnpairedLeaves(client);
  await client.query(migration);
}

async function expectDeferredRejection(client, mutate) {
  await client.query('BEGIN');
  await mutate();
  await assert.rejects(
    client.query('COMMIT'),
    (error) =>
      error.code === '23514' &&
      /exactly one school profile/.test(error.message),
  );
  await client.query('ROLLBACK').catch(() => undefined);
}

test('R124 school-scope proof runs only on an empty PostgreSQL 17 database', () =>
  withClient(async (client) => {
    const version = await client.query('SHOW server_version_num');
    assert.equal(
      Math.trunc(Number(version.rows[0].server_version_num) / 10000),
      17,
    );
    const tables = await client.query(`
      SELECT count(*)::int AS count
      FROM pg_tables
      WHERE schemaname NOT IN ('pg_catalog', 'information_schema')
    `);
    assert.equal(tables.rows[0].count, 0);
  }));

test('R124 migration backfills and admits only same-tenant one-to-one leaf pairs', () =>
  withClient(async (client) => {
    await initializeMigratedPair(client);
    const pairs = await client.query(`
      SELECT organization.id::text AS organization_id,
             organization.type,
             organization.parent_organization_id::text AS parent_id,
             count(school.id)::int AS profile_count
      FROM public.organizations organization
      LEFT JOIN public.schools school
        ON school.organization_id = organization.id
      GROUP BY organization.id, organization.type,
               organization.parent_organization_id
      ORDER BY organization.id
    `);
    assert.deepEqual(pairs.rows, [
      {
        organization_id: ids.groupA,
        type: 'group',
        parent_id: null,
        profile_count: 0,
      },
      {
        organization_id: ids.leafA,
        type: 'school',
        parent_id: ids.groupA,
        profile_count: 1,
      },
      {
        organization_id: ids.standaloneB,
        type: 'primary',
        parent_id: null,
        profile_count: 1,
      },
    ]);

    await client.query('BEGIN');
    await client.query(
      `INSERT INTO public.organizations
         (id, tenant_id, name, type, parent_organization_id)
       VALUES ($1, $2, 'School C', 'school', $3)`,
      [ids.movedLeaf, ids.tenantA, ids.groupA],
    );
    await client.query(
      `INSERT INTO public.schools (tenant_id, organization_id, name)
       VALUES ($1, $2, 'School C')`,
      [ids.tenantA, ids.movedLeaf],
    );
    await client.query('COMMIT');
  }));

test('R124 deferred constraint rejects a newly committed orphan leaf', () =>
  withClient(async (client) => {
    await initializeMigratedPair(client);
    await expectDeferredRejection(client, () =>
      client.query(
        `INSERT INTO public.organizations
           (id, tenant_id, name, type, parent_organization_id)
         VALUES ($1, $2, 'Orphan', 'school', $3)`,
        [ids.movedLeaf, ids.tenantA, ids.groupA],
      ),
    );
    const orphan = await client.query(
      'SELECT count(*)::int AS count FROM public.organizations WHERE id = $1',
      [ids.movedLeaf],
    );
    assert.equal(orphan.rows[0].count, 0);
  }));

test('R124 deferred constraint rejects deleting the only school profile', () =>
  withClient(async (client) => {
    await initializeMigratedPair(client);
    await expectDeferredRejection(client, () =>
      client.query('DELETE FROM public.schools WHERE organization_id = $1', [
        ids.leafA,
      ]),
    );
    const retained = await client.query(
      'SELECT count(*)::int AS count FROM public.schools WHERE organization_id = $1',
      [ids.leafA],
    );
    assert.equal(retained.rows[0].count, 1);
  }));

test('R124 deferred constraint rejects moving a profile and orphaning its old leaf', () =>
  withClient(async (client) => {
    await initializeMigratedPair(client);
    await expectDeferredRejection(client, async () => {
      await client.query(
        `INSERT INTO public.organizations
           (id, tenant_id, name, type, parent_organization_id)
         VALUES ($1, $2, 'Moved School', 'school', $3)`,
        [ids.movedLeaf, ids.tenantA, ids.groupA],
      );
      await client.query(
        'UPDATE public.schools SET organization_id = $1 WHERE organization_id = $2',
        [ids.movedLeaf, ids.leafA],
      );
    });
    const retained = await client.query(
      'SELECT organization_id::text FROM public.schools WHERE name = $1',
      ['School A'],
    );
    assert.equal(retained.rows[0].organization_id, ids.leafA);
  }));

test('R124 live writes reject group-root and cross-tenant school profiles', () =>
  withClient(async (client) => {
    await initializeMigratedPair(client);
    await assert.rejects(
      client.query(
        `INSERT INTO public.schools (tenant_id, organization_id, name)
         VALUES ($1, $2, 'Root masquerade')`,
        [ids.tenantA, ids.groupA],
      ),
      (error) =>
        error.code === '23514' && /same-tenant non-group leaf/.test(error.message),
    );
    await assert.rejects(
      client.query(
        `INSERT INTO public.schools (tenant_id, organization_id, name)
         VALUES ($1, $2, 'Cross tenant')`,
        [ids.tenantB, ids.leafA],
      ),
      (error) =>
        ['23503', '23514'].includes(error.code) &&
        /same-tenant|foreign key/i.test(error.message),
    );
  }));

test('R124 signup creates its organization and school profile atomically', () =>
  withClient(async (client) => {
    await resetBaseSchema(client);
    await client.query(migration);
    const created = await client.query(
      `SELECT * FROM public.initialize_tenant_for_signup(
         $1::uuid, 'New School', 'NG', 'NGN', 'secondary',
         'Owner', 'owner@example.test'
       )`,
      [ids.authUser],
    );
    assert.equal(created.rows[0].message, 'Success');
    const pair = await client.query(
      `SELECT organization.tenant_id::text AS tenant_id,
              organization.type,
              count(school.id)::int AS profile_count,
              count(profile.id)::int AS owner_count,
              count(role.id)::int AS role_count
       FROM public.organizations organization
       LEFT JOIN public.schools school
         ON school.organization_id = organization.id
        AND school.tenant_id = organization.tenant_id
       LEFT JOIN public.profiles profile
         ON profile.id = $1 AND profile.tenant_id = organization.tenant_id
       LEFT JOIN public.user_roles role
         ON role.user_id = $1 AND role.tenant_id = organization.tenant_id
       WHERE organization.id = $2
       GROUP BY organization.tenant_id, organization.type`,
      [ids.authUser, created.rows[0].organization_id],
    );
    assert.deepEqual(pair.rows[0], {
      tenant_id: created.rows[0].tenant_id,
      type: 'secondary',
      profile_count: 1,
      owner_count: 1,
      role_count: 1,
    });

    await assert.rejects(
      client.query(
        `SELECT * FROM public.initialize_tenant_for_signup(
           $1::uuid, 'Unauthorized School', 'NG', 'NGN', 'secondary',
           'Other', 'other@example.test'
         )`,
        [ids.otherUser],
      ),
      /Cannot create tenant for another user/,
    );
    const unauthorized = await client.query(
      "SELECT count(*)::int AS count FROM public.tenants WHERE name = 'Unauthorized School'",
    );
    assert.equal(unauthorized.rows[0].count, 0);
  }));

test('R124 migration refuses ambiguous shared legacy authorization scope', () =>
  withClient(async (client) => {
    await resetBaseSchema(client);
    await client.query(`
      INSERT INTO public.tenants (id, name, type, slug)
      VALUES ('${ids.tenantA}', 'Network A', 'group', 'network-a');
      INSERT INTO public.organizations (id, tenant_id, name, type)
      VALUES ('${ids.leafA}', '${ids.tenantA}', 'Shared', 'school');
      INSERT INTO public.schools (id, tenant_id, organization_id, name) VALUES
        ('${ids.schoolA}', '${ids.tenantA}', '${ids.leafA}', 'A'),
        ('40000000-0000-4000-8000-000000000002',
         '${ids.tenantA}', '${ids.leafA}', 'B');
    `);
    await assert.rejects(
      client.query(migration),
      /several schools share one organization/,
    );
    await client.query('ROLLBACK');
    const preserved = await client.query(
      'SELECT count(*)::int AS count FROM public.schools',
    );
    assert.equal(preserved.rows[0].count, 2);
    const index = await client.query(`
      SELECT count(*)::int AS count FROM pg_indexes
      WHERE schemaname = 'public'
        AND indexname = 'schools_organization_id_leaf_key'
    `);
    assert.equal(index.rows[0].count, 0);
  }));

test('R124 signup RPC source and PostgreSQL ACL deny browser execution', () =>
  withClient(async (client) => {
    assert.match(
      migration,
      /REVOKE ALL ON FUNCTION public\.initialize_tenant_for_signup\(\s*uuid,\s*text,\s*text,\s*text,\s*text,\s*text,\s*text\s*\)\s*FROM PUBLIC,\s*anon,\s*authenticated;/i,
    );
    assert.match(
      migration,
      /GRANT EXECUTE ON FUNCTION public\.initialize_tenant_for_signup\(\s*uuid,\s*text,\s*text,\s*text,\s*text,\s*text,\s*text\s*\)\s*TO service_role;/i,
    );
    await resetBaseSchema(client);
    await client.query(migration);
    const privileges = await client.query(`
      SELECT
        has_function_privilege(
          'anon',
          'public.initialize_tenant_for_signup(uuid,text,text,text,text,text,text)',
          'EXECUTE'
        ) AS anon,
        has_function_privilege(
          'authenticated',
          'public.initialize_tenant_for_signup(uuid,text,text,text,text,text,text)',
          'EXECUTE'
        ) AS authenticated,
        has_function_privilege(
          'service_role',
          'public.initialize_tenant_for_signup(uuid,text,text,text,text,text,text)',
          'EXECUTE'
        ) AS service_role
    `);
    assert.deepEqual(privileges.rows[0], {
      anon: false,
      authenticated: false,
      service_role: true,
    });
  }));
