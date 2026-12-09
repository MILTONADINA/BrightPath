// G4.7/G6.3 migration axis; INV-DATA-001/012. Real predecessor schemas only.
import assert from 'node:assert/strict';
import test from 'node:test';
import { setTimeout as delay } from 'node:timers/promises';
import { structuralComparison } from './lib/postgres-migration-structure.mjs';
import {
  ROOT,
  CHECKPOINTS,
  connect,
  migrationFiles,
  prismaComparison,
  replay,
  source,
  verifyLedger,
} from './lib/postgres-migration-replay.mjs';

const base = process.env.BP_MIGRATION_PROOF_BASE;
assert.ok(base, 'run through bash scripts/check-migration-replay.sh --postgres');
const files = migrationFiles();
const id = (n) => `a0000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const scopes = [
  [id(1), id(11)],
  [id(1), id(12)],
  [id(2), id(21)],
];

async function fixture(checkpoint, run) {
  const admin = await connect(`${base}bp_migration_empty`);
  const name = `bp_migration_case_${++fixture.count}`;
  let db;
  try {
    await admin.query(`CREATE DATABASE ${name} TEMPLATE bp_migration_checkpoint_${checkpoint}`);
    db = await connect(`${base}${name}`);
    await db.query(`BEGIN;
      INSERT INTO public.tenants(id,name,type,slug,country_code) VALUES
        ('${id(1)}','Synthetic A','group','proof-a','KE'),
        ('${id(2)}','Synthetic B','school','proof-b','NG');`);
    for (const [tenant, school] of scopes) {
      await db.query(
        `INSERT INTO public.organizations(id,tenant_id,name,type)
        VALUES ($1,$2,'Synthetic school','school')`,
        [school, tenant]
      );
      await db.query(
        `INSERT INTO public.schools(tenant_id,organization_id,name,type)
        VALUES ($1,$2,'Synthetic school','primary')`,
        [tenant, school]
      );
    }
    await db.query('COMMIT');
    await run(db, `${base}${name}`);
  } finally {
    if (db) await db.end();
    await admin.query(`DROP DATABASE ${name}`);
    await admin.end();
  }
}
fixture.count = 0;

async function learners(db) {
  for (const [index, [tenant, school]] of scopes.entries()) {
    await db.query(
      `INSERT INTO public.students
      (id,tenant_id,organization_id,admission_number,first_name,last_name,date_of_birth,gender,enrollment_date)
      VALUES ($1,$2,$3,$4,'Synthetic','Learner','2015-03-15','female','2026-01-01')`,
      [id(100 + index), tenant, school, `LEGACY-${index}`]
    );
  }
}
const learnerRows = async (db) =>
  (
    await db.query(`SELECT id,tenant_id,organization_id,
  admission_number,date_of_birth::text,gender FROM public.students ORDER BY id`)
  ).rows;
const boundary = async (db, table) =>
  (
    await db.query(
      `SELECT relrowsecurity,relforcerowsecurity,
  relacl::text, (SELECT coalesce(jsonb_agg(to_jsonb(p) ORDER BY p.policyname), '[]')
    FROM pg_policies p WHERE p.schemaname='public' AND p.tablename=pg_class.relname) AS policies
  FROM pg_class WHERE oid=$1::regclass`,
      [`public.${table}`]
    )
  ).rows;

async function batches(db) {
  const profiles = [...scopes, [id(1), null], [id(1), id(21)], [id(2), id(11)]];
  for (const [index, [tenant, school]] of profiles.entries()) {
    await db.query('INSERT INTO auth.users(id) VALUES ($1)', [id(200 + index)]);
    await db.query('INSERT INTO public.profiles(id,tenant_id,organization_id) VALUES ($1,$2,$3)', [
      id(200 + index),
      tenant,
      school,
    ]);
  }
  // 3 resolved schools, no profile school, cross-tenant organization, foreign
  // starter principal, no starter, foreign starter with a local organization.
  // All are actual rows accepted by the preceding schema, not invented tables.
  const rows = [
    [id(1), id(200)],
    [id(1), id(201)],
    [id(2), id(202)],
    [id(1), id(203)],
    [id(1), id(204)],
    [id(1), id(202)],
    [id(2), null],
    [id(1), id(205)],
  ];
  for (const [index, [tenant, starter]] of rows.entries()) {
    await db.query(
      `INSERT INTO public.batch_operations
      (id,tenant_id,operation_type,entity_type,started_by)
      VALUES ($1,$2,'promotion','student',$3)`,
      [id(300 + index), tenant, starter]
    );
  }
}
const batchRows = async (db) =>
  (
    await db.query(`SELECT id,tenant_id,started_by,
  organization_id FROM public.batch_operations ORDER BY id`)
  ).rows;
const expectedSchools = [id(11), id(12), id(21), null, null, null, null, null];
async function assertBackfill(db) {
  const rows = await batchRows(db);
  assert.equal(rows.length, 8);
  assert.deepEqual(
    rows.map((r) => r.organization_id),
    expectedSchools
  );
  assert.deepEqual(
    rows.map((r) => r.tenant_id),
    [id(1), id(1), id(2), id(1), id(1), id(1), id(2), id(1)]
  );
}

test('expand: two tenants and sibling schools retain old-client values; new clients can omit unknown facts', () =>
  fixture(0, async (db) => {
    await learners(db);
    const before = await learnerRows(db);
    const acl = await boundary(db, 'students');
    await replay(db, [CHECKPOINTS[0]]);
    assert.deepEqual(await learnerRows(db), before);
    await db.query(
      `INSERT INTO public.students
      (id,tenant_id,organization_id,admission_number,first_name,last_name,enrollment_date)
      VALUES ($1,$2,$3,'MINIMAL','Synthetic','New','2026-01-01')`,
      [id(110), id(1), id(11)]
    );
    const after = await learnerRows(db);
    assert.equal(after.length, 4);
    assert.equal(after[3].date_of_birth, null);
    assert.equal(after[3].gender, null);
    assert.deepEqual(await boundary(db, 'students'), acl);
  }));

test('rollback refusal: NOT NULL cannot erase new-client unknowns or change either tenant', () =>
  fixture(0, async (db) => {
    await learners(db);
    await replay(db, [CHECKPOINTS[0]]);
    await db.query('UPDATE public.students SET date_of_birth=NULL,gender=NULL WHERE id=$1', [
      id(100),
    ]);
    const before = await learnerRows(db);
    await db.query('BEGIN');
    await assert.rejects(
      db.query('ALTER TABLE public.students ALTER COLUMN date_of_birth SET NOT NULL'),
      (error) => error.code === '23502'
    );
    await db.query('ROLLBACK');
    assert.deepEqual(await learnerRows(db), before);
    const columns = await db.query(`SELECT is_nullable FROM information_schema.columns
      WHERE table_schema='public' AND table_name='students' AND column_name IN ('date_of_birth','gender')`);
    assert.deepEqual(
      columns.rows.map((r) => r.is_nullable),
      ['YES', 'YES']
    );
  }));

test('transaction loss: disconnect rolls back partial DDL/data; reconnect and forward-upgrade preserve all scopes', () =>
  fixture(0, async (db, url) => {
    await learners(db);
    const before = await learnerRows(db);
    const interrupted = await connect(url);
    await interrupted.query(`BEGIN; ALTER TABLE public.students ADD COLUMN interrupted_marker text;
      UPDATE public.students SET first_name='uncommitted' WHERE id='${id(100)}'`);
    await interrupted.end();
    assert.deepEqual(await learnerRows(db), before);
    assert.equal(
      (
        await db.query(`SELECT count(*)::int AS n FROM information_schema.columns
      WHERE table_schema='public' AND table_name='students' AND column_name='interrupted_marker'`)
      ).rows[0].n,
      0
    );
    await replay(db, files.slice(files.indexOf(CHECKPOINTS[0])));
    await verifyLedger(db, files);
    assert.deepEqual(await learnerRows(db), before);
    await prismaComparison(db);
  }));

test('backfill: only same-tenant starter and organization resolve; sibling leaves and unknowns stay distinct', () =>
  fixture(1, async (db) => {
    await batches(db);
    const acl = await boundary(db, 'batch_operations');
    await replay(db, [CHECKPOINTS[1]]);
    await assertBackfill(db);
    assert.deepEqual(await boundary(db, 'batch_operations'), acl);
  }));

test('nontransactional partial failure: committed ADD COLUMN is safely resumed after reconnect', () =>
  fixture(1, async (db, url) => {
    await batches(db);
    const ddl = source(CHECKPOINTS[1]);
    const interrupted = await connect(url);
    try {
      await interrupted.query(ddl.slice(0, ddl.indexOf('UPDATE public.batch_operations')));
      await assert.rejects(interrupted.query('SELECT 1/0'), (error) => error.code === '22012');
    } finally {
      await interrupted.end();
    }
    assert.ok((await batchRows(db)).every((r) => r.organization_id === null));
    await replay(db, [CHECKPOINTS[1]]);
    await assertBackfill(db);
  }));

test('lost response: retry of committed backfill preserves scoped facts and does not duplicate effects', () =>
  fixture(1, async (db, url) => {
    await batches(db);
    const writer = await connect(url);
    await writer.query(source(CHECKPOINTS[1]));
    await writer.end(); // no migration receipt delivered to the recovering actor
    const observer = await connect(url);
    try {
      assert.notEqual(
        (await observer.query('SELECT pg_backend_pid() AS id')).rows[0].id,
        (await db.query('SELECT pg_backend_pid() AS id')).rows[0].id
      );
      const before = await batchRows(observer);
      await replay(observer, [CHECKPOINTS[1]]);
      await assertBackfill(observer);
      assert.deepEqual(await batchRows(observer), before);
    } finally {
      await observer.end();
    }
  }));

test('concurrent recovery: a known sibling scope survives a committed profile change while retry waits on DDL', () =>
  fixture(1, async (db, url) => {
    await batches(db);
    await replay(db, [CHECKPOINTS[1]]);
    const before = await batchRows(db);
    await db.query('BEGIN');
    await db.query('UPDATE public.profiles SET organization_id=$1 WHERE id=$2', [id(12), id(200)]);
    await db.query('SELECT id FROM public.batch_operations WHERE id=$1 FOR UPDATE', [id(300)]);
    const recovering = await connect(url);
    const pid = (await recovering.query('SELECT pg_backend_pid() AS id')).rows[0].id;
    const pending = recovering.query(source(CHECKPOINTS[1]));
    try {
      let blocked = false;
      for (let attempt = 0; attempt < 100; attempt++) {
        await db.query('SELECT pg_stat_clear_snapshot()');
        const waiting = await db.query(
          `SELECT wait_event_type='Lock' AND
          (SELECT pg_backend_pid())=ANY(pg_blocking_pids(pid)) AS blocked
          FROM pg_stat_activity WHERE pid=$1`,
          [pid]
        );
        if (waiting.rows[0]?.blocked) {
          blocked = true;
          break;
        }
        await delay(20);
      }
      assert.equal(
        blocked,
        true,
        'independent recovery connection must really contend with the writer'
      );
      await db.query('COMMIT');
      await pending;
    } finally {
      await db.query('ROLLBACK');
      await pending;
      await recovering.end();
    }
    await assertBackfill(db);
    assert.deepEqual(await batchRows(db), before);
  }));

test('populated upgrade: remaining ordered migrations and reconnect retain both tenants and every sibling scope', () =>
  fixture(1, async (db, url) => {
    await batches(db);
    await replay(db, files.slice(files.indexOf(CHECKPOINTS[1])));
    await verifyLedger(db, files);
    await assertBackfill(db);
    await prismaComparison(db);
    const observer = await connect(url);
    try {
      assert.deepEqual(await batchRows(observer), await batchRows(db));
    } finally {
      await observer.end();
    }
  }));

test('Prisma selftest: a committed missing public table fails both scalar and catalog-backed structural comparisons', () =>
  fixture(1, async (db, url) => {
    await replay(db, files.slice(files.indexOf(CHECKPOINTS[1])));
    await db.query('DROP TABLE public.visitor_logs CASCADE');
    await assert.rejects(prismaComparison(db), /public Prisma.*drift/);
    await assert.rejects(structuralComparison(db, url, ROOT), /public structural Prisma drift/);
  }));
