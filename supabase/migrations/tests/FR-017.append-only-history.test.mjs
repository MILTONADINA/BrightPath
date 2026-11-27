// Run: node --test supabase/migrations/tests/FR-017.append-only-history.test.mjs
//
// FR-017 (BP-BLUEPRINT-0754-001, BP-BLUEPRINT-0755-001, feature 59): history is
// append-only at the database layer so a backend defect cannot rewrite it.
//
// For each history table named by FR-017 - stock_movements,
// asset_custody_events, asset_ownership_transactions, asset_class_policy_versions
// and maintenance_completions (the spec's `maintenance_acceptances`) - this test
// applies the real migrations to in-process Postgres (PGlite) and proves:
//   1. a BEFORE UPDATE OR DELETE row trigger exists and raises on a real row;
//   2. a BEFORE TRUNCATE statement trigger refuses TRUNCATE;
//   3. no client role (anon, authenticated, PUBLIC) holds UPDATE or DELETE, both
//      in the applied catalogue and as a REVOKE in the migration text (Supabase
//      grants table privileges to client roles by default; PGlite does not);
//   4. no later migration grants UPDATE, DELETE or ALL back to a client role.
// And for stock_reservations: only HELD -> RELEASED and HELD -> CONSUMED, each
// a compare-and-set on state_version, once; never deleted.
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import test, { after } from 'node:test';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';

const here = dirname(fileURLToPath(import.meta.url));
const migrationsDir = join(here, '..');

const TENANT = '10000000-0000-4000-8000-000000000001';
const SCHOOL_A = '20000000-0000-4000-8000-000000000001';
const SCHOOL_B = '20000000-0000-4000-8000-000000000002';
const ASSET = '30000000-0000-4000-8000-000000000001';
const ITEM = '30000000-0000-4000-8000-000000000002';
const CATEGORY = '30000000-0000-4000-8000-000000000003';
const REQUEST = '30000000-0000-4000-8000-000000000004';
const ACTOR = '40000000-0000-4000-8000-000000000001';
const APPROVER = '40000000-0000-4000-8000-000000000002';

/** Minimal pre-existing schema the five feature-59 history migrations extend. */
const baseSchema = `
  CREATE ROLE anon;
  CREATE ROLE authenticated;
  CREATE ROLE service_role;
  CREATE TABLE public.tenants (id uuid PRIMARY KEY);
  CREATE TABLE public.organizations (
    id uuid PRIMARY KEY,
    tenant_id uuid REFERENCES public.tenants(id)
  );
  CREATE TABLE public.assets (
    id uuid PRIMARY KEY,
    tenant_id uuid NOT NULL REFERENCES public.tenants(id),
    organization_id uuid NOT NULL REFERENCES public.organizations(id)
  );
  CREATE TABLE public.maintenance_requests (
    id uuid PRIMARY KEY,
    tenant_id uuid NOT NULL REFERENCES public.tenants(id),
    status text NOT NULL DEFAULT 'pending',
    completed_at timestamptz,
    updated_at timestamptz NOT NULL DEFAULT now()
  );
  CREATE TABLE public.asset_categories (
    id uuid PRIMARY KEY,
    tenant_id uuid NOT NULL REFERENCES public.tenants(id),
    organization_id uuid,
    asset_class_code text
  );
  CREATE TABLE public.store_items (
    id uuid PRIMARY KEY,
    tenant_id uuid NOT NULL REFERENCES public.tenants(id),
    organization_id uuid REFERENCES public.organizations(id),
    unit text
  );
  INSERT INTO public.tenants (id) VALUES ('${TENANT}');
  INSERT INTO public.organizations (id, tenant_id)
    VALUES ('${SCHOOL_A}', '${TENANT}'), ('${SCHOOL_B}', '${TENANT}');
  INSERT INTO public.assets (id, tenant_id, organization_id)
    VALUES ('${ASSET}', '${TENANT}', '${SCHOOL_A}');
  INSERT INTO public.maintenance_requests (id, tenant_id, status)
    VALUES ('${REQUEST}', '${TENANT}', 'in_progress');
  INSERT INTO public.asset_categories (id, tenant_id, organization_id, asset_class_code)
    VALUES ('${CATEGORY}', '${TENANT}', NULL, 'ORDINARY_FURNITURE');
  INSERT INTO public.store_items (id, tenant_id, organization_id, unit)
    VALUES ('${ITEM}', '${TENANT}', '${SCHOOL_A}', 'box');
`;

/** Migration suffixes, applied in timestamp order (the file names sort so). */
const MIGRATION_SUFFIXES = [
  '_maintenance_completion_acceptance.sql',
  '_asset_custody_handover.sql',
  '_asset_ownership_transaction.sql',
  '_stock_ledger.sql',
  '_asset_policy_versions.sql',
  '_asset_model_append_only_guards.sql',
];

/** FR-017 history tables and the error each append-only trigger raises. */
const HISTORY_TABLES = [
  { table: 'stock_movements', error: /STOCK\.LEDGER\.APPEND_ONLY/ },
  { table: 'asset_custody_events', error: /ASSET\.CUSTODY\.APPEND_ONLY/ },
  {
    table: 'asset_ownership_transactions',
    error: /ASSET\.OWNERSHIP\.APPEND_ONLY/,
  },
  {
    table: 'asset_class_policy_versions',
    error: /ASSET\.POLICY\.APPEND_ONLY/,
  },
  {
    table: 'maintenance_completions',
    error: /MAINTENANCE\.COMPLETION\.APPEND_ONLY/,
  },
];

const CLIENT_ROLES = ['anon', 'authenticated'];

async function migrationFiles() {
  const all = (await readdir(migrationsDir))
    .filter((f) => f.endsWith('.sql'))
    .sort();
  return MIGRATION_SUFFIXES.map((suffix) => {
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
  for (const file of await migrationFiles()) {
    await db.exec(await readFile(join(migrationsDir, file), 'utf8'));
  }
  return db;
}

let seq = 0;
const uuid = () =>
  `50000000-0000-4000-8000-${String(++seq).padStart(12, '0')}`;

/** Insert one real row into each history table; returns { table: id }. */
async function seedHistory(db) {
  const ids = {};
  ids.stock_movements = (
    await db.query(
      `INSERT INTO public.stock_movements
         (tenant_id, organization_id, item_id, intent_id, intent_digest,
          movement_type, bucket, quantity, unit, reason, created_by)
       VALUES ($1, $2, $3, $4, 'd', 'RECEIPT', 'ON_HAND', 10, 'box', 'delivery', $5)
       RETURNING id`,
      [TENANT, SCHOOL_A, ITEM, uuid(), ACTOR],
    )
  ).rows[0].id;

  const handover = (
    await db.query(
      `INSERT INTO public.asset_custody_handovers
         (tenant_id, asset_id, intent_id, intent_digest, base_custody_version,
          source_organization_id, destination_organization_id, created_by)
       VALUES ($1, $2, $3, 'd', 1, $4, $5, $6) RETURNING id`,
      [TENANT, ASSET, uuid(), SCHOOL_A, SCHOOL_B, ACTOR],
    )
  ).rows[0].id;
  ids.asset_custody_events = (
    await db.query(
      `INSERT INTO public.asset_custody_events
         (tenant_id, asset_id, version_no, event_type, handover_id,
          organization_id, created_by)
       VALUES ($1, $2, 2, 'RELEASED', $3, $4, $5) RETURNING id`,
      [TENANT, ASSET, handover, SCHOOL_A, ACTOR],
    )
  ).rows[0].id;

  const request = (
    await db.query(
      `INSERT INTO public.asset_ownership_requests
         (tenant_id, asset_id, intent_id, intent_digest, from_organization_id,
          to_organization_id, requested_by)
       VALUES ($1, $2, $3, 'd', $4, $5, $6) RETURNING id`,
      [TENANT, ASSET, uuid(), SCHOOL_A, SCHOOL_B, ACTOR],
    )
  ).rows[0].id;
  ids.asset_ownership_transactions = (
    await db.query(
      `INSERT INTO public.asset_ownership_transactions
         (tenant_id, request_id, asset_id, intent_id, from_organization_id,
          to_organization_id, requested_by, approved_by)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING id`,
      [TENANT, request, ASSET, uuid(), SCHOOL_A, SCHOOL_B, ACTOR, APPROVER],
    )
  ).rows[0].id;

  ids.asset_class_policy_versions = (
    await db.query(
      `INSERT INTO public.asset_class_policy_versions
         (tenant_id, organization_id, category_id, class_code, version_no,
          measure_unit, valuation_currency, maintenance_rule, data_class,
          accounting_policy_ref, effective_from, intent_id, intent_digest,
          published_by)
       VALUES ($1, $2, $3, 'ORDINARY_FURNITURE', 1, 'each', 'ZAR',
               'annual-inspection', 'business-record', 'ACC-1', '2026-01-01',
               $4, 'd', $5)
       RETURNING id`,
      [TENANT, SCHOOL_A, CATEGORY, uuid(), ACTOR],
    )
  ).rows[0].id;

  ids.maintenance_completions = (
    await db.query(
      `INSERT INTO public.maintenance_completions
         (tenant_id, maintenance_request_id, intent_id, intent_digest,
          work_order_version, performer_ref, performed_at, cost_amount,
          cost_currency, finance_ref, inspection_ref, next_due_rule,
          accepted_by, created_by)
       VALUES ($1, $2, $3, 'd', 1, $4, now(), 125.5, 'ZAR', 'FIN-1',
               'INSP-1', 'annual', $5, $5)
       RETURNING id`,
      [TENANT, REQUEST, uuid(), ACTOR, APPROVER],
    )
  ).rows[0].id;
  return ids;
}

/** BEFORE (2) | ROW (1) | event bits: INSERT 4, DELETE 8, UPDATE 16, TRUNCATE 32. */
async function triggers(db, table) {
  const { rows } = await db.query(
    `SELECT t.tgname, t.tgtype::int AS tgtype, p.proname,
            pg_get_functiondef(p.oid) AS body
       FROM pg_trigger t
       JOIN pg_class c ON c.oid = t.tgrelid
       JOIN pg_namespace n ON n.oid = c.relnamespace
       JOIN pg_proc p ON p.oid = t.tgfoid
      WHERE n.nspname = 'public' AND c.relname = $1 AND NOT t.tgisinternal`,
    [table],
  );
  return rows;
}

const BEFORE = 2;
const ROW = 1;
const DELETE = 8;
const UPDATE = 16;
const TRUNCATE = 32;

for (const { table, error } of HISTORY_TABLES) {
  test(`FR-017: ${table} has a BEFORE UPDATE OR DELETE row trigger that raises`, async () => {
    const db = await migratedDb();
    const rows = await triggers(db, table);
    const guard = rows.find(
      (r) =>
        (r.tgtype & BEFORE) === BEFORE &&
        (r.tgtype & ROW) === ROW &&
        (r.tgtype & UPDATE) === UPDATE &&
        (r.tgtype & DELETE) === DELETE,
    );
    assert.ok(guard, `${table} needs a BEFORE UPDATE OR DELETE row trigger`);
    assert.match(guard.body, /RAISE EXCEPTION/);

    const ids = await seedHistory(db);
    const id = ids[table];
    // A row trigger fires on any UPDATE of the row, even a no-op assignment.
    await assert.rejects(
      db.query(`UPDATE public.${table} SET tenant_id = tenant_id WHERE id = $1`, [
        id,
      ]),
      error,
    );
    await assert.rejects(
      db.query(`DELETE FROM public.${table} WHERE id = $1`, [id]),
      error,
    );
    const still = await db.query(
      `SELECT count(*)::int AS n FROM public.${table} WHERE id = $1`,
      [id],
    );
    assert.equal(still.rows[0].n, 1, `${table} row survived`);
  });

  test(`FR-017: ${table} refuses TRUNCATE`, async () => {
    const db = await migratedDb();
    const rows = await triggers(db, table);
    assert.ok(
      rows.some(
        (r) =>
          (r.tgtype & BEFORE) === BEFORE && (r.tgtype & TRUNCATE) === TRUNCATE,
      ),
      `${table} needs a BEFORE TRUNCATE trigger`,
    );
    await seedHistory(db);
    await assert.rejects(db.query(`TRUNCATE public.${table} CASCADE`), /APPEND_ONLY/);
  });

  test(`FR-017: no client role holds UPDATE or DELETE on ${table}`, async () => {
    const db = await migratedDb();
    for (const role of [...CLIENT_ROLES, 'service_role']) {
      for (const priv of ['UPDATE', 'DELETE', 'TRUNCATE']) {
        const { rows } = await db.query(
          `SELECT has_table_privilege($1, $2, $3) AS ok`,
          [role, `public.${table}`, priv],
        );
        assert.equal(rows[0].ok, false, `${role} must not hold ${priv} on ${table}`);
      }
    }
    const { rows: pub } = await db.query(
      `SELECT count(*)::int AS n
         FROM information_schema.role_table_grants
        WHERE table_schema = 'public' AND table_name = $1
          AND grantee = 'PUBLIC'
          AND privilege_type IN ('UPDATE', 'DELETE', 'TRUNCATE')`,
      [table],
    );
    assert.equal(pub[0].n, 0, `PUBLIC must not hold UPDATE/DELETE on ${table}`);
  });
}

test('FR-017: every history table revokes client privileges in its migration and none are granted back later', async () => {
  const files = (await readdir(migrationsDir))
    .filter((f) => f.endsWith('.sql'))
    .sort();
  const texts = await Promise.all(
    files.map(async (f) => ({
      file: f,
      sql: (await readFile(join(migrationsDir, f), 'utf8')).replace(
        /--[^\n]*/g,
        '',
      ),
    })),
  );
  for (const { table } of [...HISTORY_TABLES, { table: 'stock_reservations' }]) {
    const revoke = new RegExp(
      `REVOKE\\s+ALL\\s+ON\\s+(TABLE\\s+)?public\\.${table}\\s+FROM\\s+anon\\s*,\\s*authenticated`,
      'i',
    );
    const revokedIn = texts.findIndex(({ sql }) => revoke.test(sql));
    assert.ok(revokedIn >= 0, `${table}: REVOKE ALL FROM anon, authenticated`);
    const regrant = new RegExp(
      `GRANT\\s+[^;]*\\b(UPDATE|DELETE|ALL)\\b[^;]*\\bON\\s+(TABLE\\s+)?(public\\.)?${table}\\b[^;]*\\bTO\\s+[^;]*\\b(anon|authenticated|PUBLIC)\\b`,
      'i',
    );
    const schemaWide =
      /GRANT\s+[^;]*\b(UPDATE|DELETE|ALL)\b[^;]*\bON\s+ALL\s+TABLES\s+IN\s+SCHEMA\s+public\b[^;]*\bTO\s+[^;]*\b(anon|authenticated|PUBLIC)\b/i;
    for (const { file, sql } of texts.slice(revokedIn)) {
      assert.doesNotMatch(sql, regrant, `${file} grants a write on ${table} back to a client role`);
      assert.doesNotMatch(sql, schemaWide, `${file} grants writes on every public table to a client role`);
    }
  }
});

async function holdReservation(db) {
  const { rows } = await db.query(
    `INSERT INTO public.stock_reservations
       (tenant_id, organization_id, item_id, intent_id, intent_digest,
        quantity, unit, reason, created_by)
     VALUES ($1, $2, $3, $4, 'd', 4, 'box', 'class set', $5) RETURNING id`,
    [TENANT, SCHOOL_A, ITEM, uuid(), ACTOR],
  );
  return rows[0].id;
}

const resolve = (db, id, state, version, extra = '', params = []) =>
  db.query(
    `UPDATE public.stock_reservations
        SET state = '${state}', state_version = ${version}, resolved_by = $2,
            resolved_at = now(), resolution_intent_id = $3 ${extra}
      WHERE id = $1`,
    [id, APPROVER, uuid(), ...params],
  );

test('FR-017: a reservation moves HELD -> RELEASED once, under a state_version compare-and-set', async () => {
  const db = await migratedDb();
  const id = await holdReservation(db);
  await assert.rejects(
    db.query(`UPDATE public.stock_reservations SET quantity = 1 WHERE id = $1`, [id]),
    /STOCK\.RESERVATION\.TRANSITION/,
  );
  await assert.rejects(resolve(db, id, 'RELEASED', 3), /STOCK\.RESERVATION\.STALE/);
  await assert.rejects(resolve(db, id, 'RELEASED', 1), /STOCK\.RESERVATION\.STALE/);
  await resolve(db, id, 'RELEASED', 2);
  await assert.rejects(resolve(db, id, 'CONSUMED', 3), /STOCK\.RESERVATION\.TERMINAL/);
  await assert.rejects(
    db.query(`UPDATE public.stock_reservations SET state = 'HELD', state_version = 3 WHERE id = $1`, [id]),
    /STOCK\.RESERVATION\.TERMINAL/,
  );
  await assert.rejects(
    db.query(`DELETE FROM public.stock_reservations WHERE id = $1`, [id]),
    /STOCK\.RESERVATION\.RETAINED/,
  );
});

test('FR-017: a reservation moves HELD -> CONSUMED once, bound to a movement', async () => {
  const db = await migratedDb();
  const { stock_movements: movement } = await seedHistory(db);
  const id = await holdReservation(db);
  await assert.rejects(
    resolve(db, id, 'CONSUMED', 2),
    /stock_reservations_consumed_movement_check/,
  );
  await resolve(db, id, 'CONSUMED', 2, ', consumed_movement_id = $4', [movement]);
  await assert.rejects(resolve(db, id, 'RELEASED', 3), /STOCK\.RESERVATION\.TERMINAL/);
  const { rows } = await db.query(
    `SELECT state, state_version FROM public.stock_reservations WHERE id = $1`,
    [id],
  );
  assert.deepEqual(rows[0], { state: 'CONSUMED', state_version: 2 });
});

test('FR-017: a reservation state outside HELD/RELEASED/CONSUMED is refused by CHECK', async () => {
  const db = await migratedDb();
  const id = await holdReservation(db);
  await assert.rejects(
    resolve(db, id, 'CANCELLED', 2),
    /stock_reservations_state_check|STOCK\.RESERVATION\.TRANSITION/,
  );
  await assert.rejects(
    db.query(`TRUNCATE public.stock_reservations`),
    /STOCK\.LEDGER\.APPEND_ONLY/,
  );
});
