// Run: node --test supabase/migrations/tests/employment_protected_transitions.test.mjs
// Applies the real employment-protected-transitions migration to in-process
// Postgres (PGlite) and proves the database guarantees behind feature-16:
// no seeded policy values (FR-022), append-only policy and transition facts
// (FR-023), one fact per intent (FR-013), two-person death verification (FR-005),
// tenant-bound policy references, and RLS denying client roles.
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
const OTHER_TENANT = '10000000-0000-4000-8000-000000000002';
const ORG = '70000000-0000-4000-8000-000000000001';
const STAFF = '80000000-0000-4000-8000-000000000001';
const ACTOR = '40000000-0000-4000-8000-000000000001';
const VERIFIER = '40000000-0000-4000-8000-000000000002';

const baseSchema = `
  CREATE ROLE anon;
  CREATE ROLE authenticated;
  CREATE ROLE service_role;
  ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO service_role;
  CREATE TABLE public.tenants (id uuid PRIMARY KEY);
  CREATE TABLE public.organizations (
    id uuid PRIMARY KEY, tenant_id uuid NOT NULL REFERENCES public.tenants(id));
  CREATE TABLE public.staff (
    id uuid PRIMARY KEY, tenant_id uuid NOT NULL REFERENCES public.tenants(id));
  INSERT INTO public.tenants (id) VALUES ('${TENANT}'), ('${OTHER_TENANT}');
  INSERT INTO public.organizations (id, tenant_id) VALUES ('${ORG}', '${TENANT}');
  INSERT INTO public.staff (id, tenant_id) VALUES ('${STAFF}', '${TENANT}');
`;

async function migrated() {
  const db = new PGlite();
  openDbs.push(db);
  await db.exec(baseSchema);
  const files = (await readdir(migrationsDir))
    .filter((f) => f.endsWith('_employment_protected_transitions.sql'))
    .sort();
  assert.equal(files.length, 1, 'exactly one employment migration');
  await db.exec(await readFile(join(migrationsDir, files[0]), 'utf8'));
  return db;
}

after(async () => {
  for (const db of openDbs) await db.close();
});

async function policy(db, over = {}) {
  const row = {
    id: '50000000-0000-4000-8000-000000000001',
    tenant_id: TENANT,
    organization_id: ORG,
    jurisdiction: 'KE',
    policy_kind: 'resignation',
    version_no: 1,
    rules: '{"source":"authority"}',
    effective_from: '2026-01-01',
    created_by: ACTOR,
    ...over,
  };
  await db.query(
    `INSERT INTO public.employment_policy_versions
       (id, tenant_id, organization_id, jurisdiction, policy_kind, version_no, rules, effective_from, created_by)
     VALUES ($1,$2,$3,$4,$5,$6,$7::jsonb,$8,$9)`,
    [row.id, row.tenant_id, row.organization_id, row.jurisdiction, row.policy_kind, row.version_no, row.rules, row.effective_from, row.created_by],
  );
  return row.id;
}

async function transition(db, policyId, over = {}) {
  const row = {
    id: '60000000-0000-4000-8000-000000000001',
    tenant_id: TENANT,
    organization_id: ORG,
    staff_id: STAFF,
    transition_type: 'resignation',
    intent_id: '90000000-0000-4000-8000-000000000001',
    effective_date: '2026-12-31',
    policy_version_id: policyId,
    evidence_ref: 'ref-1',
    recorded_by: ACTOR,
    verified_by: null,
    ...over,
  };
  await db.query(
    `INSERT INTO public.employment_transitions
       (id, tenant_id, organization_id, staff_id, transition_type, intent_id, effective_date, policy_version_id, evidence_ref, recorded_by, verified_by)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)`,
    [row.id, row.tenant_id, row.organization_id, row.staff_id, row.transition_type, row.intent_id, row.effective_date, row.policy_version_id, row.evidence_ref, row.recorded_by, row.verified_by],
  );
  return row.id;
}

async function rejects(promise, pattern) {
  await assert.rejects(promise, (error) => {
    assert.match(String(error.message), pattern);
    return true;
  });
}

test('FR-022: the migration seeds no policy values, so every dependent transition has no policy', async () => {
  const db = await migrated();
  const { rows } = await db.query('SELECT count(*)::int AS n FROM public.employment_policy_versions');
  assert.equal(rows[0].n, 0);
});

test('FR-023: policy versions and transition facts are append-only', async () => {
  const db = await migrated();
  const policyId = await policy(db);
  await transition(db, policyId);
  await rejects(
    db.query("UPDATE public.employment_policy_versions SET rules = '{}'::jsonb WHERE id = $1", [policyId]),
    /append-only/,
  );
  await rejects(db.query('DELETE FROM public.employment_policy_versions'), /append-only/);
  await rejects(
    db.query("UPDATE public.employment_transitions SET evidence_ref = 'changed'"),
    /append-only/,
  );
  await rejects(db.query('DELETE FROM public.employment_transitions'), /append-only/);
});

test('FR-013: one fact per tenant intent id; a second insert with the same intent is refused', async () => {
  const db = await migrated();
  const policyId = await policy(db);
  await transition(db, policyId);
  await rejects(
    transition(db, policyId, { id: '60000000-0000-4000-8000-000000000002' }),
    /employment_transitions_intent_key|duplicate key/,
  );
});

test('FR-005: a death closure needs verification by a person other than the recorder', async () => {
  const db = await migrated();
  const policyId = await policy(db, { policy_kind: 'death_closure' });
  await rejects(
    transition(db, policyId, { transition_type: 'death_closure', verified_by: null }),
    /employment_transitions_death_verified/,
  );
  await rejects(
    transition(db, policyId, { transition_type: 'death_closure', verified_by: ACTOR }),
    /employment_transitions_death_verified/,
  );
  await transition(db, policyId, { transition_type: 'death_closure', verified_by: VERIFIER });
});

test('FR-022: a transition cannot reference a policy version of another tenant', async () => {
  const db = await migrated();
  const OTHER_ORG = '70000000-0000-4000-8000-000000000002';
  const OTHER_POLICY = '50000000-0000-4000-8000-000000000009';
  await db.exec(
    `INSERT INTO public.organizations (id, tenant_id) VALUES ('${OTHER_ORG}', '${OTHER_TENANT}');`,
  );
  await db.query(
    `INSERT INTO public.employment_policy_versions
       (id, tenant_id, organization_id, jurisdiction, policy_kind, version_no, rules, effective_from, created_by)
     VALUES ($1,$2,$3,'KE','resignation',1,'{}'::jsonb,'2026-01-01',$4)`,
    [OTHER_POLICY, OTHER_TENANT, OTHER_ORG, ACTOR],
  );
  // TENANT's transition names OTHER_TENANT's policy: the composite FK refuses it.
  await rejects(
    db.query(
      `INSERT INTO public.employment_transitions
         (tenant_id, organization_id, staff_id, transition_type, intent_id, effective_date, policy_version_id, evidence_ref, recorded_by)
       VALUES ($1,$2,$3,'resignation','91000000-0000-4000-8000-000000000001','2026-12-31',$4,'ref',$5)`,
      [TENANT, ORG, STAFF, OTHER_POLICY, ACTOR],
    ),
    /employment_transitions_policy_tenant_fk/,
  );
});


test('FR-022: the policy jurisdiction format is enforced at the database', async () => {
  const db = await migrated();
  await rejects(policy(db, { jurisdiction: 'kenya' }), /employment_policy_versions_jurisdiction_check|check constraint/);
});

test('FR-023: both new tables have RLS enabled and deny anon and authenticated directly', async () => {
  const db = await migrated();
  const { rows } = await db.query(
    `SELECT tablename, rowsecurity FROM pg_tables
      WHERE schemaname = 'public' AND tablename IN ('employment_policy_versions','employment_transitions')
      ORDER BY tablename`,
  );
  assert.deepEqual(rows.map((r) => r.rowsecurity), [true, true]);
  const { rows: policies } = await db.query(
    `SELECT count(*)::int AS n FROM pg_policies
      WHERE schemaname = 'public' AND tablename IN ('employment_policy_versions','employment_transitions')
        AND roles @> ARRAY['anon','authenticated']::name[]`,
  );
  assert.equal(policies[0].n, 2);
});
