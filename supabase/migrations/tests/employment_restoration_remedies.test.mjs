// Run: node --test supabase/migrations/tests/employment_restoration_remedies.test.mjs
// Applies the real employment migrations to in-process Postgres (PGlite) and proves the
// FR-014 database guarantees for restoration remedies: one row per remedy kind per
// restoration, same tenant AND school as the restoration, each remedy reconciles once
// and separately with complete reconciliation facts, nothing is deleted, no user_roles
// grant is touched, and RLS is on.
import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import test, { after } from 'node:test';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';

const here = dirname(fileURLToPath(import.meta.url));
const migrationsDir = join(here, '..');
const openDbs = [];

const TENANT = '10000000-0000-4000-8000-000000000001';
const ORG = '70000000-0000-4000-8000-000000000001';
const OTHER_ORG = '70000000-0000-4000-8000-000000000002';
const STAFF = '80000000-0000-4000-8000-000000000001';
const DECIDER = '40000000-0000-4000-8000-000000000001';
const OPENER = '40000000-0000-4000-8000-000000000002';
const REVIEWER = '40000000-0000-4000-8000-000000000003';
const TRANSITION = '90000000-0000-4000-8000-000000000001';
const POLICY = '91000000-0000-4000-8000-000000000001';
const APPEAL = 'a0000000-0000-4000-8000-000000000001';
const RESTORATION = 'a1000000-0000-4000-8000-000000000001';

const baseSchema = `
  CREATE ROLE anon;
  CREATE ROLE authenticated;
  CREATE ROLE service_role;
  CREATE TABLE public.tenants (id uuid PRIMARY KEY);
  CREATE TABLE public.organizations (
    id uuid PRIMARY KEY, tenant_id uuid NOT NULL REFERENCES public.tenants(id));
  CREATE TABLE public.staff (
    id uuid PRIMARY KEY, tenant_id uuid NOT NULL REFERENCES public.tenants(id));
  CREATE TABLE public.user_roles (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(), tenant_id uuid NOT NULL,
    user_id uuid NOT NULL, role text NOT NULL, organization_id uuid NULL);
  INSERT INTO public.tenants (id) VALUES ('${TENANT}');
  INSERT INTO public.organizations (id, tenant_id)
    VALUES ('${ORG}', '${TENANT}'), ('${OTHER_ORG}', '${TENANT}');
  INSERT INTO public.staff (id, tenant_id) VALUES ('${STAFF}', '${TENANT}');
`;

async function migrated() {
  const db = new PGlite();
  openDbs.push(db);
  await db.exec(baseSchema);
  const files = (await readdir(migrationsDir)).filter((f) => f.endsWith('.sql')).sort();
  assert.ok(files.includes('20261110124550_16_employment_case_roles_completion_remedies.sql'), 'the round migration must exist');
  for (const file of [
    '20261110124003_employment_protected_transitions.sql',
    '20261110124012_employment_appeals_restorations.sql',
    '20261110124030_employment_complaint_intake.sql',
    '20261110124033_employment_findings.sql',
    '20261110124047_employment_complaint_case_states.sql',
    '20261110124050_employment_investigations.sql',
    '20261110124054_employment_redundancy_proposals.sql',
    '20261110124500_16_employment_decisions.sql',
    '20261110124550_16_employment_case_roles_completion_remedies.sql',
  ]) {
    await db.exec(await readFile(join(migrationsDir, file), 'utf8'));
  }
  await db.exec(`
    INSERT INTO public.employment_policy_versions
      (id, tenant_id, organization_id, jurisdiction, policy_kind, version_no, rules, effective_from, created_by)
    VALUES ('${POLICY}', '${TENANT}', '${ORG}', 'KE', 'resignation', 1, '{}', '2026-01-01', '${DECIDER}');
    INSERT INTO public.employment_transitions
      (id, tenant_id, organization_id, staff_id, transition_type, intent_id, effective_date,
       policy_version_id, evidence_ref, recorded_by)
    VALUES ('${TRANSITION}', '${TENANT}', '${ORG}', '${STAFF}', 'resignation',
       'b0000000-0000-4000-8000-000000000001', '2026-12-31', '${POLICY}', 'ref-1', '${DECIDER}');
    INSERT INTO public.employment_appeals
      (id, tenant_id, organization_id, staff_id, appealed_transition_id, intent_id,
       decided_by, opened_by, reviewer_user_id, outcome, resolved_at)
    VALUES ('${APPEAL}', '${TENANT}', '${ORG}', '${STAFF}', '${TRANSITION}',
       'c0000000-0000-4000-8000-000000000001', '${DECIDER}', '${OPENER}', '${REVIEWER}', 'upheld', now());
    INSERT INTO public.employment_restorations
      (id, tenant_id, organization_id, staff_id, appeal_id, intent_id, restored_by)
    VALUES ('${RESTORATION}', '${TENANT}', '${ORG}', '${STAFF}', '${APPEAL}',
       'd0000000-0000-4000-8000-000000000001', '${OPENER}');
  `);
  return db;
}

function insertRemedy(db, kind, org = ORG) {
  return db.query(
    `INSERT INTO public.employment_restoration_remedies
       (tenant_id, organization_id, restoration_id, kind)
     VALUES ($1, $2, $3, $4) RETURNING id, status`,
    [TENANT, org, RESTORATION, kind],
  );
}

function reconcile(db, id, intent, reason = 'separate grant issued under ticket ref-7') {
  return db.query(
    `UPDATE public.employment_restoration_remedies
       SET status = 'reconciled', reason = $2, reconcile_intent_id = $3,
           reconciled_by = $4, reconciled_at = now()
     WHERE id = $1`,
    [id, reason, intent, OPENER],
  );
}

async function rejects(promise, pattern) {
  await assert.rejects(promise, (error) => {
    assert.match(String(error.message), pattern);
    return true;
  });
}

after(async () => {
  for (const db of openDbs) await db.close();
});

test('FR-014 one pending remedy per kind, linked to the restoration in the same school', async () => {
  const db = await migrated();
  // The cross-school refusal is checked before a same-kind row exists: otherwise
  // the (tenant, restoration_id, kind) natural key fires first and the fixture
  // never reaches the composite same-scope foreign key it means to prove.
  await rejects(insertRemedy(db, 'employment', OTHER_ORG), /employment_restoration_remedies_restoration_fk/);
  for (const kind of ['employment', 'access', 'custody', 'payroll']) {
    const row = await insertRemedy(db, kind);
    assert.equal(row.rows[0].status, 'pending');
  }
  await rejects(insertRemedy(db, 'access'), /employment_restoration_remedies_kind_key/);
  await rejects(insertRemedy(db, 'pension'), /kind_check/);
});

test('FR-014 each remedy reconciles separately, once, with complete facts', async () => {
  const db = await migrated();
  const access = (await insertRemedy(db, 'access')).rows[0].id;
  const payroll = (await insertRemedy(db, 'payroll')).rows[0].id;
  await rejects(
    db.query(`UPDATE public.employment_restoration_remedies SET status = 'reconciled' WHERE id = $1`, [access]),
    /reconciliation_complete/,
  );
  await reconcile(db, access, 'e0000000-0000-4000-8000-000000000001');
  const states = await db.query(
    `SELECT kind, status FROM public.employment_restoration_remedies ORDER BY kind`,
  );
  assert.deepEqual(
    states.rows.map((r) => [r.kind, r.status]),
    [
      ['access', 'reconciled'],
      ['payroll', 'pending'],
    ],
  );
  await rejects(reconcile(db, access, 'e0000000-0000-4000-8000-000000000002'), /reconciles once/);
  await rejects(
    reconcile(db, payroll, 'e0000000-0000-4000-8000-000000000001'),
    /employment_restoration_remedies_intent_key/,
  );
  await rejects(
    db.query(`UPDATE public.employment_restoration_remedies SET kind = 'employment' WHERE id = $1`, [payroll]),
    /reconciles once/,
  );
});

test('FR-014 remedies are never deleted and the prior restoration trail stays intact', async () => {
  const db = await migrated();
  const id = (await insertRemedy(db, 'employment')).rows[0].id;
  await rejects(db.query(`DELETE FROM public.employment_restoration_remedies WHERE id = $1`, [id]), /append-only/);
  await rejects(db.query(`DELETE FROM public.employment_restorations`), /append-only/);
  const transitions = await db.query(`SELECT id FROM public.employment_transitions`);
  assert.equal(transitions.rows.length, 1, 'the original transition is untouched');
});

test('FR-014 reconciling an access remedy recreates no user_roles grant, and RLS is on', async () => {
  const db = await migrated();
  const access = (await insertRemedy(db, 'access')).rows[0].id;
  await reconcile(db, access, 'e0000000-0000-4000-8000-000000000003');
  const grants = await db.query(`SELECT count(*)::int AS n FROM public.user_roles`);
  assert.equal(grants.rows[0].n, 0);
  const rls = await db.query(
    `SELECT relrowsecurity FROM pg_class WHERE relname = 'employment_restoration_remedies'`,
  );
  assert.equal(rls.rows[0].relrowsecurity, true);
});
