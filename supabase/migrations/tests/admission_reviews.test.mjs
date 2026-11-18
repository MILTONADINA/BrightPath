import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import test, { after } from 'node:test';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';

// BP-APPLICATION-REVIEW-001 (FR-003, features/feature-04-admissions.md).
// Applies the FR-002 parent migration and then this migration to in-process
// PGlite, so the review table is proven against the real parent it cites.
const thisDirectory = dirname(fileURLToPath(import.meta.url));
const parentMigration = join(
  thisDirectory,
  '..',
  '20261110124212_admission_evidence_requests.sql',
);
const reviewMigration = join(
  thisDirectory,
  '..',
  '20261110124220_admission_reviews.sql',
);

const TENANT = '10000000-0000-0000-0000-000000000004';
const OTHER_TENANT = '10000000-0000-0000-0000-000000000005';
const SCHOOL = '20000000-0000-0000-0000-000000000004';
const OTHER_SCHOOL = '20000000-0000-0000-0000-000000000005';
const APPLICATION = '30000000-0000-0000-0000-000000000004';
const REVIEWER = '50000000-0000-0000-0000-000000000004';

const openDatabases = [];

after(async () => {
  for (const database of openDatabases) await database.close();
});

async function setupDatabase({ withReviewMigration }) {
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
  if (!withReviewMigration) return database;
  await database.exec(await readFile(reviewMigration, 'utf8'));
  await database.exec(`
    INSERT INTO public.admission_applications (id, tenant_id, organization_id)
      VALUES ('${APPLICATION}', '${TENANT}', '${SCHOOL}');
  `);
  return database;
}

async function expectRejected(promise) {
  await assert.rejects(promise);
}

test('BP-APPLICATION-REVIEW-001: migration enables RLS on the review table', async () => {
  const database = await setupDatabase({ withReviewMigration: true });
  const result = await database.query(
    `SELECT relrowsecurity FROM pg_class WHERE relname = 'admission_reviews'`,
  );
  assert.equal(result.rows[0].relrowsecurity, true);
});

test('BP-APPLICATION-REVIEW-001: a review records the reviewer and source versions for the cited application', async () => {
  const database = await setupDatabase({ withReviewMigration: true });
  await database.exec(`
    INSERT INTO public.admission_reviews
      (tenant_id, organization_id, application_id, reviewer_id, review_state, source_versions, intent_id, conflict_declared)
      VALUES ('${TENANT}', '${SCHOOL}', '${APPLICATION}', '${REVIEWER}', 'READY_FOR_DECISION',
        '{"evidence_request_version": 1}'::jsonb, 'intent-review-0001', false);
  `);
  const result = await database.query(
    `SELECT source_versions->>'evidence_request_version' AS version
       FROM public.admission_reviews WHERE intent_id = 'intent-review-0001'`,
  );
  assert.equal(result.rows[0].version, '1');
});

test('BP-APPLICATION-REVIEW-001: the database refuses a review recorded with a declared conflict', async () => {
  const database = await setupDatabase({ withReviewMigration: true });
  await expectRejected(
    database.exec(`
      INSERT INTO public.admission_reviews
        (tenant_id, organization_id, application_id, reviewer_id, review_state, conflict_declared, intent_id)
        VALUES ('${TENANT}', '${SCHOOL}', '${APPLICATION}', '${REVIEWER}', 'IN_REVIEW', true, 'intent-review-0002');`),
  );
});

test('BP-APPLICATION-REVIEW-001: a review cannot cite an application in another school or tenant', async () => {
  const database = await setupDatabase({ withReviewMigration: true });
  await expectRejected(
    database.exec(`
      INSERT INTO public.admission_reviews
        (tenant_id, organization_id, application_id, reviewer_id, review_state, intent_id)
        VALUES ('${TENANT}', '${OTHER_SCHOOL}', '${APPLICATION}', '${REVIEWER}', 'IN_REVIEW', 'intent-review-0003');`),
  );
  await expectRejected(
    database.exec(`
      INSERT INTO public.admission_reviews
        (tenant_id, organization_id, application_id, reviewer_id, review_state, intent_id)
        VALUES ('${OTHER_TENANT}', '${SCHOOL}', '${APPLICATION}', '${REVIEWER}', 'IN_REVIEW', 'intent-review-0004');`),
  );
});

test('BP-APPLICATION-REVIEW-001: a replayed intent cannot create a second review', async () => {
  const database = await setupDatabase({ withReviewMigration: true });
  const insert = `
    INSERT INTO public.admission_reviews
      (tenant_id, organization_id, application_id, reviewer_id, review_state, intent_id)
      VALUES ('${TENANT}', '${SCHOOL}', '${APPLICATION}', '${REVIEWER}', 'IN_REVIEW', 'intent-review-0005');`;
  await database.exec(insert);
  await expectRejected(database.exec(insert));
});

test('BP-APPLICATION-REVIEW-001: no verification or acceptance column exists on a review', async () => {
  const database = await setupDatabase({ withReviewMigration: true });
  const result = await database.query(
    `SELECT column_name FROM information_schema.columns
       WHERE table_name = 'admission_reviews'
         AND column_name ~ '(verif|accept|decision|offer)'`,
  );
  assert.deepEqual(result.rows, []);
});

test('BP-APPLICATION-REVIEW-001: without the review migration the table does not exist (control)', async () => {
  const database = await setupDatabase({ withReviewMigration: false });
  await expectRejected(database.exec(`SELECT 1 FROM public.admission_reviews`));
});
