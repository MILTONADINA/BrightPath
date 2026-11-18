// Run: node --test supabase/migrations/tests/stock_ledger.test.mjs
// Applies the real stock-ledger migration to in-process Postgres (PGlite) and
// proves the database guarantees behind FR-009, FR-012 and FR-017
// (BP-BLUEPRINT-0754-001, BP-BLUEPRINT-0755-001): the ledger and its sibling
// records cannot be rewritten, a unit mismatch is refused, signs follow the
// convention, and a reservation moves only HELD -> RELEASED | CONSUMED once.
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import test, { after } from 'node:test';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';

const here = dirname(fileURLToPath(import.meta.url));
const migrationsDir = join(here, '..');

const TENANT = '10000000-0000-4000-8000-000000000001';
const SCHOOL = '20000000-0000-4000-8000-000000000001';
const OTHER_SCHOOL = '20000000-0000-4000-8000-000000000002';
const ITEM = '30000000-0000-4000-8000-000000000001';
const STOREKEEPER = '40000000-0000-4000-8000-000000000001';
const APPROVER = '40000000-0000-4000-8000-000000000002';

const baseSchema = `
  CREATE ROLE anon;
  CREATE ROLE authenticated;
  CREATE ROLE service_role;
  CREATE TABLE public.tenants (id uuid PRIMARY KEY);
  CREATE TABLE public.organizations (id uuid PRIMARY KEY);
  CREATE TABLE public.store_items (
    id uuid PRIMARY KEY,
    tenant_id uuid NOT NULL REFERENCES public.tenants(id),
    organization_id uuid REFERENCES public.organizations(id),
    unit text
  );
  INSERT INTO public.tenants (id) VALUES ('${TENANT}');
  INSERT INTO public.organizations (id) VALUES ('${SCHOOL}'), ('${OTHER_SCHOOL}');
  INSERT INTO public.store_items (id, tenant_id, organization_id, unit)
    VALUES ('${ITEM}', '${TENANT}', '${SCHOOL}', 'box');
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
    .filter((f) => f.endsWith('_stock_ledger.sql'))
    .sort();
  assert.equal(files.length, 1, 'exactly one stock-ledger migration');
  await db.exec(await readFile(join(migrationsDir, files[0]), 'utf8'));
  return db;
}

let seq = 0;
const uuid = () =>
  `50000000-0000-4000-8000-${String(++seq).padStart(12, '0')}`;

async function movement(db, o = {}) {
  const row = {
    type: 'RECEIPT',
    qty: '10',
    unit: 'box',
    bucket: 'ON_HAND',
    approver: null,
    creator: STOREKEEPER,
    ...o,
  };
  return db.query(
    `INSERT INTO public.stock_movements
       (tenant_id, organization_id, item_id, intent_id, intent_digest,
        movement_type, bucket, quantity, unit, approved_by, reason, created_by)
     VALUES ($1, $2, $3, $4, 'digest', $5, $6, $7, $8, $9, 'delivery', $10)
     RETURNING id`,
    [TENANT, SCHOOL, ITEM, uuid(), row.type, row.bucket, row.qty, row.unit, row.approver, row.creator],
  );
}

test('FR-017: a movement can never be updated, deleted or truncated', async () => {
  const db = await migratedDb();
  const { rows } = await movement(db);
  await assert.rejects(
    db.query(`UPDATE public.stock_movements SET quantity = 99 WHERE id = $1`, [rows[0].id]),
    /STOCK\.LEDGER\.APPEND_ONLY/,
  );
  await assert.rejects(
    db.query(`DELETE FROM public.stock_movements WHERE id = $1`, [rows[0].id]),
    /STOCK\.LEDGER\.APPEND_ONLY/,
  );
  await assert.rejects(
    db.query(`TRUNCATE public.stock_movements CASCADE`),
    /STOCK\.LEDGER\.APPEND_ONLY/,
  );
});

test('FR-017: counts, variances and corrections are append-only too', async () => {
  const db = await migratedDb();
  const count = await db.query(
    `INSERT INTO public.stock_counts
       (tenant_id, organization_id, item_id, intent_id, intent_digest,
        counted_quantity, expected_on_hand, unit, counted_by)
     VALUES ($1, $2, $3, $4, 'd', 12, 10, 'box', $5) RETURNING id`,
    [TENANT, SCHOOL, ITEM, uuid(), STOREKEEPER],
  );
  await assert.rejects(
    db.query(`UPDATE public.stock_counts SET counted_quantity = 1 WHERE id = $1`, [count.rows[0].id]),
    /STOCK\.LEDGER\.APPEND_ONLY/,
  );
  const variance = await db.query(
    `INSERT INTO public.stock_variances
       (tenant_id, organization_id, item_id, count_id, variance_quantity, unit, opened_by)
     VALUES ($1, $2, $3, $4, 2, 'box', $5) RETURNING id`,
    [TENANT, SCHOOL, ITEM, count.rows[0].id, STOREKEEPER],
  );
  await assert.rejects(
    db.query(`DELETE FROM public.stock_variances WHERE id = $1`, [variance.rows[0].id]),
    /STOCK\.LEDGER\.APPEND_ONLY/,
  );
  const adj = await movement(db, {
    type: 'ADJUSTMENT',
    qty: '2',
    approver: APPROVER,
  });
  await assert.rejects(
    db.query(
      `INSERT INTO public.stock_corrections
         (tenant_id, organization_id, item_id, variance_id, movement_id,
          intent_id, intent_digest, requested_by, approved_by, reason)
       VALUES ($1, $2, $3, $4, $5, $6, 'd', $7, $7, 'recount')`,
      [TENANT, SCHOOL, ITEM, variance.rows[0].id, adj.rows[0].id, uuid(), STOREKEEPER],
    ),
    /stock_corrections_independent_approver_check/,
  );
  const correction = await db.query(
    `INSERT INTO public.stock_corrections
       (tenant_id, organization_id, item_id, variance_id, movement_id,
        intent_id, intent_digest, requested_by, approved_by, reason)
     VALUES ($1, $2, $3, $4, $5, $6, 'd', $7, $8, 'recount') RETURNING id`,
    [TENANT, SCHOOL, ITEM, variance.rows[0].id, adj.rows[0].id, uuid(), STOREKEEPER, APPROVER],
  );
  await assert.rejects(
    db.query(`UPDATE public.stock_corrections SET reason = 'x' WHERE id = $1`, [correction.rows[0].id]),
    /STOCK\.LEDGER\.APPEND_ONLY/,
  );
});

test('FR-012: a movement in another unit, for an item with no unit, or in another school is refused', async () => {
  const db = await migratedDb();
  await assert.rejects(movement(db, { unit: 'kg' }), /STOCK\.UNIT\.MISMATCH/);
  await db.query(`UPDATE public.store_items SET unit = NULL WHERE id = $1`, [ITEM]);
  await assert.rejects(movement(db), /STOCK\.UNIT\.MISSING/);
  await db.query(`UPDATE public.store_items SET unit = 'box', organization_id = $2 WHERE id = $1`, [ITEM, OTHER_SCHOOL]);
  await assert.rejects(movement(db), /STOCK\.ITEM\.SCOPE/);
});

test('FR-009: the sign convention is enforced and an adjustment needs an independent approver', async () => {
  const db = await migratedDb();
  await assert.rejects(movement(db, { type: 'ISSUE', qty: '3' }), /stock_movements_sign_check/);
  await assert.rejects(movement(db, { type: 'RECEIPT', qty: '-3' }), /stock_movements_sign_check/);
  await assert.rejects(movement(db, { qty: '0' }), /stock_movements_quantity_nonzero_check/);
  await assert.rejects(
    movement(db, { type: 'ADJUSTMENT', qty: '-1' }),
    /stock_movements_adjustment_approval_check/,
  );
  await assert.rejects(
    movement(db, { type: 'ADJUSTMENT', qty: '-1', approver: STOREKEEPER }),
    /stock_movements_adjustment_approval_check/,
  );
  await movement(db, { type: 'ISSUE', qty: '-3' });
  await movement(db, { type: 'ADJUSTMENT', qty: '-1', approver: APPROVER });
});

test('FR-009: one movement per (tenant, intent)', async () => {
  const db = await migratedDb();
  const intent = uuid();
  const insert = () =>
    db.query(
      `INSERT INTO public.stock_movements
         (tenant_id, organization_id, item_id, intent_id, intent_digest,
          movement_type, quantity, unit, reason, created_by)
       VALUES ($1, $2, $3, $4, 'd', 'RECEIPT', 5, 'box', 'delivery', $5)`,
      [TENANT, SCHOOL, ITEM, intent, STOREKEEPER],
    );
  await insert();
  await assert.rejects(insert(), /stock_movements_tenant_intent_key/);
});

test('FR-017: a reservation moves only HELD -> RELEASED or CONSUMED, once, by state_version', async () => {
  const db = await migratedDb();
  const held = await db.query(
    `INSERT INTO public.stock_reservations
       (tenant_id, organization_id, item_id, intent_id, intent_digest, quantity, unit, reason, created_by)
     VALUES ($1, $2, $3, $4, 'd', 4, 'box', 'class set', $5) RETURNING id`,
    [TENANT, SCHOOL, ITEM, uuid(), STOREKEEPER],
  );
  const id = held.rows[0].id;
  await assert.rejects(
    db.query(
      `UPDATE public.stock_reservations SET state = 'HELD', quantity = 1 WHERE id = $1`,
      [id],
    ),
    /STOCK\.RESERVATION\.TRANSITION/,
  );
  await assert.rejects(
    db.query(
      `UPDATE public.stock_reservations
          SET state = 'RELEASED', state_version = 5, resolved_by = $2,
              resolved_at = now(), resolution_intent_id = $3
        WHERE id = $1`,
      [id, APPROVER, uuid()],
    ),
    /STOCK\.RESERVATION\.STALE/,
  );
  await assert.rejects(
    db.query(
      `UPDATE public.stock_reservations
          SET state = 'RELEASED', state_version = 2, quantity = 9, resolved_by = $2,
              resolved_at = now(), resolution_intent_id = $3
        WHERE id = $1`,
      [id, APPROVER, uuid()],
    ),
    /STOCK\.RESERVATION\.IMMUTABLE/,
  );
  await db.query(
    `UPDATE public.stock_reservations
        SET state = 'RELEASED', state_version = 2, resolved_by = $2,
            resolved_at = now(), resolution_intent_id = $3
      WHERE id = $1`,
    [id, APPROVER, uuid()],
  );
  await assert.rejects(
    db.query(
      `UPDATE public.stock_reservations
          SET state = 'RELEASED', state_version = 3 WHERE id = $1`,
      [id],
    ),
    /STOCK\.RESERVATION\.TERMINAL/,
  );
  await assert.rejects(
    db.query(`DELETE FROM public.stock_reservations WHERE id = $1`, [id]),
    /STOCK\.RESERVATION\.RETAINED|STOCK\.RESERVATION\.TERMINAL/,
  );
});
