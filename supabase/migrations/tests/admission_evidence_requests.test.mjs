import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import test, { after } from 'node:test';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';

// BP-APPLICATION-EVIDENCE-REQUEST-001 (FR-002, features/feature-04-admissions.md).
// Applies the real migration to in-process PGlite with stub parent tables.
// No shared Supabase stack is started, so no stack lock is needed.
const thisDirectory = dirname(fileURLToPath(import.meta.url));
const migrationFile = join(
  thisDirectory,
  '..',
  '20261110124212_admission_evidence_requests.sql',
);

const TENANT = '10000000-0000-0000-0000-000000000002';
const OTHER_TENANT = '10000000-0000-0000-0000-000000000003';
const SCHOOL = '20000000-0000-0000-0000-000000000002';
const OTHER_SCHOOL = '20000000-0000-0000-0000-000000000003';
const APPLICATION = '30000000-0000-0000-0000-000000000002';
const POLICY = '40000000-0000-0000-0000-000000000002';

const openDatabases = [];

after(async () => {
  for (const database of openDatabases) await database.close();
});

async function setupDatabase({ withMigration }) {
  const database = new PGlite();
  openDatabases.push(database);
  await database.exec(`
    CREATE ROLE anon;
    CREATE ROLE authenticated;
    CREATE ROLE service_role BYPASSRLS;
    CREATE TABLE tenants (id uuid PRIMARY KEY);
    CREATE TABLE organizations (id uuid PRIMARY KEY);
    CREATE FUNCTION public.get_user_tenant_id() RETURNS uuid
      LANGUAGE sql STABLE AS $$ SELECT NULL::uuid $$;
    CREATE FUNCTION public.is_platform_admin() RETURNS boolean
      LANGUAGE sql STABLE AS $$ SELECT false $$;
    INSERT INTO tenants (id) VALUES ('${TENANT}'), ('${OTHER_TENANT}');
    INSERT INTO organizations (id) VALUES ('${SCHOOL}'), ('${OTHER_SCHOOL}');
  `);
  if (!withMigration) return database;
  await database.exec(await readFile(migrationFile, 'utf8'));
  await database.exec(`
    INSERT INTO public.admission_applications (id, tenant_id, organization_id)
      VALUES ('${APPLICATION}', '${TENANT}', '${SCHOOL}');
    INSERT INTO public.admission_policy_versions
      (id, tenant_id, organization_id, policy_kind, version, allowed_evidence_purposes, deadline_policy_ref)
      VALUES ('${POLICY}', '${TENANT}', '${SCHOOL}', 'EVIDENCE_CRITERIA', 1,
        ARRAY['BIRTH_CERTIFICATE'], 'DEADLINE-POLICY-1');
  `);
  return database;
}

async function expectRejected(promise) {
  await assert.rejects(promise);
}

test('BP-APPLICATION-EVIDENCE-REQUEST-001: migration enables RLS on every new table', async () => {
  const database = await setupDatabase({ withMigration: true });
  const result = await database.query(
    `SELECT relname, relrowsecurity FROM pg_class
       WHERE relname IN ('admission_applications','admission_policy_versions','admission_evidence_requests')
       ORDER BY relname`,
  );
  assert.equal(result.rows.length, 3);
  for (const row of result.rows) assert.equal(row.relrowsecurity, true, row.relname);
});

test('BP-APPLICATION-EVIDENCE-REQUEST-001: a request is recorded against the cited application and policy', async () => {
  const database = await setupDatabase({ withMigration: true });
  await database.exec(`
    INSERT INTO public.admission_evidence_requests
      (tenant_id, organization_id, application_id, policy_version_id, purpose, deadline_policy_ref, intent_id)
      VALUES ('${TENANT}', '${SCHOOL}', '${APPLICATION}', '${POLICY}',
        'BIRTH_CERTIFICATE', 'DEADLINE-POLICY-1', 'intent-evidence-request-01');
  `);
  const result = await database.query(
    `SELECT delivery_state FROM public.admission_evidence_requests WHERE intent_id = 'intent-evidence-request-01'`,
  );
  assert.equal(result.rows[0].delivery_state, 'PENDING');
});

test('BP-APPLICATION-EVIDENCE-REQUEST-001: a replayed intent cannot create a second request', async () => {
  const database = await setupDatabase({ withMigration: true });
  const insert = `
    INSERT INTO public.admission_evidence_requests
      (tenant_id, organization_id, application_id, policy_version_id, purpose, deadline_policy_ref, intent_id)
      VALUES ('${TENANT}', '${SCHOOL}', '${APPLICATION}', '${POLICY}',
        'BIRTH_CERTIFICATE', 'DEADLINE-POLICY-1', 'intent-evidence-request-02');`;
  await database.exec(insert);
  await expectRejected(database.exec(insert));
});

test('BP-APPLICATION-EVIDENCE-REQUEST-001: a request cannot cite an application in another school or tenant', async () => {
  const database = await setupDatabase({ withMigration: true });
  await expectRejected(
    database.exec(`
      INSERT INTO public.admission_evidence_requests
        (tenant_id, organization_id, application_id, policy_version_id, purpose, deadline_policy_ref, intent_id)
        VALUES ('${TENANT}', '${OTHER_SCHOOL}', '${APPLICATION}', '${POLICY}',
          'BIRTH_CERTIFICATE', 'DEADLINE-POLICY-1', 'intent-evidence-request-03');`),
  );
  await expectRejected(
    database.exec(`
      INSERT INTO public.admission_evidence_requests
        (tenant_id, organization_id, application_id, policy_version_id, purpose, deadline_policy_ref, intent_id)
        VALUES ('${OTHER_TENANT}', '${SCHOOL}', '${APPLICATION}', '${POLICY}',
          'BIRTH_CERTIFICATE', 'DEADLINE-POLICY-1', 'intent-evidence-request-04');`),
  );
});

test('BP-APPLICATION-EVIDENCE-REQUEST-001: no verification column exists on a request row', async () => {
  const database = await setupDatabase({ withMigration: true });
  const result = await database.query(
    `SELECT column_name FROM information_schema.columns
       WHERE table_name = 'admission_evidence_requests'
         AND column_name ~ '(verif|accept)'`,
  );
  assert.deepEqual(result.rows, []);
});

test('BP-APPLICATION-EVIDENCE-REQUEST-001: an offer-terms policy needs a terms version', async () => {
  const database = await setupDatabase({ withMigration: true });
  await expectRejected(
    database.exec(`
      INSERT INTO public.admission_policy_versions
        (tenant_id, organization_id, policy_kind, version, deadline_policy_ref)
        VALUES ('${TENANT}', '${SCHOOL}', 'OFFER_TERMS', 1, 'DEADLINE-POLICY-1');`),
  );
});

test('BP-APPLICATION-EVIDENCE-REQUEST-001: without the migration the table does not exist (control)', async () => {
  const database = await setupDatabase({ withMigration: false });
  await expectRejected(
    database.exec(`SELECT 1 FROM public.admission_evidence_requests`),
  );
});
