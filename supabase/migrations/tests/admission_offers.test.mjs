import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import test, { after } from 'node:test';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';

// BP-ADMISSION-OFFER-ISSUE-001 (FR-006, features/feature-04-admissions.md).
// Applies the FR-002 parent, FR-003 review, FR-004 decision and this migration to
// in-process PGlite, so the offer is proven against the real rows it cites.
const thisDirectory = dirname(fileURLToPath(import.meta.url));
const migrations = [
  '20261110124212_admission_evidence_requests.sql',
  '20261110124220_admission_reviews.sql',
  '20261110124226_admission_decisions.sql',
  '20261110124232_admission_offers.sql',
].map((name) => join(thisDirectory, '..', name));

const TENANT = '10000000-0000-0000-0000-000000000007';
const SCHOOL = '20000000-0000-0000-0000-000000000008';
const OTHER_SCHOOL = '20000000-0000-0000-0000-000000000009';
const APPLICATION = '30000000-0000-0000-0000-000000000007';
const DECISION = '60000000-0000-0000-0000-000000000007';
const POLICY = '40000000-0000-0000-0000-000000000007';
const ACTOR = '50000000-0000-0000-0000-000000000007';

const openDatabases = [];

after(async () => {
  for (const database of openDatabases) await database.close();
});

async function setupDatabase({ withOfferMigration }) {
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
  for (const file of migrations.slice(0, withOfferMigration ? 4 : 3)) {
    await database.exec(await readFile(file, 'utf8'));
  }
  if (!withOfferMigration) return database;
  await database.exec(`
    INSERT INTO public.admission_applications (id, tenant_id, organization_id, state)
      VALUES ('${APPLICATION}', '${TENANT}', '${SCHOOL}', 'DECIDED');
    INSERT INTO public.admission_decisions
      (id, tenant_id, organization_id, application_id, decided_by, outcome, reasons, base_versions, intent_id)
      VALUES ('${DECISION}', '${TENANT}', '${SCHOOL}', '${APPLICATION}', '${ACTOR}', 'ADMIT',
        '["Meets published criteria"]'::jsonb, '{"application_version": 1}'::jsonb, 'intent-decision-f006');
    INSERT INTO public.admission_policy_versions
      (id, tenant_id, organization_id, policy_kind, version, deadline_policy_ref, terms_version)
      VALUES ('${POLICY}', '${TENANT}', '${SCHOOL}', 'OFFER_TERMS', 1, 'DEADLINE-POLICY-1', 'TERMS-2026-1');
  `);
  return database;
}

async function expectRejected(promise) {
  await assert.rejects(promise);
}

const OFFER = (intent, { version = 1, school = SCHOOL, state = 'ISSUED' } = {}) => `
  INSERT INTO public.admission_offers
    (tenant_id, organization_id, application_id, decision_id, policy_version_id, offer_version,
     terms_version, expires_at, local_deadline, offer_state, superseded_at, issued_by, intent_id)
    VALUES ('${TENANT}', '${school}', '${APPLICATION}', '${DECISION}', '${POLICY}', ${version},
      'TERMS-2026-1', '2026-12-31T00:00:00Z', '2026-12-15', '${state}',
      ${state === 'SUPERSEDED' ? "now()" : 'NULL'}, '${ACTOR}', '${intent}');`;

test('BP-ADMISSION-OFFER-ISSUE-001: migration enables RLS on the offer table', async () => {
  const database = await setupDatabase({ withOfferMigration: true });
  const result = await database.query(
    `SELECT relrowsecurity FROM pg_class WHERE relname = 'admission_offers'`,
  );
  assert.equal(result.rows[0].relrowsecurity, true);
});

test('BP-ADMISSION-OFFER-ISSUE-001: an offer keeps its exact terms, expiry and school-local deadline', async () => {
  const database = await setupDatabase({ withOfferMigration: true });
  await database.exec(OFFER('intent-offer-0001'));
  const result = await database.query(
    `SELECT terms_version,
            expires_at = '2026-12-31T00:00:00Z'::timestamptz AS same_instant,
            local_deadline::text AS deadline, offer_state
       FROM public.admission_offers WHERE intent_id = 'intent-offer-0001'`,
  );
  assert.equal(result.rows[0].terms_version, 'TERMS-2026-1');
  assert.equal(result.rows[0].same_instant, true);
  assert.equal(result.rows[0].deadline, '2026-12-15');
  assert.equal(result.rows[0].offer_state, 'ISSUED');
});

test('BP-ADMISSION-OFFER-ISSUE-001: two current offers for one application are refused', async () => {
  const database = await setupDatabase({ withOfferMigration: true });
  await database.exec(OFFER('intent-offer-0002', { version: 1 }));
  await expectRejected(database.exec(OFFER('intent-offer-0003', { version: 2 })));
});

test('BP-ADMISSION-OFFER-ISSUE-001: supersession keeps the old version and its terms', async () => {
  const database = await setupDatabase({ withOfferMigration: true });
  await database.exec(OFFER('intent-offer-0004', { version: 1 }));
  await database.exec(`
    UPDATE public.admission_offers SET offer_state = 'SUPERSEDED', superseded_at = now()
      WHERE intent_id = 'intent-offer-0004';
  `);
  await database.exec(OFFER('intent-offer-0005', { version: 2 }));
  const result = await database.query(
    `SELECT offer_version, offer_state, terms_version FROM public.admission_offers ORDER BY offer_version`,
  );
  assert.deepEqual(result.rows.map((row) => row.offer_state), ['SUPERSEDED', 'ISSUED']);
  assert.equal(result.rows[0].terms_version, 'TERMS-2026-1');
});

test('BP-ADMISSION-OFFER-ISSUE-001: issued terms cannot be rewritten or deleted', async () => {
  const database = await setupDatabase({ withOfferMigration: true });
  await database.exec(OFFER('intent-offer-0006'));
  await expectRejected(
    database.exec(
      `UPDATE public.admission_offers SET terms_version = 'TERMS-EDITED' WHERE intent_id = 'intent-offer-0006'`,
    ),
  );
  await expectRejected(
    database.exec(`DELETE FROM public.admission_offers WHERE intent_id = 'intent-offer-0006'`),
  );
});

test('BP-ADMISSION-OFFER-ISSUE-001: a superseded offer cannot return to ISSUED', async () => {
  const database = await setupDatabase({ withOfferMigration: true });
  await database.exec(OFFER('intent-offer-0007', { version: 1 }));
  await database.exec(`
    UPDATE public.admission_offers SET offer_state = 'SUPERSEDED', superseded_at = now()
      WHERE intent_id = 'intent-offer-0007';
  `);
  await expectRejected(
    database.exec(`
      UPDATE public.admission_offers SET offer_state = 'ISSUED', superseded_at = NULL
        WHERE intent_id = 'intent-offer-0007';`),
  );
});

test('BP-ADMISSION-OFFER-ISSUE-001: an offer cannot cite a decision in another school', async () => {
  const database = await setupDatabase({ withOfferMigration: true });
  await expectRejected(database.exec(OFFER('intent-offer-0008', { school: OTHER_SCHOOL })));
});

test('BP-ADMISSION-OFFER-ISSUE-001: a replayed intent cannot create a second offer', async () => {
  const database = await setupDatabase({ withOfferMigration: true });
  await database.exec(OFFER('intent-offer-0009'));
  await expectRejected(database.exec(OFFER('intent-offer-0009', { version: 2 })));
});

test('BP-ADMISSION-OFFER-ISSUE-001: no acceptance, enrolment, payment or guardian column exists on an offer', async () => {
  const database = await setupDatabase({ withOfferMigration: true });
  const result = await database.query(
    `SELECT column_name FROM information_schema.columns
       WHERE table_name = 'admission_offers'
         AND column_name ~ '(accept|enrol|payment|guardian|member)'`,
  );
  assert.deepEqual(result.rows, []);
});

test('BP-ADMISSION-OFFER-ISSUE-001: without the offer migration the table does not exist (control)', async () => {
  const database = await setupDatabase({ withOfferMigration: false });
  await expectRejected(database.exec(`SELECT 1 FROM public.admission_offers`));
});
