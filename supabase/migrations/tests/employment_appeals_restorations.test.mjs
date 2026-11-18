// Run: node --test supabase/migrations/tests/employment_appeals_restorations.test.mjs
// Applies the real employment migrations to in-process Postgres (PGlite) and proves
// the US-16.4 database guarantees: the independent-reviewer CHECK, one resolution per
// appeal, immutable appeal identity, and append-only restorations linked to one appeal.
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
const STAFF = '80000000-0000-4000-8000-000000000001';
const DECIDER = '40000000-0000-4000-8000-000000000001';
const OPENER = '40000000-0000-4000-8000-000000000002';
const REVIEWER = '40000000-0000-4000-8000-000000000003';
const TRANSITION = '90000000-0000-4000-8000-000000000001';
const POLICY = '91000000-0000-4000-8000-000000000001';
const APPEAL = 'a0000000-0000-4000-8000-000000000001';

const baseSchema = `
  CREATE ROLE anon;
  CREATE ROLE authenticated;
  CREATE ROLE service_role;
  CREATE TABLE public.tenants (id uuid PRIMARY KEY);
  CREATE TABLE public.organizations (
    id uuid PRIMARY KEY, tenant_id uuid NOT NULL REFERENCES public.tenants(id));
  CREATE TABLE public.staff (
    id uuid PRIMARY KEY, tenant_id uuid NOT NULL REFERENCES public.tenants(id));
  INSERT INTO public.tenants (id) VALUES ('${TENANT}');
  INSERT INTO public.organizations (id, tenant_id) VALUES ('${ORG}', '${TENANT}');
  INSERT INTO public.staff (id, tenant_id) VALUES ('${STAFF}', '${TENANT}');
`;

async function migrated() {
  const db = new PGlite();
  openDbs.push(db);
  await db.exec(baseSchema);
  const files = (await readdir(migrationsDir))
    .filter((f) => f.endsWith('.sql'))
    .sort();
  const needed = files.filter((f) => /employment_(protected_transitions|appeals_restorations)\.sql$/.test(f));
  assert.equal(needed.length, 2, 'both employment migrations must exist');
  for (const file of needed) {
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
  `);
  return db;
}

async function insertAppeal(db, id, opener, reviewer, intent) {
  await db.query(
    `INSERT INTO public.employment_appeals
       (id, tenant_id, organization_id, staff_id, appealed_transition_id, intent_id,
        decided_by, opened_by, reviewer_user_id, outcome, resolved_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
    [
      id,
      TENANT,
      ORG,
      STAFF,
      TRANSITION,
      intent,
      DECIDER,
      opener,
      reviewer,
      reviewer ? 'upheld' : null,
      reviewer ? new Date().toISOString() : null,
    ],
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

test('US-16.4 the database refuses a reviewer who is the deciding actor', async () => {
  const db = await migrated();
  // Legal row shape before review: the service refuses the decider at effect time.
  await insertAppeal(db, APPEAL, OPENER, null, 'c0000000-0000-4000-8000-000000000001');
  // The DB guarantee: the reviewer can never be the deciding actor.
  await rejects(
    db.query(
      `UPDATE public.employment_appeals SET reviewer_user_id = $1, outcome = 'upheld', resolved_at = now()
         WHERE id = $2`,
      [DECIDER, APPEAL],
    ),
    /employment_appeals_independent_reviewer/,
  );
});

test('US-16.4 the reviewer may not be the opener, and resolution happens exactly once', async () => {
  const db = await migrated();
  await insertAppeal(db, APPEAL, OPENER, null, 'c0000000-0000-4000-8000-000000000002');
  await rejects(
    db.query(
      `UPDATE public.employment_appeals SET reviewer_user_id = $1, outcome = 'dismissed', resolved_at = now()
         WHERE id = $2`,
      [OPENER, APPEAL],
    ),
    /employment_appeals_independent_reviewer/,
  );
  await db.query(
    `UPDATE public.employment_appeals SET reviewer_user_id = $1, outcome = 'upheld', resolved_at = now()
       WHERE id = $2`,
    [REVIEWER, APPEAL],
  );
  await rejects(
    db.query(`UPDATE public.employment_appeals SET outcome = 'dismissed' WHERE id = $1`, [APPEAL]),
    /resolves once/,
  );
  await rejects(db.query(`DELETE FROM public.employment_appeals WHERE id = $1`, [APPEAL]), /append-only/);
});

test('US-16.4 a restoration is one append-only row per upheld appeal', async () => {
  const db = await migrated();
  await insertAppeal(db, APPEAL, OPENER, REVIEWER, 'c0000000-0000-4000-8000-000000000003');
  await db.query(
    `INSERT INTO public.employment_restorations
       (tenant_id, organization_id, staff_id, appeal_id, intent_id, restored_by)
     VALUES ($1, $2, $3, $4, 'd0000000-0000-4000-8000-000000000001', $5)`,
    [TENANT, ORG, STAFF, APPEAL, OPENER],
  );
  await rejects(
    db.query(
      `INSERT INTO public.employment_restorations
         (tenant_id, organization_id, staff_id, appeal_id, intent_id, restored_by)
       VALUES ($1, $2, $3, $4, 'd0000000-0000-4000-8000-000000000002', $5)`,
      [TENANT, ORG, STAFF, APPEAL, OPENER],
    ),
    /employment_restorations_appeal_key/,
  );
  await rejects(
    db.query(`UPDATE public.employment_restorations SET restored_by = $1`, [REVIEWER]),
    /append-only/,
  );
});

test('US-16.4 appeal and restoration tables enable RLS', async () => {
  const db = await migrated();
  const rows = await db.query(
    `SELECT relname, relrowsecurity FROM pg_class
       WHERE relname IN ('employment_appeals', 'employment_restorations')
       ORDER BY relname`,
  );
  assert.deepEqual(
    rows.rows.map((r) => [r.relname, r.relrowsecurity]),
    [
      ['employment_appeals', true],
      ['employment_restorations', true],
    ],
  );
});
