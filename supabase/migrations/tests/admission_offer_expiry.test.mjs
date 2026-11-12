import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import test, { after } from 'node:test';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';

// BP-APPLICATION-EXPIRE-001 (FR-010, features/feature-04-admissions.md). Applies the
// FR-002 parent, FR-003 review, FR-004 decision, FR-006 offer and this migration to
// in-process PGlite and proves the database keeps the offer state graph and the
// expiry policy history append-only.
const thisDirectory = dirname(fileURLToPath(import.meta.url));
const migrations = [
  '20261110124212_admission_evidence_requests.sql',
  '20261110124220_admission_reviews.sql',
  '20261110124226_admission_decisions.sql',
  '20261110124232_admission_offers.sql',
  '20261110124251_admission_offer_expiry.sql',
].map((name) => join(thisDirectory, '..', name));

const TENANT = '10000000-0000-0000-0000-00000000fa20';
const SCHOOL = '20000000-0000-0000-0000-00000000fa20';
const APPLICATION = '30000000-0000-0000-0000-00000000fa20';
const DECISION = '60000000-0000-0000-0000-00000000fa20';
const OFFER_POLICY = '40000000-0000-0000-0000-00000000fa20';
const EXPIRY_POLICY = '41000000-0000-0000-0000-00000000fa20';
const OFFER = '70000000-0000-0000-0000-00000000fa20';
const ACTOR = '50000000-0000-0000-0000-00000000fa20';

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
    INSERT INTO organizations (id) VALUES ('${SCHOOL}');
  `);
  for (const file of migrations) {
    await database.exec(await readFile(file, 'utf8'));
  }
  await database.exec(`
    INSERT INTO public.admission_applications (id, tenant_id, organization_id, state)
      VALUES ('${APPLICATION}', '${TENANT}', '${SCHOOL}', 'OFFERED');
    INSERT INTO public.admission_decisions (id, tenant_id, organization_id, application_id, decided_by, outcome, reasons, base_versions, intent_id)
      VALUES ('${DECISION}', '${TENANT}', '${SCHOOL}', '${APPLICATION}', '${ACTOR}', 'ADMIT', '["meets criteria"]', '{}', 'intent-expire-db-decision');
    INSERT INTO public.admission_policy_versions (id, tenant_id, organization_id, policy_kind, version, deadline_policy_ref, terms_version)
      VALUES ('${OFFER_POLICY}', '${TENANT}', '${SCHOOL}', 'OFFER_TERMS', 1, 'DL-1', 'TERMS-1');
    INSERT INTO public.admission_offers (id, tenant_id, organization_id, application_id, decision_id, policy_version_id, offer_version, terms_version, expires_at, local_deadline, issued_by, intent_id)
      VALUES ('${OFFER}', '${TENANT}', '${SCHOOL}', '${APPLICATION}', '${DECISION}', '${OFFER_POLICY}', 1, 'TERMS-1', '2026-11-10T12:00:00Z', '2026-11-10', '${ACTOR}', 'intent-expire-db-offer');
  `);
  return database;
}

async function expectRejected(promise) {
  await assert.rejects(promise);
}

test('BP-APPLICATION-EXPIRE-001 (FR-010): an ISSUED offer expires with expired_at, and an EXPIRED offer is terminal', async () => {
  const database = await setupDatabase();

  await database.exec(`
    UPDATE public.admission_offers
      SET offer_state = 'EXPIRED', expired_at = '2026-11-10T21:00:00Z'
      WHERE id = '${OFFER}';
  `);
  await expectRejected(
    database.exec(`UPDATE public.admission_offers SET offer_state = 'SUPERSEDED', superseded_at = now() WHERE id = '${OFFER}'`),
  );
  await expectRejected(
    database.exec(`UPDATE public.admission_offers SET offer_state = 'ISSUED', expired_at = NULL WHERE id = '${OFFER}'`),
  );
  await expectRejected(database.exec(`DELETE FROM public.admission_offers WHERE id = '${OFFER}'`));

  const { rows } = await database.query(
    `SELECT offer_state, expired_at FROM public.admission_offers WHERE id = '${OFFER}'`,
  );
  assert.equal(rows[0].offer_state, 'EXPIRED');
});

test('BP-APPLICATION-EXPIRE-001 (FR-010): expired_at must be set exactly when the offer is EXPIRED', async () => {
  const database = await setupDatabase();

  await expectRejected(
    database.exec(`UPDATE public.admission_offers SET offer_state = 'EXPIRED' WHERE id = '${OFFER}'`),
  );
  await expectRejected(
    database.exec(`UPDATE public.admission_offers SET expired_at = now() WHERE id = '${OFFER}'`),
  );
});

test('BP-APPLICATION-EXPIRE-001 (FR-010): an expiry policy version is append-only and cannot be deleted', async () => {
  const database = await setupDatabase();
  await database.exec(`
    INSERT INTO public.admission_expiry_policy_versions (id, tenant_id, organization_id, version, deadline_policy_ref)
      VALUES ('${EXPIRY_POLICY}', '${TENANT}', '${SCHOOL}', 1, 'EXPIRY-1');
  `);

  await expectRejected(
    database.exec(`UPDATE public.admission_expiry_policy_versions SET deadline_policy_ref = 'EXPIRY-X'`),
  );
  await expectRejected(database.exec(`DELETE FROM public.admission_expiry_policy_versions`));
});
