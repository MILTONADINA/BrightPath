import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { PGlite } from '@electric-sql/pglite';
import { arrangeListACapacity } from '../seed/list-a-capacity.mjs';

const sql = readFileSync(new URL('../seed/list-a-capacity.sql', import.meta.url), 'utf8');
const tenant = '5e1f0001-0000-4000-8000-000000000001';
const school = '5e1f0002-0000-4000-8000-000000000001';

// Minimal SQL substrate tests capacity maintenance, not application quota enforcement.
async function fixture(t, retained = 102, held = 0) {
  const db = new PGlite();
  t.after(() => db.close());
  await db.exec(`CREATE TABLE tenants (id uuid PRIMARY KEY, slug text, max_students integer);
    CREATE TABLE schools (id uuid, tenant_id uuid, organization_id uuid, code text);
    CREATE TABLE students (id integer, tenant_id uuid, deleted_at timestamptz);
    CREATE TABLE quota_reservations (tenant_id uuid, counter_key text, state text, units integer);
    INSERT INTO tenants VALUES ('${tenant}', 'synthetic-demo-school', 100),
      ('00000000-0000-4000-8000-000000000002', 'other', 100);
    INSERT INTO schools VALUES ('${school}', '${tenant}', '${school}', 'SYN-DS-001');
    INSERT INTO students SELECT n, '${tenant}', NULL FROM generate_series(1, ${retained}) n;
    INSERT INTO quota_reservations VALUES ('${tenant}', 'max_students', 'held', ${held});`);
  return db;
}

async function snapshot(db) {
  const rows = {};
  for (const table of ['tenants', 'students', 'schools', 'quota_reservations']) {
    const order = table === 'tenants' || table === 'students' ? ' ORDER BY id' : '';
    rows[table] = (await db.query(`SELECT * FROM ${table}${order}`)).rows;
  }
  return rows;
}

test('fixed capacity preserves retained records and held seats; repeat does not raise quota', async t => {
  const db = await fixture(t, 102, 4);
  const before = await snapshot(db);
  await db.exec(sql);
  const after = await snapshot(db);
  assert.equal(after.tenants.find(row => row.id === tenant).max_students, 200);
  assert.equal(after.tenants.find(row => row.id !== tenant).max_students, 100);
  before.tenants.find(row => row.id === tenant).max_students = 200;
  assert.deepEqual(after, before);
  await db.exec(sql);
  assert.deepEqual(await snapshot(db), after);
  console.log('CAPACITY_PROOF before=100 after=200 retained=102 held=4 rerun=200 other_tenant=100 records=unchanged');
});

for (const [retained, held, allowed] of [[185, 0, true], [186, 0, false], [185, 1, false]]) {
  test(`three-run headroom boundary retained=${retained} held=${held}`, async t => {
    const db = await fixture(t, retained, held);
    if (allowed) await db.exec(sql);
    else {
      await assert.rejects(db.exec(sql), /fixed synthetic capacity cannot cover three runs/);
      await db.exec('ROLLBACK');
      assert.equal((await db.query('SELECT max_students FROM tenants WHERE slug=\'synthetic-demo-school\'')).rows[0].max_students, 100);
    }
  });
}

for (const mutation of [
  "UPDATE tenants SET slug='not-synthetic' WHERE slug='synthetic-demo-school'",
  'DELETE FROM schools',
  'UPDATE tenants SET max_students=NULL',
  'UPDATE tenants SET max_students=300',
]) {
  test(`refuses unexpected seed without writes: ${mutation}`, async t => {
    const db = await fixture(t);
    await db.exec(mutation);
    const before = await snapshot(db);
    await assert.rejects(db.exec(sql));
    await db.exec('ROLLBACK');
    assert.deepEqual(await snapshot(db), before);
  });
}

test('transport refuses another compose project before SQL and passes exact SQL on stdin', () => {
  const calls = [];
  assert.throws(() => arrangeListACapacity(() => 'other-project'), /requires local stack B/);
  arrangeListACapacity((command, args, options) => {
    calls.push({ command, args, options });
    return args[0] === 'inspect' ? 'bp-v1b-20261127\n' : '';
  });
  assert.equal(calls.length, 2);
  assert.equal(calls[1].command, 'docker');
  assert.equal(calls[1].args[2], 'bp-v1b-20261127-db-1');
  assert.equal(calls[1].options.input, sql);
  assert.ok(calls[1].args.includes('ON_ERROR_STOP=1'));
});

test('initial seed uses the same fixed quota and all five consumption paths remain visible', () => {
  const seed = readFileSync(new URL('../seed/synthetic-seed.sql', import.meta.url), 'utf8');
  assert.match(seed, /is_active, max_students\)/);
  assert.match(seed, /'Africa\/Nairobi', true, 200\)/);
  assert.match(seed, /max_students = EXCLUDED.max_students/);
  assert.match(sql, /fixed_limit constant integer := 200/);
  assert.match(sql, /max_run_consumption constant integer := 5/);
  const portal = new URL('../../../apps/portal/e2e/', import.meta.url);
  const roster = readFileSync(new URL('roster-journey-input.ts', portal), 'utf8');
  assert.equal([...roster.matchAll(/key: '/g)].length, 2);
  for (const [file, pattern] of [
    ['withdrawal-fixture.ts', /INSERT INTO public.students/],
    ['list-a-people.ts', /Learner number/],
    ['list-a-enrolment.ts', /Learner number/],
  ]) assert.match(readFileSync(new URL(file, portal), 'utf8'), pattern);
});
