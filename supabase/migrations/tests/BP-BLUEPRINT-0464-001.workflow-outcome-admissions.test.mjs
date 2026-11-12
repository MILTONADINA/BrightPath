// Run: node --test supabase/migrations/tests/BP-BLUEPRINT-0464-001.workflow-outcome-admissions.test.mjs
// Row BP-BLUEPRINT-0464-001 (feature 94, FR-002/FR-003, US-94.1). The database keeps an
// admission evaluation append-only, scoped to one tenant and school, idempotent by
// intent, and never reachable: a refusal must name its gap and nothing is enabled.
import assert from 'node:assert/strict';
import test, { after } from 'node:test';
import { IDS, closeAllDbs, migrationFile, openDb, rejectionOf } from './fixtures/record-boundaries.mjs';

after(closeAllDbs);

const MIGRATION = () => migrationFile(/^\d{14}_workflow_outcome_admissions\.sql$/);
const DIGEST = `sha256:${'a'.repeat(64)}`;
const INTENT_A = '2b6f0cc9-8a3e-4d37-9a0d-3d8b1d1f6c11';
const INTENT_B = '2b6f0cc9-8a3e-4d37-9a0d-3d8b1d1f6c12';

const COLUMNS = `tenant_id, organization_id, intent_id, request_digest, subject_kind, declaration_id,
  owning_requirement_id, verdict, missing_owning_row, unapproved_elements, reachable, reachability_reason,
  contract_version, contract_digest, evaluated_by`;

function insert(db, over = {}) {
  const row = {
    tenant: IDS.TENANT,
    school: IDS.SCHOOL,
    intent: INTENT_A,
    verdict: 'refused',
    missing: true,
    elements: JSON.stringify([{ kind: 'actor', name: 'registrar' }]),
    owning: null,
    reachable: false,
    ...over,
  };
  return db.query(
    `INSERT INTO public.workflow_outcome_admissions (${COLUMNS})
     VALUES ($1, $2, $3, $4, 'declaration', 'happy-path', $5, $6, $7, $8::jsonb, $9, 'declaration_refused', '1', $4, $10)
     RETURNING id`,
    [row.tenant, row.school, row.intent, DIGEST, row.owning, row.verdict, row.missing, row.elements, row.reachable, IDS.ACTOR],
  );
}

test('BP-BLUEPRINT-0464-001 keeps RLS on with a deny-direct policy and no client grant path', async () => {
  const db = await openDb([await MIGRATION()]);
  const { rows } = await db.query(
    `SELECT c.relrowsecurity, (SELECT count(*) FROM pg_policies p
       WHERE p.tablename = 'workflow_outcome_admissions' AND p.policyname = 'workflow_outcome_admissions_deny_direct') AS policies
       FROM pg_class c WHERE c.relname = 'workflow_outcome_admissions'`,
  );
  assert.equal(rows[0].relrowsecurity, true);
  assert.equal(Number(rows[0].policies), 1);
});

test('BP-BLUEPRINT-0464-001 refuses a verdict that names no gap and an admission with an unapproved element', async () => {
  const db = await openDb([await MIGRATION()]);
  await insert(db);
  const silent = await rejectionOf(insert(db, { intent: INTENT_B, missing: false, elements: '[]' }));
  assert.match(silent ?? '', /refusal_named/);
  const partial = await rejectionOf(
    insert(db, { intent: INTENT_B, verdict: 'admitted_spec_only', missing: false, owning: 'BP-ATTENDANCE-POLICY-001' }),
  );
  assert.match(partial ?? '', /admitted_complete/);
  const admitted = await insert(db, {
    intent: INTENT_B,
    verdict: 'admitted_spec_only',
    missing: false,
    owning: 'BP-ATTENDANCE-POLICY-001',
    elements: '[]',
  });
  assert.equal(admitted.rows.length, 1);
});

test('BP-BLUEPRINT-0464-001 never stores a reachable outcome', async () => {
  const db = await openDb([await MIGRATION()]);
  const message = await rejectionOf(insert(db, { reachable: true }));
  assert.match(message ?? '', /reachable/);
});

test('BP-BLUEPRINT-0464-001 binds one evaluation to one intent per school and one school to its own tenant', async () => {
  const db = await openDb([await MIGRATION()]);
  await insert(db);
  const replay = await rejectionOf(insert(db));
  assert.match(replay ?? '', /workflow_outcome_admissions_intent_key/);
  // The same intent under a sibling school is a different scope, not a replay.
  const sibling = await insert(db, { school: IDS.SIBLING });
  assert.equal(sibling.rows.length, 1);
  // A school of another tenant cannot be filed under this tenant.
  const crossTenant = await rejectionOf(insert(db, { intent: INTENT_B, school: IDS.OTHER_SCHOOL }));
  assert.match(crossTenant ?? '', /workflow_outcome_admissions_org_fk/);
});

test('BP-BLUEPRINT-0464-001 is append-only: update, delete and truncate are refused', async () => {
  const db = await openDb([await MIGRATION()]);
  await insert(db);
  for (const sql of [
    `UPDATE public.workflow_outcome_admissions SET verdict = 'refused'`,
    'DELETE FROM public.workflow_outcome_admissions',
    'TRUNCATE public.workflow_outcome_admissions',
  ]) {
    assert.match((await rejectionOf(db.query(sql))) ?? '', /workflow\.outcome_admission_append_only/);
  }
});
