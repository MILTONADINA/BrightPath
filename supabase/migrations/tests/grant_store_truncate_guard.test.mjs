import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';

// GRANT-REV-F2 (OWNER-GRANT-001 / BP-REVOCATION-001): the grant store's
// revocation facts and events are immune to TRUNCATE. Their append-only guards
// are row triggers (which never fire on TRUNCATE) and service_role keeps
// Supabase's default ALL, so a TRUNCATE of a revocation table would silently
// un-revoke every revoked grant. 20261118130000 revokes TRUNCATE and refuses it
// with a statement-level trigger. MIGRATIONS_DIR lets a mutation run point at a
// copy of the migrations with the guard removed.
const thisDirectory = dirname(fileURLToPath(import.meta.url));
const migrationsDirectory = resolve(
  process.env.MIGRATIONS_DIR ?? join(thisDirectory, '..'),
);
const chain = [
  '20261110124426_30_principal_capabilities_grants.sql',
  '20261117200000_30_first_school_role_grants.sql',
  '20261118120000_30_platform_grant_revocations.sql',
  '20261118130000_30_grant_store_truncate_guard.sql',
];
const TABLES = [
  'access_grants',
  'access_grant_events',
  'access_grant_revocations',
  'platform_grant_revocations',
];
const retained = (table) =>
  new RegExp(`${table} is a retained grant-store record \\(TRUNCATE\\)`);

const TENANT = '10000000-0000-0000-0000-000000000f02';
const SCHOOL = '11000000-0000-0000-0000-000000000f02';
const ADMIN = '20000000-0000-0000-0000-000000000f02';
const TEACHER = '21000000-0000-0000-0000-000000000f02';
const OPERATOR = '22000000-0000-0000-0000-000000000f02';
const OPERATOR_2 = '23000000-0000-0000-0000-000000000f02';
const SCHOOL_GRANT = '30000000-0000-0000-0000-000000000f02';
const PLATFORM_GRANT = '31000000-0000-0000-0000-000000000f02';

async function setupDatabase() {
  const database = new PGlite();
  await database.exec(`
    CREATE ROLE anon;
    CREATE ROLE authenticated;
    CREATE ROLE service_role BYPASSRLS;
    -- Supabase grants ALL on new public tables to service_role by default.
    ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO service_role;
    CREATE TABLE public.tenants (id uuid PRIMARY KEY);
    CREATE TABLE public.organizations (
      id uuid PRIMARY KEY,
      tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE
    );
    INSERT INTO public.tenants (id) VALUES ('${TENANT}');
    INSERT INTO public.organizations (id, tenant_id) VALUES ('${SCHOOL}', '${TENANT}');
  `);
  for (const name of chain) {
    await database.exec(await readFile(join(migrationsDirectory, name), 'utf8'));
  }
  // One revoked school grant and one revoked platform-operator grant.
  await database.exec(`
    INSERT INTO public.access_grants (id, tenant_id, scope_kind, organization_id,
      principal_id, role, operations, effective_from, status, granted_by, intent_id,
      request_digest, grant_key)
    VALUES
      ('${SCHOOL_GRANT}', '${TENANT}', 'SCHOOL', '${SCHOOL}', '${TEACHER}', 'teacher',
       ARRAY['BP-ATTENDANCE-COMMIT-001'], now() - interval '1 day', 'ACTIVE', '${ADMIN}',
       gen_random_uuid(), 'd', 'k1'),
      ('${PLATFORM_GRANT}', NULL, 'PLATFORM', NULL, '${OPERATOR_2}', 'platform_operator',
       ARRAY['BP-GRANT-ISSUE-001'], now() - interval '1 day', 'ACTIVE', '${OPERATOR}',
       gen_random_uuid(), 'd', 'k2');
    INSERT INTO public.access_grant_events (tenant_id, organization_id, grant_id, kind,
      to_version, effective_at, actor_id, intent_id, request_digest)
    VALUES ('${TENANT}', '${SCHOOL}', '${SCHOOL_GRANT}', 'ISSUED', 1, now(), '${ADMIN}',
      gen_random_uuid(), 'd');
    INSERT INTO public.access_grant_revocations (tenant_id, organization_id, grant_id,
      revoked_by, revoked_at, intent_id, request_digest)
    VALUES ('${TENANT}', '${SCHOOL}', '${SCHOOL_GRANT}', '${ADMIN}', now(),
      gen_random_uuid(), 'd');
    INSERT INTO public.platform_grant_revocations (grant_id, revoked_by, revoked_at,
      intent_id, request_digest)
    VALUES ('${PLATFORM_GRANT}', '${OPERATOR}', now(), gen_random_uuid(), 'd');
  `);
  return database;
}

async function counts(database) {
  const result = await database.query(`
    SELECT (SELECT count(*)::int FROM public.access_grants) AS grants,
           (SELECT count(*)::int FROM public.access_grant_events) AS events,
           (SELECT count(*)::int FROM public.access_grant_revocations) AS revocations,
           (SELECT count(*)::int FROM public.platform_grant_revocations) AS platform_revocations`);
  return result.rows[0];
}
const SEEDED = { grants: 2, events: 1, revocations: 1, platform_revocations: 1 };

test('GRANT-REV-F2-1 the catalog grants no client or backend role TRUNCATE and installs one statement trigger per table', async () => {
  const database = await setupDatabase();
  try {
    for (const table of TABLES) {
      const privilege = await database.query(
        `SELECT has_table_privilege('service_role', 'public.${table}', 'TRUNCATE') AS backend,
                has_table_privilege('authenticated', 'public.${table}', 'TRUNCATE') AS client,
                has_table_privilege('anon', 'public.${table}', 'TRUNCATE') AS anon`,
      );
      assert.deepEqual(privilege.rows[0], { backend: false, client: false, anon: false }, table);
      const trigger = await database.query(
        `SELECT tgtype FROM pg_trigger
         WHERE tgname = '${table}_no_truncate' AND NOT tgisinternal`,
      );
      assert.equal(trigger.rows.length, 1, table);
      // tgtype bits: ROW=1, TRUNCATE=32. A STATEMENT-level TRUNCATE trigger has no ROW bit.
      assert.equal(trigger.rows[0].tgtype & 1, 0, table);
      assert.equal(trigger.rows[0].tgtype & 32, 32, table);
    }
  } finally {
    await database.close();
  }
});

for (const table of ['access_grant_revocations', 'platform_grant_revocations', 'access_grant_events']) {
  test(`GRANT-REV-F2-2 service_role cannot TRUNCATE ${table}`, async () => {
    const database = await setupDatabase();
    try {
      await database.exec('SET ROLE service_role');
      await assert.rejects(
        database.exec(`TRUNCATE public.${table}`),
        new RegExp(`permission denied for table ${table}`),
      );
      await database.exec('RESET ROLE');
      assert.deepEqual(await counts(database), SEEDED);
    } finally {
      await database.close();
    }
  });

  test(`GRANT-REV-F2-3 a TRUNCATE of ${table} by the owner is refused by the statement trigger`, async () => {
    const database = await setupDatabase();
    try {
      await assert.rejects(database.exec(`TRUNCATE public.${table}`), retained(table));
      assert.deepEqual(await counts(database), SEEDED);
    } finally {
      await database.close();
    }
  });
}

test('GRANT-REV-F2-4 TRUNCATE access_grants CASCADE and TRUNCATE tenants CASCADE cannot un-revoke a grant', async () => {
  const database = await setupDatabase();
  try {
    await assert.rejects(database.exec('TRUNCATE public.access_grants CASCADE'), /retained grant-store record/);
    await assert.rejects(database.exec('TRUNCATE public.tenants CASCADE'), /retained grant-store record/);
    assert.deepEqual(await counts(database), SEEDED);
  } finally {
    await database.close();
  }
});
