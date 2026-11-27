import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import test, { after } from 'node:test';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';

// BP-APPLICATION-CORRECT-001 (FR-008, features/feature-04-admissions.md). Applies
// the FR-002 parent and this migration to in-process PGlite and proves the
// database itself keeps correction history append-only and scoped.
const thisDirectory = dirname(fileURLToPath(import.meta.url));
const migrations = [
  '20261110124212_admission_evidence_requests.sql',
  '20261110124243_admission_corrections.sql',
].map((name) => join(thisDirectory, '..', name));

const TENANT = '10000000-0000-0000-0000-000000000008';
const SCHOOL = '20000000-0000-0000-0000-000000000008';
const OTHER_SCHOOL = '20000000-0000-0000-0000-000000000009';
const APPLICATION = '30000000-0000-0000-0000-000000000008';
const CORRECTOR = '50000000-0000-0000-0000-000000000008';

const openDatabases = [];

after(async () => {
  for (const database of openDatabases) await database.close();
});

async function setupDatabase() {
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
    INSERT INTO tenants (id) VALUES ('${TENANT}');
    INSERT INTO organizations (id) VALUES ('${SCHOOL}'), ('${OTHER_SCHOOL}');
  `);
  for (const file of migrations) {
    await database.exec(await readFile(file, 'utf8'));
  }
  await database.exec(`
    INSERT INTO public.admission_applications (id, tenant_id, organization_id, state)
      VALUES ('${APPLICATION}', '${TENANT}', '${SCHOOL}', 'UNDER_REVIEW');
  `);
  return database;
}

function insertCorrection(version, intent, school = SCHOOL) {
  return `
    INSERT INTO public.admission_corrections (
      tenant_id, organization_id, application_id, correction_version,
      base_version, correction_kind, reason, corrected_by, intent_id
    ) VALUES (
      '${TENANT}', '${school}', '${APPLICATION}', ${version}, 1,
      'EVIDENCE_CHANGED', 'Evidence file replaced', '${CORRECTOR}', '${intent}'
    );
  `;
}

async function expectRejected(promise) {
  await assert.rejects(promise);
}

test('BP-APPLICATION-CORRECT-001 (FR-008): a correction row is retained and cannot be updated or deleted', async () => {
  const database = await setupDatabase();
  await database.exec(insertCorrection(1, 'intent-correct-db-01'));

  await expectRejected(
    database.exec(
      `UPDATE public.admission_corrections SET reason = 'rewritten'`,
    ),
  );
  await expectRejected(database.exec(`DELETE FROM public.admission_corrections`));

  const { rows } = await database.query(
    `SELECT reason FROM public.admission_corrections`,
  );
  assert.deepEqual(rows, [{ reason: 'Evidence file replaced' }]);
});

test('BP-APPLICATION-CORRECT-001 (FR-008): the database refuses a duplicate version and a duplicate intent', async () => {
  const database = await setupDatabase();
  await database.exec(insertCorrection(1, 'intent-correct-db-02'));

  await expectRejected(database.exec(insertCorrection(1, 'intent-correct-db-03')));
  await expectRejected(database.exec(insertCorrection(2, 'intent-correct-db-02')));
});

test('BP-APPLICATION-CORRECT-001 (FR-008): a correction for a school outside the application scope is refused', async () => {
  const database = await setupDatabase();

  await expectRejected(
    database.exec(insertCorrection(1, 'intent-correct-db-04', OTHER_SCHOOL)),
  );
});

test('BP-APPLICATION-CORRECT-001 (FR-008): a blank reason is refused by the CHECK', async () => {
  const database = await setupDatabase();

  await expectRejected(
    database.exec(`
      INSERT INTO public.admission_corrections (
        tenant_id, organization_id, application_id, correction_version,
        base_version, correction_kind, reason, corrected_by, intent_id
      ) VALUES (
        '${TENANT}', '${SCHOOL}', '${APPLICATION}', 1, 1,
        'EVIDENCE_CHANGED', '   ', '${CORRECTOR}', 'intent-correct-db-05'
      );
    `),
  );
});
