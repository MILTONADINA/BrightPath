// Feature 14 FR-014: real PostgreSQL, whole chain, no schema fixture or shared stack.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { setTimeout } from 'node:timers/promises';
import test from 'node:test';
import {
  bootstrap,
  connect,
  migrationFiles,
  replay,
  source,
  verifyLedger,
  prismaComparison,
} from './lib/postgres-migration-replay.mjs';

const migration = '20261209103000_require_batch_and_exam_slot_leaf_scope.sql';
const docker = (...args) => execFileSync('docker', args, { encoding: 'utf8' }).trim();

test('FR-014 migration resolves only own leaves, fails loudly and refuses NULL inserts', async (t) => {
  const name = `bp-job-leaf-scope-${randomUUID()}`;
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
      'POSTGRES_DB=bp_migration_leaf_scope',
      'postgres:17-alpine'
    );
    owned = true;
    const port = docker('port', name, '5432/tcp').split(':').at(-1);
    const url = `postgresql://postgres@127.0.0.1:${port}/bp_migration_leaf_scope`;
    for (let attempt = 0; attempt < 45; attempt++) {
      try {
        db = await connect(url);
        break;
      } catch (error) {
        if (attempt === 44) throw error;
        await setTimeout(1000);
      }
    }
    await bootstrap(db);
    const files = migrationFiles();
    // The proof replays the chain up to this migration, populates the tables, applies it, then
    // applies every LATER migration on the populated, constrained tables. It never assumes this
    // migration is the newest: a later migration must not make this proof fail by existing.
    const at = files.indexOf(migration);
    assert.ok(at > 0, 'the leaf-scope migration is part of the tracked chain');
    const before = files.slice(0, at);
    const after = files.slice(at + 1);
    await replay(db, before);
    await verifyLedger(db, before);
    console.log(`LEAF_WHOLE_CHAIN migrations=${files.length} rc=0`);

    const single = randomUUID(),
      multi = randomUUID(),
      empty = randomUUID();
    const school = randomUUID(),
      a = randomUUID(),
      b = randomUUID(),
      group = randomUUID();
    for (const tenant of [single, multi, empty]) {
      await db.query(
        `INSERT INTO public.tenants(id,name,type,slug,country_code,currency,timezone)
        VALUES ($1::uuid,'Leaf proof','school',$1::text,'KE','KES','Africa/Nairobi')`,
        [tenant]
      );
    }
    for (const [id, tenant, type] of [
      [school, single, 'school'],
      [a, multi, 'school'],
      [b, multi, 'school'],
      [group, single, 'group'],
    ]) {
      if (type === 'school') {
        await db.query(
          `WITH org AS (
          INSERT INTO public.organizations(id,tenant_id,name,type) VALUES ($1,$2,'Leaf proof','school') RETURNING id
        ) INSERT INTO public.schools(tenant_id,organization_id,name) SELECT $2,id,'Leaf proof' FROM org`,
          [id, tenant]
        );
      } else {
        await db.query(
          'INSERT INTO public.organizations(id,tenant_id,name,type) VALUES ($1,$2,$3,$4)',
          [id, tenant, 'Leaf proof', type]
        );
      }
    }
    const user = randomUUID(),
      staff = randomUUID();
    await db.query('INSERT INTO auth.users(id) VALUES ($1)', [user]);
    await db.query(
      `INSERT INTO public.profiles(id,tenant_id,organization_id,full_name,email)
      VALUES ($1,$2,$3,'Leaf proof',$4)`,
      [user, multi, b, `${user}@example.test`]
    );
    await db.query(
      `INSERT INTO public.users(id,tenant_id,email,first_name,last_name)
      VALUES ($1,$2,$3,'Leaf','Proof')`,
      [user, multi, `${user}@example.test`]
    );
    await db.query(
      `INSERT INTO public.staff(id,tenant_id,organization_id,user_id,staff_number,
      employee_type,designation,gender,phone,hire_date)
      VALUES ($1::uuid,$2,$3,$4,$1::text,'teaching','Teacher','other','0000000000',CURRENT_DATE)`,
      [staff, multi, b, user]
    );
    const batchSingle = randomUUID(),
      batchMulti = randomUUID(),
      batchEmpty = randomUUID();
    const slotSingle = randomUUID(),
      slotStaff = randomUUID(),
      slotMulti = randomUUID();
    for (const [id, tenant] of [
      [batchSingle, single],
      [batchMulti, multi],
      [batchEmpty, empty],
    ])
      await db.query(
        `INSERT INTO public.batch_operations(id,tenant_id,operation_type,entity_type)
        VALUES ($1,$2,'import','student')`,
        [id, tenant]
      );
    for (const [id, tenant, invigilator] of [
      [slotSingle, single, null],
      [slotStaff, multi, staff],
      [slotMulti, multi, null],
    ])
      await db.query(
        `INSERT INTO public.exam_timetable_slots(id,tenant_id,invigilator_id)
        VALUES ($1,$2,$3)`,
        [id, tenant, invigilator]
      );

    await t.test('ambiguous and missing-school rows abort atomically with counts', async () => {
      await assert.rejects(db.query(source(migration)), {
        message: 'Unresolved leaf scope: batch_operations=2, exam_timetable_slots=1',
      });
      await db.query('ROLLBACK');
      const { rows } = await db.query(
        `SELECT organization_id FROM public.batch_operations
        WHERE id = ANY($1::uuid[])`,
        [[batchSingle, batchMulti, batchEmpty]]
      );
      assert.equal(rows.length, 3);
      assert.ok(
        rows.every((row) => row.organization_id === null),
        'no partial backfill'
      );
      console.log('LEAF_UNRESOLVED counted=3 rows_preserved=3 atomic_rollback=true rc=0');
    });
    // Fixture repair names the known school explicitly; never chooses an arbitrary leaf.
    await db.query('UPDATE public.batch_operations SET organization_id=$1 WHERE id=$2', [
      b,
      batchMulti,
    ]);
    const missingSchool = randomUUID();
    await db.query(
      `WITH org AS (
      INSERT INTO public.organizations(id,tenant_id,name,type)
        VALUES ($1,$2,'Repaired fixture','school') RETURNING id
      ) INSERT INTO public.schools(tenant_id,organization_id,name) SELECT $2,id,'Repaired fixture' FROM org`,
      [missingSchool, empty]
    );
    await db.query('UPDATE public.exam_timetable_slots SET organization_id=$1 WHERE id=$2', [
      a,
      slotMulti,
    ]);
    await replay(db, [migration]);
    await verifyLedger(db, [...before, migration]);
    await replay(db, after);
    await verifyLedger(db, files);
    console.log(`LEAF_LATER_MIGRATIONS applied=${after.length} rc=0`);

    await t.test('single leaves and scoped invigilator resolve deterministically', async () => {
      for (const [table, id, expected] of [
        ['batch_operations', batchSingle, school],
        ['batch_operations', batchMulti, b],
        ['batch_operations', batchEmpty, missingSchool],
        ['exam_timetable_slots', slotSingle, school],
        ['exam_timetable_slots', slotStaff, b],
        ['exam_timetable_slots', slotMulti, a],
      ]) {
        const { rows } = await db.query(`SELECT organization_id FROM public.${table} WHERE id=$1`, [
          id,
        ]);
        assert.equal(rows[0].organization_id, expected);
      }
      console.log(
        'LEAF_BACKFILL single_school=true invigilator_school=true existing_scope_preserved=true rc=0'
      );
    });
    await t.test('both leaf columns reject new NULL rows at the database boundary', async () => {
      await assert.rejects(
        db.query(
          `INSERT INTO public.batch_operations
        (tenant_id,organization_id,operation_type,entity_type) VALUES ($1,NULL,'import','student')`,
          [single]
        ),
        { code: '23502', column: 'organization_id' }
      );
      await assert.rejects(
        db.query(
          `INSERT INTO public.exam_timetable_slots
        (tenant_id,organization_id) VALUES ($1,NULL)`,
          [single]
        ),
        { code: '23502', column: 'organization_id' }
      );
      console.log('LEAF_NULL_INSERT batch_operations=23502 exam_timetable_slots=23502 rc=0');
    });
    await prismaComparison(db);
  } finally {
    if (db) await db.end();
    if (owned) {
      docker('stop', name);
      console.log(`LEAF_POSTGRES_REMOVED ${name}`);
    }
  }
});
