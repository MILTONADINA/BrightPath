// Local-only acceptance probe: the complete migration chain in one PGlite.
// This never connects to a provider, applies migrations to a server, or starts Docker.
import assert from 'node:assert/strict';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { replayChain } from '../../scripts/lib/pglite-whole-chain-replay.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const { db, files, failures } = await replayChain(join(root, 'supabase/migrations'));
const id = (n) => `22222222-2222-4222-8222-${String(n).padStart(12, '0')}`;
try {
  assert.deepEqual(failures, []);
  console.log(`PASS whole-chain PGlite replay: ${files.length} migrations, zero failures`);
  await db.query(
    `INSERT INTO public.tenants (id, name, type, slug, country_code, timezone, currency)
     VALUES ($1::uuid, 'Receipt proof', 'school', 'receipt-proof', 'KE', 'Africa/Nairobi', 'KES')`,
    [id(1)],
  );
  await db.query(
    `WITH org AS (
       INSERT INTO public.organizations (id, tenant_id, name, type)
       VALUES ($1::uuid, $2::uuid, 'Receipt proof school', 'school') RETURNING id)
     INSERT INTO public.schools (tenant_id, organization_id, name)
     SELECT $2::uuid, id, 'Receipt proof school' FROM org`,
    [id(2), id(1)],
  );
  const insert = (reference, intent) => db.query(
    `INSERT INTO public.ledger_settlements
      (tenant_id, organization_id, kind, reference_namespace, reference,
       student_id, payer_ref, captured_on, amount_minor, currency,
       custody_evidence_ref, custody_holder_id, recorded_by, intent_id, request_digest)
     VALUES ($1::uuid, $2::uuid, 'cash', 'cash_receipt', $3,
       $4::uuid, $5::uuid, '2026-11-10', 150000, 'KES',
       'test-evidence', $6::uuid, $6::uuid, $7::uuid, 'test-digest')`,
    [id(1), id(2), reference, id(3), id(4), id(5), id(intent)],
  );
  await insert('Rcp-Whole-1', 6);
  await assert.rejects(() => insert('RCP-WHOLE-1', 7), { code: '23505' });
  const { rows } = await db.query(
    `SELECT reference, amount_minor::text, currency FROM public.ledger_settlements
     WHERE tenant_id = $1::uuid AND organization_id = $2::uuid`,
    [id(1), id(2)],
  );
  assert.deepEqual(rows, [{ reference: 'Rcp-Whole-1', amount_minor: '150000', currency: 'KES' }]);
  console.log('PASS whole-chain ledger write: original receipt retained, case-equivalent duplicate refused, 150000 KES minor units unchanged');
  const { rows: security } = await db.query(
    `SELECT relrowsecurity FROM pg_class WHERE oid = 'public.ledger_settlements'::regclass`,
  );
  assert.deepEqual(security, [{ relrowsecurity: true }]);
  console.log('PASS whole-chain ledger RLS remains enabled');
} catch (error) {
  console.error(`FAIL receipt persistence: ${error.message}`);
  process.exitCode = 1;
} finally {
  await db.close();
}
