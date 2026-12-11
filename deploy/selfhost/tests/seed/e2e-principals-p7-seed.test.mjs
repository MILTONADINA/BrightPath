// Behaviour checks for the P7 journey fixtures (deploy/selfhost/seed/e2e-principals-p7.sql and .mjs) against a
// DISPOSABLE in-process PGlite database: every committed migration is replayed with the Supabase stub of
// scripts/lib/pglite-whole-chain-replay.mjs, then seed/synthetic-seed.sql and seed/e2e-principals.sql run as
// seed.sh and seed/e2e-principals.mjs run them (their psql password variables are replaced by one synthetic
// placeholder here; no credential exists in this test), then the P7 fixtures run twice. No container, staging
// stack or hosted database is touched.
//   node --test deploy/selfhost/tests/seed/e2e-principals-p7-seed.test.mjs
// regression.sh runs it (test_p7_fixtures_idempotent); it sits below tests/ so gate [71] of scripts/ci-local-gates.sh,
// which names every top-level test file literally, keeps its list.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { after, before, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';
import { btree_gist } from '@electric-sql/pglite/contrib/btree_gist';
import { pg_trgm } from '@electric-sql/pglite/contrib/pg_trgm';
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto';
import { MIGRATION_FILE, SUPABASE_STUB } from '../../../../scripts/lib/pglite-whole-chain-replay.mjs';
import { P7_FIXTURE_KEYS, P7_FIXTURE_SQL, P7_OPS_B_FIXTURE_KEYS, readP7Sql } from '../../seed/e2e-principals-p7.mjs';

const SELFHOST = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const ROOT = join(SELFHOST, '..', '..');
const SEED_DIR = join(SELFHOST, 'seed');
const TENANT_ID = '5e1f0001-0000-4000-8000-000000000001';
const SCHOOL_ID = '5e1f0002-0000-4000-8000-000000000001';
const PLACEHOLDER = "'synthetic-test-placeholder'";

// GoTrue-owned columns and tables the two seeds write that the shared replay stub does not carry.
const AUTH_EXTRA = `
CREATE EXTENSION IF NOT EXISTS pgcrypto WITH SCHEMA extensions;
ALTER TABLE auth.users ADD COLUMN instance_id uuid, ADD COLUMN confirmation_token text, ADD COLUMN recovery_token text,
  ADD COLUMN email_change_token_new text, ADD COLUMN email_change text, ADD COLUMN phone_change text,
  ADD COLUMN phone_change_token text, ADD COLUMN reauthentication_token text, ADD COLUMN email_change_token_current text,
  ADD COLUMN IF NOT EXISTS is_sso_user boolean DEFAULT false;
CREATE TABLE auth.identities (id uuid, user_id uuid, identity_data jsonb, provider text, provider_id text,
  last_sign_in_at timestamptz, created_at timestamptz, updated_at timestamptz, PRIMARY KEY (provider_id, provider));
CREATE TABLE auth.mfa_factors (id uuid PRIMARY KEY, user_id uuid, factor_type text, status text);
`;

/** psql variables (:'name') become one synthetic placeholder; nothing else in the seed files is rewritten. */
const withoutPsqlVariables = (sql) => sql.replace(/:'[a-z0-9_]+'/g, PLACEHOLDER);

/** One fingerprint per public table (row count and an md5 over every row's text), in table-name order. */
const SNAPSHOT_SQL = `
CREATE OR REPLACE FUNCTION pg_temp.bp_snapshot() RETURNS TABLE (table_name text, row_count bigint, digest text)
LANGUAGE plpgsql AS $$
DECLARE r record;
BEGIN
  FOR r IN SELECT c.relname FROM pg_class c WHERE c.relnamespace = 'public'::regnamespace AND c.relkind IN ('r', 'p')
           ORDER BY c.relname LOOP
    table_name := r.relname;
    EXECUTE format('SELECT count(*), md5(coalesce(string_agg(t::text, %L ORDER BY t::text), %L)) FROM public.%I t',
                   '|', '', r.relname) INTO row_count, digest;
    RETURN NEXT;
  END LOOP;
END $$;
SELECT table_name, row_count, digest FROM pg_temp.bp_snapshot();
`;

let db;
let firstRun;
let secondRun;
let beforeFixtures;

async function snapshot() {
  const results = await db.exec(SNAPSHOT_SQL);
  return new Map(results.at(-1).rows.map((row) => [row.table_name, `${row.row_count}:${row.digest}`]));
}

async function exportFixtures() {
  const results = await db.exec(P7_FIXTURE_SQL(TENANT_ID, SCHOOL_ID));
  return results.at(-1).rows.map((row) => Object.values(row)[0]);
}

before(async () => {
  db = new PGlite({ extensions: { btree_gist, pg_trgm, pgcrypto } });
  await db.exec(SUPABASE_STUB);
  await db.exec(AUTH_EXTRA);
  const migrations = join(ROOT, 'supabase', 'migrations');
  for (const file of readdirSync(migrations).filter((f) => MIGRATION_FILE.test(f)).sort()) {
    await db.exec(readFileSync(join(migrations, file), 'utf8'));
  }
  await db.exec(withoutPsqlVariables(readFileSync(join(SEED_DIR, 'synthetic-seed.sql'), 'utf8')));
  await db.exec(withoutPsqlVariables(readFileSync(join(SEED_DIR, 'e2e-principals.sql'), 'utf8')));
  beforeFixtures = await snapshot();
  await db.exec(readP7Sql(SEED_DIR));
  firstRun = await snapshot();
  await db.exec(readP7Sql(SEED_DIR));
  secondRun = await snapshot();
}, { timeout: 600_000 });

after(async () => {
  await db?.close();
});

test('a second run of the P7 fixtures changes nothing: every public table keeps its rows and their content', () => {
  assert.equal(secondRun.size, firstRun.size);
  const changed = [...firstRun].filter(([table, print]) => secondRun.get(table) !== print).map(([table]) => table);
  assert.deepEqual(changed, []);
});

test('the fixtures add rows only to the fixture tables, and write no grant, role, capability or HR row', () => {
  // An exact set: any grant, role, purpose-grant, capability or HR table that changed would be listed here.
  // realtime_events is the database's own insert trigger on the conversation message (not a seed statement).
  const grew = [...firstRun].filter(([table, print]) => beforeFixtures.get(table) !== print).map(([table]) => table).sort();
  // The three *_versions tables are the learner-onboarding prerequisites (BP-LEARNER-ONBOARD-001): a published
  // enrolment prerequisite policy, a published calendar version and one published class. They are school
  // configuration, not authority, and their scope is asserted by the next test.
  assert.deepEqual(grew, [
    'academic_calendar_versions', 'academic_cohort_versions',
    'admission_applications', 'asset_categories', 'assets', 'behavior_incidents', 'conduct_allegations',
    'conduct_protective_measures', 'conversation_messages', 'conversation_participants', 'conversations',
    'disciplinary_hearings', 'dormitories', 'enrolment_prerequisite_policy_versions',
    'library_copies', 'library_copy_custody', 'library_titles',
    'realtime_events', 'route_stops', 'stock_movements', 'store_items', 'transport_handover_authorities',
    'transport_routes', 'transport_trips', 'transport_vehicles',
  ]);
});

test('the learner-onboarding prerequisite rows carry the synthetic tenant and school, and nothing else was published', async () => {
  // Fixture ids of kind 45 (0x2d). A school that already has a published policy or calendar keeps its own:
  // the seed inserts these only where none exists, so each table holds at most the fixture's rows here.
  for (const table of ['enrolment_prerequisite_policy_versions', 'academic_calendar_versions', 'academic_cohort_versions']) {
    const { rows } = await db.query(
      `SELECT count(*)::int AS n FROM public.${table} WHERE id::text ~ '^5e1f002d-'
         AND (tenant_id IS DISTINCT FROM '${TENANT_ID}'::uuid OR organization_id IS DISTINCT FROM '${SCHOOL_ID}'::uuid)`,
    );
    assert.equal(rows[0].n, 0, `${table} has a fixture row outside the synthetic tenant or school`);
    const { rows: own } = await db.query(`SELECT count(*)::int AS n FROM public.${table} WHERE id::text ~ '^5e1f002d-'`);
    assert.ok(own[0].n > 0, `${table} has no fixture row`);
  }
});

test('every school operations row carries the synthetic tenant, and the school where its table has one', async () => {
  const tables = ['behavior_incidents', 'conduct_allegations', 'conduct_protective_measures', 'disciplinary_hearings',
    'library_titles', 'library_copies', 'library_copy_custody', 'transport_routes', 'route_stops', 'transport_vehicles',
    'transport_trips', 'transport_handover_authorities', 'asset_categories', 'assets', 'store_items', 'stock_movements'];
  for (const table of tables) {
    const { rows: columns } = await db.query(
      `SELECT column_name FROM information_schema.columns WHERE table_schema = 'public' AND table_name = $1
         AND column_name = 'organization_id'`,
      [table],
    );
    const school = columns.length ? ` OR organization_id IS DISTINCT FROM '${SCHOOL_ID}'::uuid` : '';
    const { rows } = await db.query(
      `SELECT count(*)::int AS n FROM public.${table} WHERE id::text ~ '^5e1f002[89a-c]-'
         AND (tenant_id IS DISTINCT FROM '${TENANT_ID}'::uuid${school})`,
    );
    assert.equal(rows[0].n, 0, `${table} has a fixture row outside the synthetic tenant or school`);
    const { rows: own } = await db.query(`SELECT count(*)::int AS n FROM public.${table} WHERE id::text ~ '^5e1f002[89a-c]-'`);
    assert.ok(own[0].n > 0, `${table} has no fixture row`);
  }
});

test('the export names every P7 key exactly once, with the values the journeys use', async () => {
  const lines = await exportFixtures();
  const values = Object.fromEntries(lines.map((line) => [line.slice(0, line.indexOf('=')), line.slice(line.indexOf('=') + 1)]));
  assert.equal(lines.length, P7_FIXTURE_KEYS.length, `exported: ${Object.keys(values).join(', ')}`);
  assert.deepEqual(Object.keys(values).sort(), [...P7_FIXTURE_KEYS].sort());
  assert.equal(values.E2E_LIBRARY_COPY_IDENTIFIER, 'SYN-LIB-0001');
  assert.equal(values.E2E_TRANSPORT_LEARNER_ADMISSION, 'SYN-0056');
  assert.equal(values.E2E_TRANSPORT_NOCONSENT_ADMISSION, 'SYN-0057');
  assert.equal(values.E2E_ASSET_RECIPIENT_NAME, 'Synthetic Teacher');
  assert.equal(values.E2E_STOCK_COUNTED_QUANTITY, '37', 'on-hand 40 from the opening receipt, minus 3');
});

test('a consumed hearing is no longer exported (the journey records receipts on it)', async () => {
  await db.exec(`
    BEGIN;
    INSERT INTO public.conduct_hearing_receipts (tenant_id, hearing_id, intent_id, request_digest, receipt_kind,
                                                 accessible, delivered_on, recorded_by)
    VALUES ('${TENANT_ID}', '5e1f0028-0000-4000-8000-000000000006', gen_random_uuid(), repeat('a', 64),
            'notice_delivered', false, current_date, '5e1f000d-0000-4000-8000-000000000002');
  `);
  try {
    const keys = (await exportFixtures()).map((line) => line.slice(0, line.indexOf('=')));
    assert.ok(!keys.includes('E2E_CONDUCT_HEARING_ID'));
    assert.ok(keys.includes('E2E_CONDUCT_INCIDENT_ID'));
  } finally {
    await db.exec('ROLLBACK;');
  }
});

test('the portal gate reads exactly the school operations keys the seed exports', () => {
  const gate = readFileSync(join(ROOT, 'apps', 'portal', 'e2e', 'full-school-ops-b-gate.ts'), 'utf8');
  const block = gate.slice(gate.indexOf('export const OPS_B_FIXTURE_KEYS'), gate.indexOf('] as const;'));
  const keys = [...block.matchAll(/'(E2E_[A-Z_]+)'/g)].map((match) => match[1]);
  assert.deepEqual([...keys].sort(), [...P7_OPS_B_FIXTURE_KEYS].sort());
});

test('no HR admission flag is pretended: the seed never names E2E_HR_FEATURES_ADMITTED as a value it writes', () => {
  for (const file of ['e2e-principals-p7.sql', 'e2e-principals-p7.mjs', 'e2e-principals.mjs']) {
    const source = readFileSync(join(SEED_DIR, file), 'utf8');
    assert.doesNotMatch(source, /E2E_HR_FEATURES_ADMITTED\s*=/, file);
  }
  assert.ok(!P7_FIXTURE_KEYS.includes('E2E_HR_FEATURES_ADMITTED'));
});

test('the fixtures file names the compose project only when the seed run was given one', () => {
  const source = readFileSync(join(SEED_DIR, 'e2e-principals.mjs'), 'utf8');
  assert.match(source, /const project = \(process\.env\.COMPOSE_PROJECT_NAME \?\? ''\)\.trim\(\);/);
  assert.match(source, /\? \[`COMPOSE_PROJECT_NAME=\$\{project\}`\] : \[\]/);
});
