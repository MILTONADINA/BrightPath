import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import test, { after } from 'node:test';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';

// BP-ADMISSION-CAPACITY-RESERVE-001 (FR-005, features/feature-04-admissions.md).
// Applies the FR-002..FR-010 admission migrations and the capacity migration to
// in-process PGlite and proves the database itself keeps capacity exact: a slot has
// one active holder, a slot cannot exceed the capacity of its version, a reservation
// leaves RESERVED once, and capacity versions are append-only.
const thisDirectory = dirname(fileURLToPath(import.meta.url));
const migrations = [
  '20261110145611_admission_evidence_requests.sql',
  '20261110150704_admission_reviews.sql',
  '20261110151349_admission_decisions.sql',
  '20261110151952_admission_offers.sql',
  '20261110154932_admission_offer_expiry.sql',
  '20261110165515_admission_capacity_reservations.sql',
].map((name) => join(thisDirectory, '..', name));

const TENANT = '10000000-0000-0000-0000-00000000fc05';
const SCHOOL = '20000000-0000-0000-0000-00000000fc05';
const PROGRAMME = '80000000-0000-0000-0000-00000000fc05';
const PERIOD = '90000000-0000-0000-0000-00000000fc05';
const ACTOR = '50000000-0000-0000-0000-00000000fc05';
const VERSION = '81000000-0000-0000-0000-00000000fc05';
const offerId = (n) => `70000000-0000-0000-0000-00000000fc0${n}`;
const applicationId = (n) => `30000000-0000-0000-0000-00000000fc0${n}`;
const decisionId = (n) => `60000000-0000-0000-0000-00000000fc0${n}`;

const openDatabases = [];

after(async () => {
  for (const database of openDatabases) await database.close();
});

async function setupDatabase(capacity = 1) {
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
    INSERT INTO public.admission_policy_versions (id, tenant_id, organization_id, policy_kind, version, deadline_policy_ref, terms_version)
      VALUES ('40000000-0000-0000-0000-00000000fc05', '${TENANT}', '${SCHOOL}', 'OFFER_TERMS', 1, 'DL-1', 'TERMS-1');
    INSERT INTO public.admission_capacity_versions (id, tenant_id, organization_id, programme_id, period_id, version, capacity)
      VALUES ('${VERSION}', '${TENANT}', '${SCHOOL}', '${PROGRAMME}', '${PERIOD}', 1, ${capacity});
  `);
  for (const n of [1, 2]) {
    await database.exec(`
      INSERT INTO public.admission_applications (id, tenant_id, organization_id, state)
        VALUES ('${applicationId(n)}', '${TENANT}', '${SCHOOL}', 'OFFERED');
      INSERT INTO public.admission_decisions (id, tenant_id, organization_id, application_id, decided_by, outcome, reasons, base_versions, intent_id)
        VALUES ('${decisionId(n)}', '${TENANT}', '${SCHOOL}', '${applicationId(n)}', '${ACTOR}', 'ADMIT', '["meets criteria"]', '{}', 'intent-cap-db-decision-${n}');
      INSERT INTO public.admission_offers (id, tenant_id, organization_id, application_id, decision_id, policy_version_id, offer_version, terms_version, expires_at, local_deadline, issued_by, intent_id)
        VALUES ('${offerId(n)}', '${TENANT}', '${SCHOOL}', '${applicationId(n)}', '${decisionId(n)}', '40000000-0000-0000-0000-00000000fc05', 1, 'TERMS-1', '2026-12-15T12:00:00Z', '2026-12-15', '${ACTOR}', 'intent-cap-db-offer-${n}');
    `);
  }
  return database;
}

const reserve = (n, slot, intent) => `
  INSERT INTO public.admission_capacity_reservations
    (tenant_id, organization_id, offer_id, application_id, programme_id, period_id, capacity_version_id, slot_no, expires_at, reserved_by, intent_id)
  VALUES ('${TENANT}', '${SCHOOL}', '${offerId(n)}', '${applicationId(n)}', '${PROGRAMME}', '${PERIOD}', '${VERSION}', ${slot}, '2026-12-15T12:00:00Z', '${ACTOR}', '${intent}')`;

async function expectRejected(promise) {
  await assert.rejects(promise);
}

test('BP-ADMISSION-CAPACITY-RESERVE-001 (FR-005): the database refuses a second active holder of the last slot', async () => {
  const database = await setupDatabase(1);
  await database.exec(reserve(1, 1, 'intent-cap-db-1'));

  await expectRejected(database.exec(reserve(2, 1, 'intent-cap-db-2')));

  const { rows } = await database.query(
    `SELECT count(*)::int AS held FROM public.admission_capacity_reservations WHERE state = 'RESERVED'`,
  );
  assert.equal(rows[0].held, 1);
});

test('BP-ADMISSION-CAPACITY-RESERVE-001 (FR-005): a slot beyond the capacity of its version is refused', async () => {
  const database = await setupDatabase(1);

  await expectRejected(database.exec(reserve(1, 2, 'intent-cap-db-over')));
  await expectRejected(database.exec(reserve(1, 0, 'intent-cap-db-zero')));
});

test('BP-ADMISSION-CAPACITY-RESERVE-001 (FR-005): one active reservation per offer, one per intent', async () => {
  const database = await setupDatabase(2);
  await database.exec(reserve(1, 1, 'intent-cap-db-a'));

  await expectRejected(database.exec(reserve(1, 2, 'intent-cap-db-b')));
  await expectRejected(database.exec(reserve(2, 2, 'intent-cap-db-a')));
});

test('BP-ADMISSION-CAPACITY-RESERVE-001 (FR-005): a reservation leaves RESERVED once and frees its slot', async () => {
  const database = await setupDatabase(1);
  await database.exec(reserve(1, 1, 'intent-cap-db-release'));

  await database.exec(`
    UPDATE public.admission_capacity_reservations
      SET state = 'EXPIRED', released_at = now() WHERE offer_id = '${offerId(1)}'`);
  await expectRejected(
    database.exec(`UPDATE public.admission_capacity_reservations SET state = 'RESERVED', released_at = NULL`),
  );
  await expectRejected(
    database.exec(`UPDATE public.admission_capacity_reservations SET state = 'RELEASED'`),
  );
  await expectRejected(database.exec(`DELETE FROM public.admission_capacity_reservations`));
  await database.exec(reserve(2, 1, 'intent-cap-db-reuse'));

  const { rows } = await database.query(
    `SELECT state FROM public.admission_capacity_reservations ORDER BY created_at, intent_id`,
  );
  assert.deepEqual(rows.map((row) => row.state).sort(), ['EXPIRED', 'RESERVED']);
});

test('BP-ADMISSION-CAPACITY-RESERVE-001 (FR-005): reservation fields are immutable and a RESERVED row has no release time', async () => {
  const database = await setupDatabase(2);
  await database.exec(reserve(1, 1, 'intent-cap-db-immutable'));

  await expectRejected(
    database.exec(`UPDATE public.admission_capacity_reservations SET slot_no = 2`),
  );
  await expectRejected(
    database.exec(`UPDATE public.admission_capacity_reservations SET released_at = now()`),
  );
});

test('BP-ADMISSION-CAPACITY-RESERVE-001 (FR-005): a capacity version is append-only and RLS is on', async () => {
  const database = await setupDatabase(1);

  await expectRejected(
    database.exec(`UPDATE public.admission_capacity_versions SET capacity = 50`),
  );
  await expectRejected(database.exec(`DELETE FROM public.admission_capacity_versions`));
  const { rows } = await database.query(
    `SELECT relname, relrowsecurity FROM pg_class
       WHERE relname IN ('admission_capacity_versions', 'admission_capacity_reservations')`,
  );
  assert.equal(rows.length, 2);
  assert.ok(rows.every((row) => row.relrowsecurity === true));
});
