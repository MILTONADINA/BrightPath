// Host-only PostgreSQL-engine proof; no network, provider or shared stack.
import assert from 'node:assert/strict';
import { PGlite } from '@electric-sql/pglite';

let input = '';
for await (const chunk of process.stdin) input += chunk;
const { ddl, migration, mode } = JSON.parse(input);
const db = new PGlite();
const id = (n) => `11111111-1111-4111-8111-${String(n).padStart(12, '0')}`;
let sequence = 100;

async function insert(reference, tenant = 1, school = 3, kind = 'cash') {
  const rowId = id(sequence++);
  await db.query(
    `INSERT INTO public.ledger_settlements
      (id, tenant_id, organization_id, kind, reference_namespace, reference,
       student_id, payer_ref, captured_on, amount_minor, currency,
       custody_evidence_ref, custody_holder_id, recorded_by, intent_id, request_digest)
     VALUES ($1::uuid, $2::uuid, $3::uuid, $4, $5, $6,
       $7::uuid, $8::uuid, '2026-11-10', 150000, 'KES',
       'test-evidence', $9::uuid, $9::uuid, $1::uuid, 'test-digest')`,
    [
      rowId,
      id(tenant),
      id(school),
      kind,
      kind === 'cash' ? 'cash_receipt' : 'bank_reference',
      reference,
      id(6),
      id(7),
      id(8),
    ],
  );
}

try {
  await db.exec(`
    CREATE TABLE public.tenants (id uuid PRIMARY KEY);
    CREATE TABLE public.organizations (id uuid PRIMARY KEY);
    INSERT INTO public.tenants VALUES ('${id(1)}'), ('${id(2)}');
    INSERT INTO public.organizations VALUES ('${id(3)}'), ('${id(4)}'), ('${id(5)}');
    ${ddl}
  `);
  await insert('Rcp-Case-1');
  if (mode === 'existing-duplicates') {
    await insert('rcp-case-1');
    await assert.rejects(() => db.exec(migration), { code: '23505' });
    await db.exec('ROLLBACK');
    const { rows } = await db.query(
      'SELECT reference, amount_minor::text FROM public.ledger_settlements ORDER BY reference COLLATE "C"',
    );
    assert.deepEqual(rows, [
      { reference: 'Rcp-Case-1', amount_minor: '150000' },
      { reference: 'rcp-case-1', amount_minor: '150000' },
    ]);
    process.stdout.write(
      JSON.stringify({ refused: true, preserved_rows: rows.length }),
    );
  } else {
    assert.equal(mode, 'dedup');
    await db.exec(migration);
    await assert.rejects(() => insert('rcp-case-1'), { code: '23505' });
    await assert.rejects(() => insert('RCP-CASE-1', 1, 4), { code: '23505' });
    await insert('rcp-case-1', 2, 5);
    await insert('rcp-case-1', 1, 3, 'bank');
    await insert('RCP-DIFFERENT');
    const { rows } = await db.query(
      'SELECT reference, amount_minor::text FROM public.ledger_settlements WHERE tenant_id = $1::uuid AND organization_id = $2::uuid AND kind = $3 ORDER BY reference COLLATE "C"',
      [id(1), id(3), 'cash'],
    );
    assert.deepEqual(rows, [
      { reference: 'RCP-DIFFERENT', amount_minor: '150000' },
      { reference: 'Rcp-Case-1', amount_minor: '150000' },
    ]);
    const queued = await Promise.allSettled([
      insert('RACE-1'),
      insert('race-1'),
    ]);
    assert.equal(queued.filter((r) => r.status === 'fulfilled').length, 1);
    assert.equal(queued.filter((r) => r.status === 'rejected').length, 1);
    process.stdout.write(
      JSON.stringify({
        duplicate_refused: true,
        sibling_duplicate_refused: true,
        other_tenant_and_kind_preserved: true,
        queued_winners: 1,
        historical_spelling: rows[1].reference,
        amount_minor: rows[1].amount_minor,
      }),
    );
  }
} finally {
  await db.close();
}
