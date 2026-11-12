// Run: node --test supabase/migrations/tests/conduct_case_facts.test.mjs
// Applies the real conduct case fact migration to in-process Postgres (PGlite)
// and proves the database guarantees behind FR-003: facts are separate
// versioned rows, versions are unique per incident and kind, a fact may
// reference only an incident of its own tenant, one fact per (tenant, intent),
// facts are append-only, the table has no case status column, and client roles
// read nothing.
import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import test, { after } from 'node:test';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';

const here = dirname(fileURLToPath(import.meta.url));
const migrationsDir = join(here, '..');

const TENANT = '10000000-0000-4000-8000-000000000001';
const OTHER_TENANT = '10000000-0000-4000-8000-000000000002';
const INCIDENT = '70000000-0000-4000-8000-000000000001';
const OTHER_INCIDENT = '70000000-0000-4000-8000-000000000002';
const USER = '40000000-0000-4000-8000-000000000001';
const DIGEST = 'c'.repeat(64);

// Minimal parent tables with the columns the migration references.
const baseSchema = `
  CREATE ROLE anon;
  CREATE ROLE authenticated;
  CREATE ROLE service_role;
  CREATE TABLE public.tenants (id uuid PRIMARY KEY);
  CREATE TABLE public.behavior_incidents (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id uuid NOT NULL REFERENCES public.tenants(id),
    status text NOT NULL DEFAULT 'allegation');
  INSERT INTO public.tenants (id) VALUES ('${TENANT}'), ('${OTHER_TENANT}');
  INSERT INTO public.behavior_incidents (id, tenant_id)
    VALUES ('${INCIDENT}', '${TENANT}');
  INSERT INTO public.behavior_incidents (id, tenant_id)
    VALUES ('${OTHER_INCIDENT}', '${OTHER_TENANT}');
`;

const openDbs = [];
after(async () => {
  await Promise.all(openDbs.map((db) => db.close()));
});

async function freshDb() {
  const db = new PGlite();
  openDbs.push(db);
  await db.exec(baseSchema);
  const files = (await readdir(migrationsDir))
    .filter((f) => f.endsWith('_conduct_case_facts.sql'))
    .sort();
  assert.equal(files.length, 1, 'the conduct case fact migration exists');
  await db.exec(await readFile(join(migrationsDir, files[0]), 'utf8'));
  return db;
}

let intentSeq = 0;
const insertFact = (db, overrides = {}) => {
  intentSeq += 1;
  const row = {
    tenant_id: TENANT,
    incident_id: INCIDENT,
    intent_id: `e0000000-0000-4000-8000-${String(intentSeq).padStart(12, '0')}`,
    request_digest: DIGEST,
    fact_kind: 'protective_measure',
    fact_version: 1,
    reason_code: 'safety_interim',
    authority_actor: USER,
    recorded_by: USER,
    ...overrides,
  };
  const cols = Object.keys(row);
  return db.query(
    `INSERT INTO public.conduct_case_facts (${cols.join(', ')})
     VALUES (${cols.map((_, i) => `$${i + 1}`).join(', ')})`,
    cols.map((c) => row[c]),
  );
};

async function rejects(promise, pattern) {
  await assert.rejects(promise, (error) => {
    assert.match(String(error.message), pattern);
    return true;
  });
}

test('FR-003 each fact kind is its own versioned row on the incident', async () => {
  const db = await freshDb();
  await insertFact(db, { fact_kind: 'protective_measure', fact_version: 1 });
  await insertFact(db, { fact_kind: 'investigation', fact_version: 1 });
  await insertFact(db, { fact_kind: 'protective_measure', fact_version: 2 });
  const { rows } = await db.query(
    `SELECT fact_kind, fact_version FROM public.conduct_case_facts
      ORDER BY fact_kind, fact_version`,
  );
  assert.deepEqual(rows, [
    { fact_kind: 'investigation', fact_version: 1 },
    { fact_kind: 'protective_measure', fact_version: 1 },
    { fact_kind: 'protective_measure', fact_version: 2 },
  ]);
});

test('FR-003 a version is unique per incident and kind', async () => {
  const db = await freshDb();
  await insertFact(db, { fact_kind: 'finding', fact_version: 1 });
  await rejects(
    insertFact(db, { fact_kind: 'finding', fact_version: 1 }),
    /conduct_case_facts_version_key/,
  );
});

test('FR-003 a fact may reference only an incident of its own tenant', async () => {
  const db = await freshDb();
  await rejects(
    insertFact(db, { incident_id: OTHER_INCIDENT }),
    /conduct_case_facts_incident_tenant_fk/,
  );
});

test('FR-003 one fact per (tenant, intent): a replayed intent is refused', async () => {
  const db = await freshDb();
  const intent = '60000000-0000-4000-8000-0000000000f3';
  await insertFact(db, { intent_id: intent });
  await rejects(
    insertFact(db, { intent_id: intent, fact_version: 2 }),
    /conduct_case_facts_intent_key/,
  );
});

test('FR-003 facts are append-only: update and delete are refused', async () => {
  const db = await freshDb();
  await insertFact(db);
  await rejects(
    db.exec(`UPDATE public.conduct_case_facts SET reason_code = 'x'`),
    /append-only/,
  );
  await rejects(db.exec(`DELETE FROM public.conduct_case_facts`), /append-only/);
});

test('FR-003 the fact table carries no case status and does not write the incident status', async () => {
  const db = await freshDb();
  await insertFact(db, { fact_kind: 'finding' });
  const cols = await db.query(
    `SELECT column_name FROM information_schema.columns
      WHERE table_schema = 'public' AND table_name = 'conduct_case_facts'`,
  );
  const names = cols.rows.map((r) => r.column_name);
  assert.equal(names.includes('status'), false);
  const incident = await db.query(
    `SELECT status FROM public.behavior_incidents WHERE id = '${INCIDENT}'`,
  );
  assert.equal(incident.rows[0].status, 'allegation');
});

test('FR-003 a fact kind outside the closed vocabulary is refused', async () => {
  const db = await freshDb();
  await rejects(
    insertFact(db, { fact_kind: 'case_status' }),
    /conduct_case_facts_fact_kind_check/,
  );
});

test('FR-003 RLS is enabled and client roles read no fact rows', async () => {
  const db = await freshDb();
  await insertFact(db);
  const rls = await db.query(
    `SELECT relrowsecurity FROM pg_class WHERE relname = 'conduct_case_facts'`,
  );
  assert.equal(rls.rows[0].relrowsecurity, true);
  await db.exec('GRANT SELECT ON public.conduct_case_facts TO anon');
  await db.exec('SET ROLE anon');
  const seen = await db.query(
    `SELECT count(*)::int AS n FROM public.conduct_case_facts`,
  );
  assert.equal(seen.rows[0].n, 0);
});
