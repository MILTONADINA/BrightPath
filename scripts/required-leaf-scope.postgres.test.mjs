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

test('FR-014 migration resolves only own leaves, archives unknowns and refuses NULL inserts', async (t) => {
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

    const batchStarter = randomUUID(),
      batchKnown = randomUUID(),
      slotKnown = randomUUID();
    await db.query(
      `INSERT INTO public.batch_operations
      (id,tenant_id,organization_id,started_by,operation_type,entity_type)
      VALUES ($1,$2,NULL,$3,'import','student'), ($4,$2,$5,$3,'import','student')`,
      [batchStarter, multi, user, batchKnown, a]
    );
    await db.query(
      `INSERT INTO public.exam_timetable_slots(id,tenant_id,organization_id,invigilator_id)
      VALUES ($1,$2,$3,$4)`,
      [slotKnown, multi, a, staff]
    );
    const slotEmpty = randomUUID(),
      slotForeign = randomUUID();
    await db.query(
      `INSERT INTO public.exam_timetable_slots(id,tenant_id,invigilator_id)
      VALUES ($1,$2,NULL), ($3,$2,$4)`,
      [slotEmpty, empty, slotForeign, staff]
    );
    // Non-default payloads prove a move preserves data, not merely identities.
    await db.query(
      `UPDATE public.batch_operations SET status='failed',total_records=19,
      processed_records=3,failed_records=2,error_details='[{"detail":"legacy proof"}]',
      started_at='2026-01-02T03:04:05Z',completed_at='2026-01-02T04:05:06Z',
      created_at='2026-01-01T01:02:03Z',updated_at='2026-01-02T05:06:07Z'
      WHERE id=$1`,
      [batchMulti]
    );
    await db.query(
      `UPDATE public.exam_timetable_slots SET venue='Legacy venue',exam_date='2026-01-02',
      start_time='09:12:34.123456',end_time='11:12:34.654321',
      deleted_at='2026-01-03T01:02:03.123456Z',created_at='2026-01-01T01:02:03.234567Z',
      updated_at='2026-01-02T01:02:03.345678Z' WHERE id=$1`,
      [slotMulti]
    );
    const originalRows = async (table) =>
      (await db.query(`SELECT to_jsonb(s) AS row FROM public.${table} s ORDER BY id`)).rows.map(
        (r) => r.row
      );
    const originals = new Map();
    for (const table of ['batch_operations', 'exam_timetable_slots'])
      originals.set(table, await originalRows(table));

    await t.test('interrupted move rolls back every backfill, archive and constraint', async () => {
      await db.query(source(migration).replace(/COMMIT;\s*$/, ''));
      const observer = await connect(url);
      try {
        for (const table of originals.keys()) {
          assert.equal(
            (
              await observer.query('SELECT to_regclass($1) AS name', [
                `public.${table}_unscoped_legacy`,
              ])
            ).rows[0].name,
            null
          );
          assert.equal(
            (
              await observer.query(
                `SELECT count(*) AS n FROM pg_locks
            WHERE relation=$1::regclass AND mode='AccessExclusiveLock' AND granted`,
                [`public.${table}`]
              )
            ).rows[0].n,
            '1'
          );
        }
      } finally {
        await db.query('ROLLBACK');
        await observer.end();
      }
      for (const table of originals.keys())
        assert.deepEqual(await originalRows(table), originals.get(table));
      console.log('LEAF_INTERRUPTED original_rows=true archive_and_constraint_rollback=true rc=0');
    });

    await t.test(
      'a swallowed archive insert trips the per-tenant conservation fence atomically',
      async () => {
        // A replacer function, not a string: in a replacement string `$$` collapses to `$`.
        const sabotaged = source(migration).replace(
          'DO $$',
          () => `
        CREATE FUNCTION public.bp_leaf_archive_swallow() RETURNS trigger LANGUAGE plpgsql AS $swallow$
          BEGIN RETURN NULL; END; $swallow$;
        CREATE TRIGGER swallow BEFORE INSERT ON public.batch_operations_unscoped_legacy
          FOR EACH ROW EXECUTE FUNCTION public.bp_leaf_archive_swallow();
        DO $$`
        );
        await assert.rejects(db.query(sabotaged), /Legacy leaf archive count mismatch: before=/);
        await db.query('ROLLBACK');
        for (const table of originals.keys()) {
          assert.deepEqual(await originalRows(table), originals.get(table));
          assert.equal(
            (await db.query('SELECT to_regclass($1) AS name', [`public.${table}_unscoped_legacy`]))
              .rows[0].name,
            null
          );
        }
        console.log('LEAF_COUNT_FENCE swallowed_insert=refused original_rows=true rc=0');
      }
    );

    await replay(db, [migration]);
    await verifyLedger(db, [...before, migration]);
    await replay(db, after);
    await verifyLedger(db, files);
    console.log(`LEAF_LATER_MIGRATIONS applied=${after.length} rc=0`);

    await t.test(
      'ambiguous and missing-school rows are archived atomically with counts and reasons, nothing guessed',
      async () => {
        for (const [table, expected] of [
          [
            'batch_operations',
            [
              [batchMulti, 'no_starter'],
              [batchEmpty, 'no_starter'],
            ],
          ],
          [
            'exam_timetable_slots',
            [
              [slotMulti, 'ambiguous_multi_school'],
              [slotEmpty, 'no_school'],
              [slotForeign, 'invigilator_outside_tenant'],
            ],
          ],
        ]) {
          const archived = (
            await db.query(`SELECT to_jsonb(s) - 'archived_at' - 'archive_reason' AS row,
          archive_reason, archived_at FROM public.${table}_unscoped_legacy s ORDER BY id`)
          ).rows;
          assert.equal(archived.length, expected.length);
          for (const [id, reason] of expected) {
            const row = archived.find((r) => r.row.id === id);
            assert.ok(row, `${id} was archived, not guessed or erased`);
            assert.deepEqual(
              row.row,
              originals.get(table).find((r) => r.id === id)
            );
            assert.equal(row.archive_reason, reason);
            assert.ok(row.archived_at instanceof Date);
          }
          const current = await originalRows(table);
          assert.deepEqual(
            current.map((r) => r.id).sort(),
            originals
              .get(table)
              .filter((r) => !expected.some(([id]) => id === r.id))
              .map((r) => r.id)
              .sort()
          );
          for (const tenant of [single, multi, empty]) {
            assert.equal(
              current.filter((r) => r.tenant_id === tenant).length +
                archived.filter((r) => r.row.tenant_id === tenant).length,
              originals.get(table).filter((r) => r.tenant_id === tenant).length
            );
          }
        }
        console.log(
          'LEAF_ARCHIVE original=11 source=6 archived=5 per_tenant_conserved=true original_values=true reasons=true rc=0'
        );
      }
    );

    await t.test('single leaves and scoped invigilator resolve deterministically', async () => {
      for (const [table, id, expected] of [
        ['batch_operations', batchSingle, school],
        ['batch_operations', batchStarter, b],
        ['batch_operations', batchKnown, a],
        ['exam_timetable_slots', slotSingle, school],
        ['exam_timetable_slots', slotStaff, b],
        ['exam_timetable_slots', slotKnown, a],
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

    await t.test(
      'archives have forced RLS, no client policy or privilege, and service-role-only reads',
      async () => {
        for (const table of originals.keys()) {
          const archive = `${table}_unscoped_legacy`;
          const {
            rows: [security],
          } = await db.query(
            `SELECT relrowsecurity,relforcerowsecurity FROM pg_class WHERE oid=$1::regclass`,
            [`public.${archive}`]
          );
          assert.deepEqual(security, { relrowsecurity: true, relforcerowsecurity: true });
          const { rows: policies } = await db.query(
            `SELECT to_json(roles) AS roles FROM pg_policies WHERE schemaname='public' AND tablename=$1`,
            [archive]
          );
          assert.deepEqual(
            policies.map((p) => p.roles),
            [['service_role']]
          );
          for (const role of ['anon', 'authenticated']) {
            for (const privilege of [
              'SELECT',
              'INSERT',
              'UPDATE',
              'DELETE',
              'TRUNCATE',
              'REFERENCES',
              'TRIGGER',
            ]) {
              assert.equal(
                (
                  await db.query('SELECT has_table_privilege($1,$2,$3) AS allowed', [
                    role,
                    `public.${archive}`,
                    privilege,
                  ])
                ).rows[0].allowed,
                false
              );
            }
            await db.query(`SET ROLE ${role}`);
            try {
              await assert.rejects(db.query(`SELECT * FROM public.${archive}`), { code: '42501' });
            } finally {
              await db.query('RESET ROLE');
            }
          }
          await db.query('SET ROLE service_role');
          try {
            assert.ok((await db.query(`SELECT * FROM public.${archive}`)).rows.length > 0);
            await assert.rejects(db.query(`DELETE FROM public.${archive}`), { code: '42501' });
          } finally {
            await db.query('RESET ROLE');
          }
        }
        console.log(
          'LEAF_ARCHIVE_SECURITY forced_rls=true client_privileges=none policies=service_role_only rc=0'
        );
      }
    );

    await t.test(
      'retry preserves source, archive values, counts and archived_at exactly',
      async () => {
        const snapshots = new Map();
        for (const table of originals.keys()) {
          snapshots.set(table, await originalRows(table));
          snapshots.set(`${table}_unscoped_legacy`, await originalRows(`${table}_unscoped_legacy`));
        }
        await db.query(source(migration));
        for (const [table, rows] of snapshots) assert.deepEqual(await originalRows(table), rows);
        await verifyLedger(db, files);
        console.log('LEAF_ARCHIVE_RETRY exact_values=true duplicate_rows=0 rc=0');
      }
    );
    await prismaComparison(db);
  } finally {
    if (db) await db.end();
    if (owned) {
      docker('stop', name);
      console.log(`LEAF_POSTGRES_REMOVED ${name}`);
    }
  }
});
