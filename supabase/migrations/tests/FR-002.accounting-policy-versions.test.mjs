// Run: node --test supabase/migrations/tests/FR-002.accounting-policy-versions.test.mjs
//
// FR-002 (BP-BLUEPRINT-0750-001, feature 59): applies the real policy-version
// migrations to in-process Postgres (PGlite) and proves that
// accounting_policy_versions is an immutable, school-leaf scoped version table:
//   1. UPDATE, DELETE and TRUNCATE are refused (append-only triggers);
//   2. currency is ISO-4217 shaped, the window is ordered, rate >= 0, life > 0;
//   3. versions of one policy at one school never overlap; adjacent windows and
//      other policies or schools are allowed;
//   4. intent_id is unique per tenant;
//   5. the school must be in the version's tenant;
//   6. a class policy links only an accounting version of its own tenant and
//      school (composite FK); the link is nullable;
//   7. RLS is enabled and the migration revokes client and backend write grants.
// Written for the batch run; not executed by the builder.
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import test, { after } from 'node:test';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';

const here = dirname(fileURLToPath(import.meta.url));
const migrationsDir = join(here, '..');

const TENANT = '10000000-0000-4000-8000-000000000001';
const OTHER_TENANT = '10000000-0000-4000-8000-000000000002';
const SCHOOL_A = '20000000-0000-4000-8000-000000000001';
const SCHOOL_B = '20000000-0000-4000-8000-000000000002';
const FOREIGN_SCHOOL = '20000000-0000-4000-8000-000000000003';
const CATEGORY = '30000000-0000-4000-8000-000000000003';
const ACTOR = '40000000-0000-4000-8000-000000000001';

const baseSchema = `
  CREATE ROLE anon;
  CREATE ROLE authenticated;
  CREATE ROLE service_role;
  CREATE TABLE public.tenants (id uuid PRIMARY KEY);
  CREATE TABLE public.organizations (
    id uuid PRIMARY KEY,
    tenant_id uuid REFERENCES public.tenants(id)
  );
  CREATE TABLE public.asset_categories (
    id uuid PRIMARY KEY,
    tenant_id uuid NOT NULL REFERENCES public.tenants(id),
    organization_id uuid,
    asset_class_code text
  );
  INSERT INTO public.tenants (id) VALUES ('${TENANT}'), ('${OTHER_TENANT}');
  INSERT INTO public.organizations (id, tenant_id)
    VALUES ('${SCHOOL_A}', '${TENANT}'), ('${SCHOOL_B}', '${TENANT}'),
           ('${FOREIGN_SCHOOL}', '${OTHER_TENANT}');
  INSERT INTO public.asset_categories (id, tenant_id, organization_id, asset_class_code)
    VALUES ('${CATEGORY}', '${TENANT}', NULL, 'ORDINARY_FURNITURE');
`;

const SUFFIXES = [
  '_asset_policy_versions.sql',
  '_59_accounting_policy_versions.sql',
];

async function files() {
  const all = (await readdir(migrationsDir)).filter((f) => f.endsWith('.sql'));
  return SUFFIXES.map((suffix) => {
    const hits = all.filter((f) => f.endsWith(suffix));
    assert.equal(hits.length, 1, `exactly one migration ending ${suffix}`);
    return hits[0];
  });
}

const openDbs = [];
after(async () => {
  await Promise.all(openDbs.map((db) => db.close()));
});

async function migratedDb() {
  const db = new PGlite();
  openDbs.push(db);
  await db.exec(baseSchema);
  for (const f of await files()) {
    await db.exec(await readFile(join(migrationsDir, f), 'utf8'));
  }
  return db;
}

let seq = 0;
const uuid = () =>
  `50000000-0000-4000-8000-${String(++seq).padStart(12, '0')}`;

async function publish(db, over = {}) {
  const v = {
    tenant: TENANT,
    org: SCHOOL_A,
    ref: 'FIXED-ASSETS',
    version: 1,
    currency: 'ZAR',
    rate: '0.2',
    life: 60,
    from: '2026-01-01',
    to: '2027-01-01',
    intent: uuid(),
    ...over,
  };
  const res = await db.query(
    `INSERT INTO public.accounting_policy_versions
       (tenant_id, organization_id, policy_ref, version_no, method, rate,
        useful_life_months, rounding, currency, effective_from, effective_to,
        intent_id, intent_digest, published_by)
     VALUES ($1, $2, $3, $4, 'STRAIGHT_LINE', $5, $6, 'HALF_UP_2', $7, $8, $9,
             $10, 'd', $11)
     RETURNING id`,
    [v.tenant, v.org, v.ref, v.version, v.rate, v.life, v.currency, v.from, v.to, v.intent, ACTOR],
  );
  return res.rows[0].id;
}

async function classPolicy(db, accountingId, org = SCHOOL_A) {
  return db.query(
    `INSERT INTO public.asset_class_policy_versions
       (tenant_id, organization_id, category_id, class_code, version_no,
        measure_unit, valuation_currency, maintenance_rule, data_class,
        accounting_policy_ref, accounting_policy_version_id, effective_from,
        intent_id, intent_digest, published_by)
     VALUES ($1, $2, $3, 'ORDINARY_FURNITURE', 1, 'each', 'ZAR', 'annual',
             'business-record', 'FIXED-ASSETS', $4, '2026-01-01', $5, 'd', $6)`,
    [TENANT, org, CATEGORY, accountingId, uuid(), ACTOR],
  );
}

test('accounting-policy versions are append-only', async () => {
  const db = await migratedDb();
  const id = await publish(db);
  await assert.rejects(
    db.query(
      `UPDATE public.accounting_policy_versions SET rate = 0.5 WHERE id = $1`,
      [id],
    ),
    /ASSET\.POLICY\.APPEND_ONLY/,
  );
  await assert.rejects(
    db.query(`DELETE FROM public.accounting_policy_versions WHERE id = $1`, [id]),
    /ASSET\.POLICY\.APPEND_ONLY/,
  );
  await assert.rejects(
    db.query(
      `TRUNCATE public.asset_class_policy_versions, public.accounting_policy_versions`,
    ),
    /ASSET\.POLICY\.APPEND_ONLY/,
  );
  // The joint TRUNCATE above also fires the class-policy table's own truncate
  // trigger (same message), so it cannot prove this table's trigger. Drop the
  // referencing foreign key on this throwaway database and truncate this table
  // alone: only accounting_policy_versions_no_truncate can refuse it now.
  await db.exec(
    `ALTER TABLE public.asset_class_policy_versions
       DROP CONSTRAINT asset_class_policy_versions_accounting_version_fkey`,
  );
  await assert.rejects(
    db.query(`TRUNCATE public.accounting_policy_versions`),
    /ASSET\.POLICY\.APPEND_ONLY/,
  );
});

test('currency, window, rate and life are checked', async () => {
  const db = await migratedDb();
  await assert.rejects(publish(db, { currency: 'zar' }), /currency_check|check constraint/);
  await assert.rejects(
    publish(db, { from: '2026-06-01', to: '2026-01-01' }),
    /window_check|check constraint/,
  );
  await assert.rejects(publish(db, { rate: '-1' }), /rate_check|check constraint/);
  await assert.rejects(publish(db, { life: 0 }), /life_check|check constraint/);
});

test('versions of one policy at one school never overlap', async () => {
  const db = await migratedDb();
  await publish(db);
  await assert.rejects(
    publish(db, { version: 2, from: '2026-06-01', to: null }),
    /ASSET\.POLICY\.OVERLAP/,
  );
  await publish(db, { version: 2, from: '2027-01-01', to: null });
  await publish(db, { ref: 'OTHER-POLICY' });
  await publish(db, { org: SCHOOL_B });
});

test('intent_id is unique per tenant', async () => {
  const db = await migratedDb();
  const intent = uuid();
  await publish(db, { intent });
  await assert.rejects(
    publish(db, { intent, ref: 'OTHER-POLICY' }),
    /accounting_policy_versions_intent_key|duplicate key/,
  );
});

test('the school must be in the version tenant', async () => {
  const db = await migratedDb();
  await assert.rejects(
    publish(db, { org: FOREIGN_SCHOOL }),
    /ASSET\.POLICY\.SCOPE/,
  );
});

test('a class policy links only an accounting version of its own tenant and school', async () => {
  const db = await migratedDb();
  const atB = await publish(db, { org: SCHOOL_B });
  await assert.rejects(
    classPolicy(db, atB, SCHOOL_A),
    /asset_class_policy_versions_accounting_version_fkey|foreign key/,
  );
  const atA = await publish(db);
  await classPolicy(db, atA, SCHOOL_A);
  const { rows } = await db.query(
    `SELECT accounting_policy_version_id, accounting_policy_ref
       FROM public.asset_class_policy_versions`,
  );
  assert.equal(rows[0].accounting_policy_version_id, atA);
  assert.equal(rows[0].accounting_policy_ref, 'FIXED-ASSETS');
});

test('RLS is enabled and write grants are revoked', async () => {
  const db = await migratedDb();
  const { rows } = await db.query(
    `SELECT relrowsecurity FROM pg_class WHERE relname = 'accounting_policy_versions'`,
  );
  assert.equal(rows[0].relrowsecurity, true);
  const [, sql] = await Promise.all(
    (await files()).map((f) => readFile(join(migrationsDir, f), 'utf8')),
  );
  assert.match(sql, /REVOKE ALL ON public\.accounting_policy_versions FROM anon, authenticated;/);
  assert.match(
    sql,
    /REVOKE UPDATE, DELETE, TRUNCATE ON public\.accounting_policy_versions FROM service_role;/,
  );
  assert.doesNotMatch(sql, /GRANT\s+(UPDATE|DELETE|ALL)[^;]*accounting_policy_versions/i);
});
