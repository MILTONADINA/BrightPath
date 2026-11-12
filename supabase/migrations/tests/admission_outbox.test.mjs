import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import test, { after } from 'node:test';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';

// BP-CAND-0200 / FR-021 (features/feature-04-admissions.md). Applies the outbox
// migration to in-process PGlite and proves: one fact per (aggregate, event), a
// fact is immutable except its delivery state, a delivered fact stays delivered,
// facts are never deleted, and a failed transaction leaves no fact behind.
const thisDirectory = dirname(fileURLToPath(import.meta.url));
const migration = join(thisDirectory, '..', '20261110124330_admission_outbox.sql');

const TENANT = '10000000-0000-0000-0000-00000000fd21';
const SCHOOL = '20000000-0000-0000-0000-00000000fd21';
const AGGREGATE = '60000000-0000-0000-0000-00000000fd21';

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
  await database.exec(await readFile(migration, 'utf8'));
  return database;
}

const fact = (event = 'ADMISSION_DECISION_RECORDED') => `
  INSERT INTO public.admission_outbox (tenant_id, organization_id, event_type, aggregate_type, aggregate_id, payload)
  VALUES ('${TENANT}', '${SCHOOL}', '${event}', 'AdmissionDecision', '${AGGREGATE}', '{"outcome":"ADMIT"}')`;

async function expectRejected(promise) {
  await assert.rejects(promise);
}

test('BP-CAND-0200 (FR-021): a fact starts PENDING and one fact exists per aggregate and event', async () => {
  const database = await setupDatabase();
  await database.exec(fact());

  await expectRejected(database.exec(fact()));
  await database.exec(fact('ADMISSION_DECISION_CORRECTED'));

  const { rows } = await database.query(
    `SELECT delivery_state, attempts, delivered_at FROM public.admission_outbox ORDER BY event_type`,
  );
  assert.equal(rows.length, 2);
  assert.ok(rows.every((row) => row.delivery_state === 'PENDING' && row.attempts === 0 && row.delivered_at === null));
});

test('BP-CAND-0200 (FR-021): only delivery state, attempts and delivery time may change', async () => {
  const database = await setupDatabase();
  await database.exec(fact());

  await database.exec(`UPDATE public.admission_outbox SET delivery_state = 'INDETERMINATE', attempts = 1`);
  await expectRejected(database.exec(`UPDATE public.admission_outbox SET payload = '{"outcome":"REJECT"}'`));
  await expectRejected(database.exec(`UPDATE public.admission_outbox SET event_type = 'OTHER'`));
  await expectRejected(database.exec(`DELETE FROM public.admission_outbox`));
});

test('BP-CAND-0200 (FR-021): a delivered fact stays delivered and delivered_at is set exactly then', async () => {
  const database = await setupDatabase();
  await database.exec(fact());

  await expectRejected(database.exec(`UPDATE public.admission_outbox SET delivery_state = 'DELIVERED'`));
  await database.exec(`UPDATE public.admission_outbox SET delivery_state = 'DELIVERED', delivered_at = now()`);
  await expectRejected(
    database.exec(`UPDATE public.admission_outbox SET delivery_state = 'PENDING', delivered_at = NULL`),
  );
});

test('BP-CAND-0200 (FR-021): a rolled-back transaction leaves no fact, and RLS is on', async () => {
  const database = await setupDatabase();

  await database.exec('BEGIN');
  await database.exec(fact());
  await database.exec('ROLLBACK');

  const { rows } = await database.query(`SELECT count(*)::int AS facts FROM public.admission_outbox`);
  assert.equal(rows[0].facts, 0);
  const rls = await database.query(`SELECT relrowsecurity FROM pg_class WHERE relname = 'admission_outbox'`);
  assert.equal(rls.rows[0].relrowsecurity, true);
});
