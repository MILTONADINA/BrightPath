// Run: node --test supabase/migrations/tests/conduct_hearing_receipts.test.mjs
// Applies the real conduct hearing receipt migration to in-process Postgres
// (PGlite) and proves the database guarantees behind FR-006: a receipt is
// append-only, one receipt per (tenant, intent), a receipt may reference only a
// hearing of its own tenant, a presence or absence receipt must name a party,
// and client roles read nothing.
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
const HEARING = '50000000-0000-4000-8000-000000000001';
const OTHER_HEARING = '50000000-0000-4000-8000-000000000002';
const USER = '40000000-0000-4000-8000-000000000001';
const DIGEST = 'b'.repeat(64);

// Minimal parent tables with the columns the migration references.
const baseSchema = `
  CREATE ROLE anon;
  CREATE ROLE authenticated;
  CREATE ROLE service_role;
  CREATE TABLE public.tenants (id uuid PRIMARY KEY);
  CREATE TABLE public.disciplinary_hearings (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id uuid NOT NULL REFERENCES public.tenants(id),
    hearing_date date NOT NULL);
  INSERT INTO public.tenants (id) VALUES ('${TENANT}'), ('${OTHER_TENANT}');
  INSERT INTO public.disciplinary_hearings (id, tenant_id, hearing_date)
    VALUES ('${HEARING}', '${TENANT}', '2026-11-20');
  INSERT INTO public.disciplinary_hearings (id, tenant_id, hearing_date)
    VALUES ('${OTHER_HEARING}', '${OTHER_TENANT}', '2026-11-20');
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
    .filter((f) => f.endsWith('_conduct_hearing_receipts.sql'))
    .sort();
  assert.equal(files.length, 1, 'the conduct hearing receipt migration exists');
  await db.exec(await readFile(join(migrationsDir, files[0]), 'utf8'));
  return db;
}

let intentSeq = 0;
const insertReceipt = (db, overrides = {}) => {
  intentSeq += 1;
  const row = {
    tenant_id: TENANT,
    hearing_id: HEARING,
    intent_id: `d0000000-0000-4000-8000-${String(intentSeq).padStart(12, '0')}`,
    request_digest: DIGEST,
    receipt_kind: 'notice_delivered',
    party_role: null,
    accessible: true,
    delivered_on: '2026-11-12',
    recorded_by: USER,
    ...overrides,
  };
  const cols = Object.keys(row);
  return db.query(
    `INSERT INTO public.conduct_hearing_receipts (${cols.join(', ')})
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

test('FR-006 a notice receipt is recorded against its hearing and tenant', async () => {
  const db = await freshDb();
  await insertReceipt(db);
  const { rows } = await db.query(
    `SELECT receipt_kind, accessible, delivered_on::text AS delivered_on
       FROM public.conduct_hearing_receipts`,
  );
  assert.deepEqual(rows, [
    { receipt_kind: 'notice_delivered', accessible: true, delivered_on: '2026-11-12' },
  ]);
});

test('FR-006 a receipt is append-only: update and delete are refused', async () => {
  const db = await freshDb();
  await insertReceipt(db);
  await rejects(
    db.exec(`UPDATE public.conduct_hearing_receipts SET accessible = false`),
    /append-only/,
  );
  await rejects(
    db.exec(`DELETE FROM public.conduct_hearing_receipts`),
    /append-only/,
  );
});

test('FR-006 one receipt per (tenant, intent): a replayed intent is a unique violation', async () => {
  const db = await freshDb();
  const intent = '60000000-0000-4000-8000-000000000001';
  await insertReceipt(db, { intent_id: intent });
  await rejects(
    insertReceipt(db, { intent_id: intent }),
    /conduct_hearing_receipts_intent_key/,
  );
});

test('FR-006 a receipt may reference only a hearing of its own tenant', async () => {
  const db = await freshDb();
  await rejects(
    insertReceipt(db, { hearing_id: OTHER_HEARING }),
    /conduct_hearing_receipts_hearing_tenant_fk/,
  );
});

test('FR-006 presence and absence receipts must name a party; notices must not', async () => {
  const db = await freshDb();
  await rejects(
    insertReceipt(db, {
      receipt_kind: 'absence_recorded',
      party_role: null,
      accessible: false,
      delivered_on: null,
    }),
    /conduct_hearing_receipts_party_required/,
  );
  await rejects(
    insertReceipt(db, { receipt_kind: 'notice_delivered', party_role: 'learner' }),
    /conduct_hearing_receipts_party_required/,
  );
});

test('FR-006 RLS is enabled and client roles read no receipt rows', async () => {
  const db = await freshDb();
  await insertReceipt(db);
  const rls = await db.query(
    `SELECT relrowsecurity FROM pg_class WHERE relname = 'conduct_hearing_receipts'`,
  );
  assert.equal(rls.rows[0].relrowsecurity, true);
  await db.exec('GRANT SELECT ON public.conduct_hearing_receipts TO anon');
  await db.exec('SET ROLE anon');
  const seen = await db.query(
    `SELECT count(*)::int AS n FROM public.conduct_hearing_receipts`,
  );
  assert.equal(seen.rows[0].n, 0);
});
