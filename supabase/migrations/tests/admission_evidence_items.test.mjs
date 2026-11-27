// Target: supabase/migrations/tests/admission_evidence_items.test.mjs
import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import test, { after } from 'node:test';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';

// BP-APPLICATION-EVIDENCE-REQUEST-001 / FR-002, acceptance
// BP-APPLICATION-EVIDENCE-REQUEST-AC-001 (features/feature-04-admissions.md).
// Applies the real parent migration and the evidence-items migration to
// in-process PGlite with stub tenants/organizations. No shared Supabase stack.
const thisDirectory = dirname(fileURLToPath(import.meta.url));
const migrationsDirectory = join(thisDirectory, '..');
const parentMigration = join(
  migrationsDirectory,
  '20261110124212_admission_evidence_requests.sql',
);

async function itemsMigration() {
  const names = (await readdir(migrationsDirectory)).filter((name) =>
    name.endsWith('_admission_evidence_items.sql'),
  );
  assert.equal(names.length, 1, 'exactly one admission_evidence_items migration');
  return join(migrationsDirectory, names[0]);
}

const TENANT = '10000000-0000-0000-0000-00000000d002';
const OTHER_TENANT = '10000000-0000-0000-0000-00000000d003';
const SCHOOL = '20000000-0000-0000-0000-00000000d002';
const OTHER_SCHOOL = '20000000-0000-0000-0000-00000000d003';
const APPLICATION = '30000000-0000-0000-0000-00000000d002';
const OTHER_APPLICATION = '30000000-0000-0000-0000-00000000d003';
const POLICY = '40000000-0000-0000-0000-00000000d002';
const REQUEST = '60000000-0000-0000-0000-00000000d002';
const ITEM = '70000000-0000-0000-0000-00000000d002';
const ACTOR = '50000000-0000-0000-0000-00000000d002';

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
  await database.exec(await readFile(parentMigration, 'utf8'));
  await database.exec(`
    INSERT INTO public.admission_applications (id, tenant_id, organization_id)
      VALUES ('${APPLICATION}', '${TENANT}', '${SCHOOL}'),
             ('${OTHER_APPLICATION}', '${TENANT}', '${SCHOOL}');
    INSERT INTO public.admission_policy_versions
      (id, tenant_id, organization_id, policy_kind, version, allowed_evidence_purposes, deadline_policy_ref)
      VALUES ('${POLICY}', '${TENANT}', '${SCHOOL}', 'EVIDENCE_CRITERIA', 1,
        ARRAY['BIRTH_CERTIFICATE'], 'DEADLINE-POLICY-1');
    INSERT INTO public.admission_evidence_requests
      (id, tenant_id, organization_id, application_id, policy_version_id, purpose, deadline_policy_ref, intent_id)
      VALUES ('${REQUEST}', '${TENANT}', '${SCHOOL}', '${APPLICATION}', '${POLICY}',
        'BIRTH_CERTIFICATE', 'DEADLINE-POLICY-1', 'intent-d002-request');
  `);
  if (withMigration) await database.exec(await readFile(await itemsMigration(), 'utf8'));
  return database;
}

function reserveSql({
  id = ITEM,
  tenant = TENANT,
  school = SCHOOL,
  application = APPLICATION,
  version = 1,
  intent = 'intent-d002-item',
  path = `admissions-evidence/${TENANT}/${SCHOOL}/${REQUEST}/obj-1`,
} = {}) {
  return `
    INSERT INTO public.admission_evidence_items
      (id, tenant_id, organization_id, application_id, evidence_request_id, purpose,
       item_version, custody_path, declared_mime_type, declared_size_bytes,
       reservation_expires_at, intent_id, reserved_by)
      VALUES ('${id}', '${tenant}', '${school}', '${application}', '${REQUEST}', 'BIRTH_CERTIFICATE',
        ${version}, '${path}', 'application/pdf', 2048, now() + interval '10 minutes',
        '${intent}', '${ACTOR}');`;
}

const RECEIVE_SQL = `
  UPDATE public.admission_evidence_items
     SET receipt_state = 'RECEIVED', received_at = now(), received_by = '${ACTOR}',
         custody_file_ref = 'file-d002', receipt_intent_id = 'intent-d002-receipt'
   WHERE id = '${ITEM}';`;

function verifySql({ version = 1, intent = 'intent-d002-verify' } = {}) {
  return `
    INSERT INTO public.admission_evidence_verifications
      (tenant_id, organization_id, application_id, evidence_item_id,
       verification_version, verification_state, verified_by, intent_id)
      VALUES ('${TENANT}', '${SCHOOL}', '${APPLICATION}', '${ITEM}',
        ${version}, 'VERIFIED', '${ACTOR}', '${intent}');`;
}

test('FR-002 evidence items: RLS is enabled and direct client roles are denied', async () => {
  const database = await setupDatabase({ withMigration: true });
  const rls = await database.query(
    `SELECT relname, relrowsecurity FROM pg_class
       WHERE relname IN ('admission_evidence_items','admission_evidence_verifications')
       ORDER BY relname`,
  );
  assert.equal(rls.rows.length, 2);
  for (const row of rls.rows) assert.equal(row.relrowsecurity, true, row.relname);
  const policies = await database.query(
    `SELECT tablename, permissive, qual FROM pg_policies
       WHERE tablename IN ('admission_evidence_items','admission_evidence_verifications')`,
  );
  assert.equal(policies.rows.length, 2);
  for (const row of policies.rows) {
    assert.equal(row.permissive, 'RESTRICTIVE');
    assert.equal(row.qual, 'false');
  }
});

test('FR-002 evidence items: a reservation starts RESERVED with no verification column', async () => {
  const database = await setupDatabase({ withMigration: true });
  await database.exec(reserveSql());
  const row = await database.query(
    `SELECT receipt_state, received_at FROM public.admission_evidence_items WHERE id = '${ITEM}'`,
  );
  assert.deepEqual(row.rows[0], { receipt_state: 'RESERVED', received_at: null });
  const columns = await database.query(
    `SELECT column_name FROM information_schema.columns
       WHERE table_name = 'admission_evidence_items' AND column_name ~ '(verif|accept)'`,
  );
  assert.deepEqual(columns.rows, []);
});

test('FR-002 evidence items: an item cannot cite a request of another application, school or tenant', async () => {
  const database = await setupDatabase({ withMigration: true });
  await assert.rejects(database.exec(reserveSql({ application: OTHER_APPLICATION })));
  await assert.rejects(database.exec(reserveSql({ school: OTHER_SCHOOL })));
  await assert.rejects(database.exec(reserveSql({ tenant: OTHER_TENANT })));
});

test('FR-002 evidence items: intent, custody path and item version are unique', async () => {
  const database = await setupDatabase({ withMigration: true });
  await database.exec(reserveSql());
  await assert.rejects(
    database.exec(reserveSql({ id: '70000000-0000-0000-0000-00000000d0a1', version: 2, path: 'p-2' })),
  );
  await assert.rejects(
    database.exec(reserveSql({ id: '70000000-0000-0000-0000-00000000d0a2', version: 2, intent: 'i-2' })),
  );
  await assert.rejects(
    database.exec(reserveSql({ id: '70000000-0000-0000-0000-00000000d0a3', intent: 'i-3', path: 'p-3' })),
  );
  await database.exec(
    reserveSql({ id: '70000000-0000-0000-0000-00000000d0a4', version: 2, intent: 'i-4', path: 'p-4' }),
  );
});

test('FR-002 evidence items: append-only; receipt is the one RESERVED -> RECEIVED move', async () => {
  const database = await setupDatabase({ withMigration: true });
  await database.exec(reserveSql());
  // Receipt columns must move together.
  await assert.rejects(
    database.exec(`UPDATE public.admission_evidence_items SET receipt_state = 'RECEIVED' WHERE id = '${ITEM}'`),
  );
  // No other column may change, and rows are never deleted.
  await assert.rejects(
    database.exec(`UPDATE public.admission_evidence_items SET custody_path = 'elsewhere' WHERE id = '${ITEM}'`),
  );
  await assert.rejects(database.exec(`DELETE FROM public.admission_evidence_items WHERE id = '${ITEM}'`));
  await database.exec(RECEIVE_SQL);
  // RECEIVED is final.
  await assert.rejects(
    database.exec(
      `UPDATE public.admission_evidence_items SET receipt_state = 'RESERVED', received_at = NULL,
         custody_file_ref = NULL, receipt_intent_id = NULL WHERE id = '${ITEM}'`,
    ),
  );
});

test('FR-002 evidence items: verification is a separate append-only fact for RECEIVED evidence only', async () => {
  const database = await setupDatabase({ withMigration: true });
  await database.exec(reserveSql());
  await assert.rejects(database.exec(verifySql()));
  await database.exec(RECEIVE_SQL);
  await database.exec(verifySql());
  await assert.rejects(database.exec(verifySql({ version: 2 })));
  await assert.rejects(database.exec(verifySql({ intent: 'intent-d002-verify-2' })));
  await assert.rejects(
    database.exec(`UPDATE public.admission_evidence_verifications SET verification_state = 'NOT_VERIFIED'`),
  );
  await assert.rejects(database.exec(`DELETE FROM public.admission_evidence_verifications`));
  const item = await database.query(
    `SELECT receipt_state FROM public.admission_evidence_items WHERE id = '${ITEM}'`,
  );
  assert.equal(item.rows[0].receipt_state, 'RECEIVED');
});

test('FR-002 evidence items: without the migration the tables do not exist (control)', async () => {
  const database = await setupDatabase({ withMigration: false });
  await assert.rejects(database.exec(`SELECT 1 FROM public.admission_evidence_items`));
  await assert.rejects(database.exec(`SELECT 1 FROM public.admission_evidence_verifications`));
});
