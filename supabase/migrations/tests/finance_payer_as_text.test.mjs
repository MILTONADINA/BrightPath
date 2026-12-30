// Run: node --test supabase/migrations/tests/finance_payer_as_text.test.mjs
// PAYER-TEXT-1 (feature 19, BM-084): applies the real additive payer-text
// migration to in-process Postgres (PGlite, no shared stack) over the three
// feature-18 tables as their own migration creates them, and proves the
// database side: stored rows are unchanged, a payer is exactly one of the text
// or the legacy reference, and the text is trimmed and bounded.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';

const here = dirname(fileURLToPath(import.meta.url));
const LEDGER = '20261110124439_18_finance_adjustments_ledger.sql';
const MIGRATION = '20261229204305_finance_payer_as_text.sql';
const TABLES = ['ledger_settlements', 'ledger_corrections', 'finance_plan_agreements'];

const uuid = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const TENANT = uuid(1);
const SCHOOL = uuid(2);
const DIGEST = 'a'.repeat(64);

let next = 100;
/** One INSERT per table with the given payer columns. */
function insert(table, payer, sourceId) {
  next += 1;
  const scope = { id: uuid(next), tenant_id: TENANT, organization_id: SCHOOL };
  const row = {
    ledger_settlements: {
      kind: 'cash',
      reference_namespace: 'cash_receipt',
      reference: `R-${next}`,
      student_id: uuid(3),
      captured_on: '2026-03-03',
      amount_minor: 100,
      currency: 'KES',
      custody_evidence_ref: 'book-1',
      custody_holder_id: uuid(4),
      recorded_by: uuid(5),
      intent_id: uuid(next + 1000),
      request_digest: DIGEST,
    },
    ledger_corrections: {
      source_kind: 'settlement',
      source_id: sourceId,
      kind: 'reversal',
      amount_minor: 10,
      currency: 'KES',
      base_version: 0,
      reason: 'entered twice',
      evidence_ref: 'note-1',
      student_id: uuid(3),
      prepared_by: uuid(5),
      intent_id: uuid(next + 1000),
      request_digest: DIGEST,
    },
    finance_plan_agreements: {
      student_id: uuid(3),
      currency: 'KES',
      total_minor: 100,
      installments: '[]',
      proposed_by: uuid(5),
    },
  }[table];
  const values = { ...scope, ...row, ...payer };
  const columns = Object.keys(values);
  return {
    id: scope.id,
    sql: `INSERT INTO public.${table} (${columns.join(', ')})
      VALUES (${columns.map((_, i) => `$${i + 1}`).join(', ')})`,
    params: Object.values(values),
  };
}

const run = (db, statement) => db.query(statement.sql, statement.params);

async function fixture() {
  const db = new PGlite();
  await db.exec(`
    CREATE TABLE public.tenants (id uuid PRIMARY KEY);
    CREATE TABLE public.organizations (id uuid PRIMARY KEY, tenant_id uuid NOT NULL);
    INSERT INTO public.tenants VALUES ('${TENANT}');
    INSERT INTO public.organizations VALUES ('${SCHOOL}', '${TENANT}');
  `);
  const ledger = await readFile(join(here, '..', LEDGER), 'utf8');
  for (const table of TABLES) {
    const create = ledger.match(
      new RegExp(`CREATE TABLE public\\.${table} \\([\\s\\S]*?\\n\\);`),
    );
    assert.ok(create, `${table} is created by ${LEDGER}`);
    await db.exec(create[0]);
  }
  const settlement = insert('ledger_settlements', { payer_ref: uuid(6) });
  await run(db, settlement);
  await run(db, insert('ledger_corrections', { payer_ref: uuid(6) }, settlement.id));
  await run(db, insert('finance_plan_agreements', { payer_ref: uuid(6) }));
  return { db, sourceId: settlement.id };
}

const snapshot = async (db) =>
  Object.fromEntries(
    await Promise.all(
      TABLES.map(async (table) => [
        table,
        (await db.query(`SELECT * FROM public.${table} ORDER BY id`)).rows,
      ]),
    ),
  );

test('adds payer text without changing a stored row', async () => {
  const { db, sourceId } = await fixture();
  const before = await snapshot(db);

  await db.exec(await readFile(join(here, '..', MIGRATION), 'utf8'));

  const after = await snapshot(db);
  for (const table of TABLES) {
    assert.deepEqual(
      after[table].map(({ payer_text, ...row }) => row),
      before[table],
    );
    assert.deepEqual(after[table].map((row) => row.payer_text), [null]);
  }

  const refused = (statement) =>
    assert.rejects(run(db, statement), (error) => {
      assert.equal(error.code, '23514', error.message);
      return true;
    });
  for (const table of TABLES) {
    await run(db, insert(table, { payer_text: 'Amina Otieno' }, sourceId));
    await run(db, insert(table, { payer_text: 'é'.repeat(120) }, sourceId));
    await refused(insert(table, {}, sourceId));
    await refused(insert(table, { payer_ref: uuid(6), payer_text: 'Amina' }, sourceId));
    await refused(insert(table, { payer_text: '' }, sourceId));
    await refused(insert(table, { payer_text: '  padded ' }, sourceId));
    await assert.rejects(
      run(db, insert(table, { payer_text: 'a'.repeat(121) }, sourceId)),
    );
  }
  await db.close();
});
