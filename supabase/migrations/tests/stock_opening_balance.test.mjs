// Run: node --test supabase/migrations/tests/stock_opening_balance.test.mjs
// Applies the real stock-ledger migration and the opening-balance backfill to
// in-process Postgres (PGlite) and proves FR-009 (BP-BLUEPRINT-0754-001) and
// the Data Model "Existing tables" backfill rule: one OPENING_BALANCE movement
// per representable store item, equal to current_quantity, with a
// deterministic intent so a replay adds nothing; the projection itself is not
// written; unrepresentable items are left for the reconciliation job.
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import test, { after } from 'node:test';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';

const here = dirname(fileURLToPath(import.meta.url));
const migrationsDir = join(here, '..');

const TENANT = '10000000-0000-4000-8000-000000000001';
const SCHOOL = '70000000-0000-4000-8000-000000000001';
const ITEM_POSITIVE = '80000000-0000-4000-8000-000000000001';
const ITEM_ZERO = '80000000-0000-4000-8000-000000000002';
const ITEM_NEGATIVE = '80000000-0000-4000-8000-000000000003';
const ITEM_NO_SCHOOL = '80000000-0000-4000-8000-000000000004';
const ITEM_ON_LEDGER = '80000000-0000-4000-8000-000000000005';
const ITEM_FRACTION = '80000000-0000-4000-8000-000000000006';
const ACTOR = '40000000-0000-4000-8000-000000000001';

const baseSchema = `
  CREATE ROLE anon;
  CREATE ROLE authenticated;
  CREATE ROLE service_role;
  CREATE TABLE public.tenants (id uuid PRIMARY KEY);
  CREATE TABLE public.organizations (id uuid PRIMARY KEY, tenant_id uuid NOT NULL REFERENCES public.tenants(id));
  CREATE TABLE public.store_items (
    id uuid PRIMARY KEY,
    tenant_id uuid NOT NULL REFERENCES public.tenants(id),
    organization_id uuid,
    unit varchar(50) NOT NULL DEFAULT 'units',
    current_quantity decimal(10,2) NOT NULL DEFAULT 0,
    is_active boolean DEFAULT true,
    updated_at timestamptz NOT NULL DEFAULT now()
  );
  CREATE TABLE public.audit_logs (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id uuid,
    school_id uuid,
    user_id uuid,
    action varchar(255) NOT NULL,
    resource_type varchar(100) NOT NULL,
    resource_id uuid,
    changes jsonb,
    status varchar(50) NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now()
  );
  INSERT INTO public.tenants (id) VALUES ('${TENANT}');
  INSERT INTO public.organizations (id, tenant_id) VALUES ('${SCHOOL}', '${TENANT}');
  INSERT INTO public.store_items (id, tenant_id, organization_id, unit, current_quantity) VALUES
    ('${ITEM_POSITIVE}', '${TENANT}', '${SCHOOL}', 'pieces', 10),
    ('${ITEM_ZERO}', '${TENANT}', '${SCHOOL}', 'pieces', 0),
    ('${ITEM_NEGATIVE}', '${TENANT}', '${SCHOOL}', 'pieces', -2),
    ('${ITEM_NO_SCHOOL}', '${TENANT}', NULL, 'pieces', 5),
    ('${ITEM_ON_LEDGER}', '${TENANT}', '${SCHOOL}', 'pieces', 4),
    ('${ITEM_FRACTION}', '${TENANT}', '${SCHOOL}', 'kg', 2.75);
`;

const openDbs = [];
after(async () => {
  await Promise.all(openDbs.map((db) => db.close()));
});

async function migrationText(suffix) {
  const files = (await readdir(migrationsDir)).filter((f) => f.endsWith(suffix)).sort();
  assert.equal(files.length, 1, `exactly one ${suffix} migration`);
  return { name: files[0], sql: await readFile(join(migrationsDir, files[0]), 'utf8') };
}

async function migratedDb() {
  const db = new PGlite();
  openDbs.push(db);
  await db.exec(baseSchema);
  const ledger = await migrationText('_stock_ledger.sql');
  await db.exec(ledger.sql);
  // An item that already moved on the ledger before the backfill.
  await db.query(
    `INSERT INTO public.stock_movements
       (tenant_id, organization_id, item_id, intent_id, intent_digest,
        movement_type, bucket, quantity, unit, reason, created_by)
     VALUES ($1, $2, $3, '90000000-0000-4000-8000-000000000001', 'd',
             'RECEIPT', 'ON_HAND', 4, 'pieces', 'Delivery', $4)`,
    [TENANT, SCHOOL, ITEM_ON_LEDGER, ACTOR],
  );
  const backfill = await migrationText('_stock_opening_balance_projection.sql');
  assert.ok(backfill.name > ledger.name, 'the backfill runs after the ledger migration');
  await db.exec(backfill.sql);
  return { db, backfill };
}

async function openings(db) {
  const { rows } = await db.query(
    `SELECT item_id, intent_id, movement_type, bucket, quantity::text AS quantity, unit, reason
       FROM public.stock_movements WHERE reason = 'OPENING_BALANCE' ORDER BY item_id`,
  );
  return rows;
}

test('FR-009: one OPENING_BALANCE receipt per representable item, equal to current_quantity', async () => {
  const { db } = await migratedDb();
  const rows = await openings(db);
  assert.deepEqual(
    rows.map((r) => [r.item_id, r.movement_type, r.bucket, r.quantity, r.unit]),
    [
      [ITEM_POSITIVE, 'RECEIPT', 'ON_HAND', '10.000000', 'pieces'],
      [ITEM_FRACTION, 'RECEIPT', 'ON_HAND', '2.750000', 'kg'],
    ],
  );
});

test('FR-009: the backfill is idempotent on replay (deterministic intent, no second movement)', async () => {
  const { db, backfill } = await migratedDb();
  const first = await openings(db);
  await db.exec(backfill.sql);
  await db.exec(backfill.sql);
  const again = await openings(db);
  assert.deepEqual(again, first);
  const { rows } = await db.query(
    `SELECT md5('feature59:opening-balance:' || $1::text || ':' || $2::text)::uuid::text AS expected`,
    [TENANT, ITEM_POSITIVE],
  );
  assert.equal(first.find((r) => r.item_id === ITEM_POSITIVE).intent_id, rows[0].expected);
  const audit = await db.query(
    `SELECT count(*)::int AS n FROM public.audit_logs
      WHERE changes->>'event' = 'asset.stock.opening_balance.backfilled'`,
  );
  assert.equal(audit.rows[0].n, 2, 'one audit row per opening movement, none on replay');
});

test('FR-009: zero, negative, school-less and already-ledgered items get no opening movement', async () => {
  const { db } = await migratedDb();
  const ids = (await openings(db)).map((r) => r.item_id);
  for (const skipped of [ITEM_ZERO, ITEM_NEGATIVE, ITEM_NO_SCHOOL, ITEM_ON_LEDGER]) {
    assert.ok(!ids.includes(skipped), `${skipped} must not be backfilled`);
  }
  const { rows } = await db.query(
    `SELECT count(*)::int AS n FROM public.stock_movements WHERE item_id = $1`,
    [ITEM_ON_LEDGER],
  );
  assert.equal(rows[0].n, 1, 'an item already on the ledger is never double counted');
});

test('FR-009/FR-011: after the backfill the ledger sum equals the projection for every backfilled item', async () => {
  const { db } = await migratedDb();
  const { rows } = await db.query(`
    SELECT i.id, i.current_quantity::numeric AS projection,
           COALESCE((SELECT sum(m.quantity) FROM public.stock_movements m
                      WHERE m.tenant_id = i.tenant_id AND m.organization_id = i.organization_id
                        AND m.item_id = i.id AND m.bucket = 'ON_HAND'), 0) AS ledger
      FROM public.store_items i ORDER BY i.id`);
  const mismatched = rows
    .filter((r) => Number(r.projection) !== Number(r.ledger))
    .map((r) => r.id);
  // Only the unrepresentable items remain for the reconciliation job/runbook.
  assert.deepEqual(mismatched.sort(), [ITEM_NEGATIVE, ITEM_NO_SCHOOL].sort());
});

test('FR-011: the backfill does not write the projection column', async () => {
  const { db } = await migratedDb();
  const { rows } = await db.query(
    `SELECT id, current_quantity::text AS q FROM public.store_items ORDER BY id`,
  );
  assert.deepEqual(
    rows.map((r) => [r.id, r.q]),
    [
      [ITEM_POSITIVE, '10.00'],
      [ITEM_ZERO, '0.00'],
      [ITEM_NEGATIVE, '-2.00'],
      [ITEM_NO_SCHOOL, '5.00'],
      [ITEM_ON_LEDGER, '4.00'],
      [ITEM_FRACTION, '2.75'],
    ],
  );
});

test('FR-009: opening movements stay append-only', async () => {
  const { db } = await migratedDb();
  await assert.rejects(
    db.query(`UPDATE public.stock_movements SET quantity = 1 WHERE reason = 'OPENING_BALANCE'`),
    /STOCK\.LEDGER\.APPEND_ONLY/,
  );
});
