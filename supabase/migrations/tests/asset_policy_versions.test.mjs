// Run: node --test supabase/migrations/tests/asset_policy_versions.test.mjs
// Applies the real policy-version migration to in-process Postgres (PGlite) and
// proves the database guarantees behind FR-002 and FR-013 (BP-BLUEPRINT-0750-001,
// BP-BLUEPRINT-0756-001): versions are immutable, windows never overlap, a
// version belongs to its category's tenant, school and class.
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
const SCHOOL = '20000000-0000-4000-8000-000000000001';
const OTHER_SCHOOL = '20000000-0000-4000-8000-000000000002';
const CATEGORY = '30000000-0000-4000-8000-000000000001';
const USER = '40000000-0000-4000-8000-000000000001';

const baseSchema = `
  CREATE ROLE anon;
  CREATE ROLE authenticated;
  CREATE ROLE service_role;
  CREATE TABLE public.tenants (id uuid PRIMARY KEY);
  CREATE TABLE public.organizations (id uuid PRIMARY KEY);
  CREATE TABLE public.asset_categories (
    id uuid PRIMARY KEY,
    tenant_id uuid NOT NULL REFERENCES public.tenants(id),
    organization_id uuid,
    asset_class_code text
  );
  INSERT INTO public.tenants (id) VALUES ('${TENANT}'), ('${OTHER_TENANT}');
  INSERT INTO public.organizations (id) VALUES ('${SCHOOL}'), ('${OTHER_SCHOOL}');
  INSERT INTO public.asset_categories (id, tenant_id, organization_id, asset_class_code)
    VALUES ('${CATEGORY}', '${TENANT}', NULL, 'ORDINARY_FURNITURE');
`;

const openDbs = [];
after(async () => {
  await Promise.all(openDbs.map((db) => db.close()));
});

async function migratedDb() {
  const db = new PGlite();
  openDbs.push(db);
  await db.exec(baseSchema);
  const files = (await readdir(migrationsDir))
    .filter((f) => f.endsWith('_asset_policy_versions.sql'))
    .sort();
  assert.equal(files.length, 1, 'exactly one policy-version migration');
  await db.exec(await readFile(join(migrationsDir, files[0]), 'utf8'));
  return db;
}

let seq = 0;
const uuid = () => `50000000-0000-4000-8000-${String(++seq).padStart(12, '0')}`;

function version(db, o = {}) {
  const v = {
    tenant: TENANT,
    org: SCHOOL,
    category: CATEGORY,
    cls: 'ORDINARY_FURNITURE',
    no: 1,
    from: '2026-01-01',
    to: null,
    ...o,
  };
  return db.query(
    `INSERT INTO public.asset_class_policy_versions
       (tenant_id, organization_id, category_id, class_code, version_no,
        measure_unit, valuation_currency, maintenance_rule, data_class,
        accounting_policy_ref, effective_from, effective_to, intent_id,
        intent_digest, published_by)
     VALUES ($1, $2, $3, $4, $5, 'each', 'ZAR', 'annual', 'business-record',
        'ACC-1', $6, $7, $8, 'd', $9) RETURNING id`,
    [v.tenant, v.org, v.category, v.cls, v.no, v.from, v.to, uuid(), USER],
  );
}

test('FR-002: a published policy version is immutable', async () => {
  const db = await migratedDb();
  const { rows } = await version(db);
  await assert.rejects(
    db.query(`UPDATE public.asset_class_policy_versions SET measure_unit = 'kg' WHERE id = $1`, [rows[0].id]),
    /ASSET\.POLICY\.APPEND_ONLY/,
  );
  await assert.rejects(
    db.query(`DELETE FROM public.asset_class_policy_versions WHERE id = $1`, [rows[0].id]),
    /ASSET\.POLICY\.APPEND_ONLY/,
  );
  await assert.rejects(
    db.query(`TRUNCATE public.asset_class_policy_versions`),
    /ASSET\.POLICY\.APPEND_ONLY/,
  );
});

test('FR-002: windows of one category and school never overlap; adjacent windows are fine', async () => {
  const db = await migratedDb();
  await version(db, { no: 1, from: '2026-01-01', to: '2026-07-01' });
  await assert.rejects(
    version(db, { no: 2, from: '2026-06-30', to: null }),
    /ASSET\.POLICY\.OVERLAP/,
  );
  await version(db, { no: 2, from: '2026-07-01', to: null });
  await assert.rejects(
    version(db, { no: 3, from: '2030-01-01', to: '2031-01-01' }),
    /ASSET\.POLICY\.OVERLAP/,
  );
  await version(db, { org: OTHER_SCHOOL, no: 1, from: '2026-01-01', to: null });
});

test('FR-002: the window must run forwards and the version must match its category tenant and class', async () => {
  const db = await migratedDb();
  await assert.rejects(
    version(db, { from: '2026-07-01', to: '2026-07-01' }),
    /asset_class_policy_versions_window_check/,
  );
  await assert.rejects(
    version(db, { cls: 'MEDICAL' }),
    /ASSET\.POLICY\.CLASS_MISMATCH/,
  );
  await assert.rejects(
    version(db, { tenant: OTHER_TENANT }),
    /ASSET\.POLICY\.SCOPE/,
  );
  await db.query(`UPDATE public.asset_categories SET organization_id = $1 WHERE id = $2`, [OTHER_SCHOOL, CATEGORY]);
  await assert.rejects(version(db), /ASSET\.POLICY\.SCOPE/);
});

test('FR-013: approval declarations are immutable, complete and numbered per class and school', async () => {
  const db = await migratedDb();
  const declare = (o = {}) => {
    const d = { cls: 'MEDICAL', no: 1, actors: ['{admin}'], ...o };
    return db.query(
      `INSERT INTO public.asset_class_approval_declarations
         (tenant_id, organization_id, class_code, version_no, approver_actors,
          statuses, separation_of_duties, offline_semantics, safety_semantics,
          accounting_semantics, recipe_digest, intent_id, intent_digest, declared_by)
       VALUES ($1, $2, $3, $4, $5::text[], '{requested,approved}', true,
          'online only', 'cold chain', 'expense on issue', 'digest', $6, 'd', $7)
       RETURNING id`,
      [TENANT, SCHOOL, d.cls, d.no, d.actors[0], uuid(), USER],
    );
  };
  const { rows } = await declare();
  await assert.rejects(declare(), /asset_class_approval_declarations_version_key/);
  await assert.rejects(declare({ actors: ['{}'], no: 2 }), /asset_class_approval_declarations_complete_check/);
  await assert.rejects(declare({ cls: 'GADGETS', no: 2 }), /asset_class_approval_declarations_class_check/);
  await assert.rejects(
    db.query(`UPDATE public.asset_class_approval_declarations SET separation_of_duties = false WHERE id = $1`, [rows[0].id]),
    /ASSET\.POLICY\.APPEND_ONLY/,
  );
});
