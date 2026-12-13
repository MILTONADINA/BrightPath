// Run after swagger:export: node scripts/asj-alerts.postgres-proof.mjs
// INV-TRUTH-041: real PG query proof, not whole-chain/RLS or canonical closure.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { setTimeout } from 'node:timers/promises';

const require = createRequire(new URL('../backend/package.json', import.meta.url));
const { Client } = require('pg');
const { AssetJourneyAlertsService } = require('./dist/assets/journeys/asj-alerts.service.js');
const rules = require('./dist/assets/journeys/asj-alerts.helper.js');
const admission = require('./dist/assets/journeys/asj-admission.guard.js');
assert.deepEqual(rules.ALERT_RECIPIENT_ROLES, ['admin']);
assert.equal(rules.EXPIRY_WARNING_DAYS, 30);
assert.equal(rules.DEFAULT_REORDER_LEVEL, 10);
assert.equal(admission.ASSET_JOURNEY_ADMITTED_OPERATIONS.has('asset.alert.list'), false);
console.log(
  'PASS: admin-only alerts, 30-day window, default threshold 10; asset.alert.list remains unadmitted'
);
const migrations = new URL('../supabase/migrations/', import.meta.url);
const source = (file) => readFileSync(new URL(file, migrations), 'utf8');
const docker = (...args) => execFileSync('docker', args, { encoding: 'utf8' }).trim();
const name = `bp-job-i39-${randomUUID()}`;
let owned = false;
let db;
try {
  docker(
    'run',
    '--detach',
    '--rm',
    '--name',
    name,
    '--cpus=2',
    '--memory=1g',
    '--publish',
    '127.0.0.1::5432',
    '--env',
    'POSTGRES_HOST_AUTH_METHOD=trust',
    '--env',
    'POSTGRES_DB=bp_i39',
    'postgres:17-alpine'
  );
  owned = true;
  const port = docker('port', name, '5432/tcp').split(':').at(-1);
  for (let attempt = 0; attempt < 45; attempt++) {
    db = new Client({
      host: '127.0.0.1',
      port: Number(port),
      user: 'postgres',
      database: 'bp_i39',
    });
    try {
      await db.connect();
      break;
    } catch (error) {
      await db.end();
      db = undefined;
      if (attempt === 44) throw error;
      await setTimeout(1000);
    }
  }
  const version = await db.query('SHOW server_version_num');
  assert.ok(Number(version.rows[0].server_version_num) >= 170000);
  assert.ok(Number(version.rows[0].server_version_num) < 180000);
  // Apply only needed table DDL, verbatim from migrations in chronological order.
  // Deliberately no invented simplified schema, no full migration/RLS claim.
  const baseline = source('20260117000000_baseline.sql');
  for (const table of ['tenants', 'organizations', 'store_items']) {
    const start = baseline.indexOf(`CREATE TABLE "public"."${table}" (`);
    assert.ok(start >= 0, `migration defines ${table}`);
    const end = baseline.indexOf('\n);', start);
    assert.ok(end > start);
    await db.query(baseline.slice(start, end + 3));
  }
  const ledger = source('20261110124335_stock_ledger.sql');
  const start = ledger.indexOf('CREATE TABLE IF NOT EXISTS public.stock_movements (');
  const end = ledger.indexOf('\n);', start);
  assert.ok(start >= 0 && end > start);
  await db.query(ledger.slice(start, end + 3));
  console.log(
    'PASS: PostgreSQL 17 selected table DDL applied from baseline then stock_ledger migrations'
  );

  const tenant = randomUUID(),
    otherTenant = randomUUID();
  const school = randomUUID(),
    sibling = randomUUID(),
    foreign = randomUUID();
  const actor = randomUUID();
  for (const id of [tenant, otherTenant]) {
    await db.query(
      `INSERT INTO tenants(id,name,type,slug,country_code)
      VALUES ($1::uuid,'Synthetic proof','school',$1::text,'KE')`,
      [id]
    );
  }
  for (const [id, t] of [
    [school, tenant],
    [sibling, tenant],
    [foreign, otherTenant],
  ]) {
    await db.query(
      `INSERT INTO organizations(id,tenant_id,name,type)
      VALUES ($1,$2,'Synthetic school','school')`,
      [id, t]
    );
  }
  async function item(label, t = tenant, org = school, threshold = '5.50', active = true) {
    const id = randomUUID();
    await db.query(
      `INSERT INTO store_items(id,tenant_id,organization_id,name,sku,category,
      unit,min_stock_level,current_quantity,is_active) VALUES ($1,$2,$3,$4,$4,'proof','box',$5,999,$6)`,
      [id, t, org, label, threshold, active]
    );
    return id;
  }
  async function move(
    id,
    lot,
    quantity,
    bucket = 'ON_HAND',
    expiry = '2027-01-11',
    t = tenant,
    org = school
  ) {
    await db.query(
      `INSERT INTO stock_movements(tenant_id,organization_id,item_id,intent_id,
      intent_digest,movement_type,bucket,quantity,unit,lot,expiry,reason,created_by)
      VALUES ($1,$2,$3,$4,'proof',$5,$6,$7,'box',$8,$9,'synthetic query proof',$10)`,
      [
        t,
        org,
        id,
        randomUUID(),
        Number(quantity) > 0 ? 'RECEIPT' : 'ISSUE',
        bucket,
        quantity,
        lot,
        expiry,
        actor,
      ]
    );
  }
  const mine = await item('mine');
  await move(mine, 'positive', '12.500001');
  await move(mine, 'positive', '-7.000001'); // exact 5.5, threshold equality
  await move(mine, 'exhausted', '4');
  await move(mine, 'exhausted', '-4');
  await move(mine, 'negative', '-1');
  await move(mine, 'today', '1', 'ON_HAND', '2026-12-12');
  await move(mine, 'expired', '1', 'ON_HAND', '2026-12-11');
  await move(mine, 'day31', '1', 'ON_HAND', '2027-01-12');
  await move(mine, 'transit', '40', 'IN_TRANSIT');
  await move(mine, 'quarantine', '40', 'QUARANTINED');
  const equal = await item('equal');
  await move(equal, null, '5.5', 'ON_HAND', null);
  const empty = await item('empty', tenant, school, null);
  const above = await item('above', tenant, school, null);
  await move(above, null, '10.000001', 'ON_HAND', null);
  const negative = await item('negative-total');
  await move(negative, null, '-1', 'ON_HAND', null);
  const otherSchool = await item('sibling', tenant, sibling);
  const other = await item('foreign', otherTenant, foreign);
  const inactive = await item('inactive', tenant, school, null, false);
  await move(otherSchool, 'sibling', '1', 'ON_HAND', '2027-01-11', tenant, sibling);
  await move(other, 'foreign', '1', 'ON_HAND', '2027-01-11', otherTenant, foreign);
  await move(inactive, 'inactive', '1');
  // Inconsistent historical joins are excluded even with the requested movement scope.
  await move(otherSchool, 'bad-school-join', '1');
  await move(other, 'bad-tenant-join', '1');
  const queries = [];
  const adapter = {
    profiles: {
      findUnique: async ({ where }) =>
        where.id === actor && where.tenant_id === tenant ? { tenant_id: tenant } : null,
    },
    user_roles: { findMany: async () => [{ role: 'admin', organization_id: school }] },
    tenants: { findUnique: async () => ({ timezone: 'UTC' }) },
    $queryRaw: async (sql) => {
      queries.push(sql);
      return (await db.query(sql.text, sql.values)).rows;
    },
  };
  const result = await new AssetJourneyAlertsService(adapter).list(
    actor,
    school,
    tenant,
    1,
    100,
    new Date('2026-12-12T12:00:00Z')
  );
  assert.deepEqual(
    result.data
      .filter((r) => r.kind === 'EXPIRING_SOON')
      .map((r) => [r.item_id, r.lot, r.quantity, r.days_to_expiry]),
    [
      [mine, 'today', '1.000000', 0],
      [mine, 'positive', '5.500000', 30],
    ]
  );
  assert.deepEqual(
    result.data
      .filter((r) => r.kind === 'LOW_STOCK')
      .map((r) => [r.item_id, r.quantity, r.reorder_level])
      .sort(),
    [
      [equal, '5.500000', '5.5'],
      [empty, '0', '10'],
    ].sort()
  );
  assert.equal(result.meta.total, 4);
  assert.equal(queries.length, 2);
  console.log(
    'PASS: real PostgreSQL service SQL proves positive lot HAVING, ON_HAND only, tenant/school joins and inclusive expiry bounds'
  );
  console.log(
    'PASS: real PostgreSQL low stock uses ledger sums and store_items.min_stock_level, default 10, zero/equality included, negative/above excluded'
  );
} finally {
  if (db) await db.end();
  if (owned) {
    docker('rm', '--force', '--volumes', name);
    assert.equal(
      docker('ps', '--all', '--filter', `name=^/${name}$`, '--format', '{{.Names}}'),
      ''
    );
    console.log(`PASS: removed owned container and volumes ${name}`);
  }
}
