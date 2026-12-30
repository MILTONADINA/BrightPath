import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { replayChain } from '../../../scripts/lib/pglite-whole-chain-replay.mjs';
import { replayedCensus } from '../../../scripts/lib/preflight-g3-4-census.mjs';
import { replayPostgresChain } from '../../../scripts/lib/preflight-g3-4-postgres.mjs';

const quote = (s) => '"' + s.replaceAll('"', '""') + '"';
const DENIED = '42501';
const UNIQUE_VIOLATION = '23505';
const ROLES = ['authenticated', 'anon'];

async function seed(db) {
  const tenants = [randomUUID(), randomUUID()];
  const schools = tenants.map(() => [randomUUID(), randomUUID()]);
  for (const [i, tenant] of tenants.entries()) {
    await db.query(
      `INSERT INTO public.tenants (id,name,type,slug,country_code) VALUES ($1,'RLS fixture','school',$1::uuid::text,'KE')`,
      [tenant]
    );
    for (const school of schools[i]) {
      await db.transaction(async (tx) => {
        await tx.query(
          `INSERT INTO public.organizations (id,tenant_id,name,type,is_active) VALUES ($1,$2,'RLS school','school',true)`,
          [school, tenant]
        );
        await tx.query(
          `INSERT INTO public.schools (tenant_id,organization_id,name,type,level) VALUES ($1,$2,'RLS school','k12','secondary')`,
          [tenant, school]
        );
      });
    }
  }
  assert.equal(
    (
      await db.query(
        'SELECT count(*)::int AS n FROM public.organizations WHERE tenant_id = ANY($1::uuid[])',
        [tenants]
      )
    ).rows[0].n,
    4
  );
  return { tenants, schools, actor: randomUUID() };
}

// Four fixture scopes: tenant 0 / schools 0 and 1, tenant 1 / schools 0 and 1.
const fixtureScopes = (f) =>
  f.tenants.flatMap((tenant, t) => f.schools[t].map((school) => ({ tenant, school })));

// Columns the test must supply: scope columns plus NOT NULL columns with no default.
async function requiredColumns(db, table) {
  return (
    await db.query(
      `SELECT column_name, data_type, udt_name FROM information_schema.columns
        WHERE table_schema='public' AND table_name=$1
          AND (column_name IN ('tenant_id','organization_id','school_id')
               OR (is_nullable='NO' AND column_default IS NULL
                   AND is_generated='NEVER' AND is_identity='NO'))
        ORDER BY ordinal_position`,
      [table]
    )
  ).rows;
}

async function valueFor(db, table, col, scope, index) {
  if (col.column_name === 'tenant_id') return scope.tenant;
  if (col.column_name === 'organization_id' || col.column_name === 'school_id') return scope.school;
  if (col.data_type === 'USER-DEFINED') {
    const labels = await db.query(
      `SELECT e.enumlabel FROM pg_enum e JOIN pg_type t ON t.oid = e.enumtypid
        WHERE t.typname = $1 ORDER BY e.enumsortorder LIMIT 1`,
      [col.udt_name]
    );
    assert.equal(labels.rows.length, 1, `${table}.${col.column_name}: no enum label`);
    return labels.rows[0].enumlabel;
  }
  const type = col.udt_name;
  if (type === 'uuid') return randomUUID();
  // Short distinct tokens: text columns may be length-limited (varchar(20)).
  if (['text', 'varchar', 'bpchar', 'citext', 'name'].includes(type)) return String(index + 1);
  if (['int2', 'int4', 'int8', 'numeric', 'float4', 'float8'].includes(type))
    return String(index + 1);
  if (type === 'bool') return false;
  if (type === 'timestamptz' || type === 'timestamp') return '2026-01-01T00:00:00Z';
  if (type === 'tstzrange') {
    const start = new Date(Date.UTC(2026, 0, 1, index)).toISOString();
    const end = new Date(Date.UTC(2026, 0, 1, index + 1)).toISOString();
    return `["${start}","${end}")`;
  }
  if (type === 'date') return '2026-01-01';
  if (type === 'time') return '00:00:00';
  if (type === 'jsonb' || type === 'json') return '{}';
  if (type === 'bytea') return '\\x00';
  if (type === 'interval') return '0 seconds';
  if (type === 'inet') return '127.0.0.1';
  if (type.startsWith('_')) return '{}';
  throw new Error(`${table}.${col.column_name}: unsupported type ${type}`);
}

// Builds one INSERT for a scope. The seed runs it as superuser with FK
// triggers off; the cross-tenant write probe reuses it as the browser role.
async function rowInsert(db, table, scope, index) {
  const cols = await requiredColumns(db, table);
  const names = [];
  const values = [];
  for (const col of cols) {
    names.push(col.column_name);
    values.push(await valueFor(db, table, col, scope, index));
  }
  const placeholders = values.map((_, i) => `$${i + 1}`).join(',');
  const sql =
    names.length === 0
      ? `INSERT INTO public.${quote(table)} DEFAULT VALUES`
      : `INSERT INTO public.${quote(table)} (${names.map(quote).join(',')}) VALUES (${placeholders})`;
  return { sql, values };
}

// Returns the scopes actually inserted. A unique-key collision (23505) means the
// key is already held by another fixture or by seed(); that scope is skipped.
// Any other error is a real failure.
async function seedRows(db, table, f) {
  const seeded = [];
  for (const [index, scope] of fixtureScopes(f).entries()) {
    const { sql, values } = await rowInsert(db, table, scope, index);
    await db.exec('SAVEPOINT g34_seed');
    try {
      await db.query(sql, values);
      await db.exec('RELEASE SAVEPOINT g34_seed');
      seeded.push(scope);
    } catch (error) {
      await db.exec('ROLLBACK TO SAVEPOINT g34_seed');
      await db.exec('RELEASE SAVEPOINT g34_seed');
      if (error.code !== UNIQUE_VIOLATION) throw error;
    }
  }
  return seeded;
}

// Non-vacuity, checked as superuser before any role switch: the table holds
// fixture rows; when it carries tenant_id, both tenants have one; when it
// carries a school column, both schools of both tenants have one.
async function assertFixtureRows(db, table, f) {
  const name = `public.${quote(table)}`;
  const total = (await db.query(`SELECT count(*)::int AS n FROM ${name}`)).rows[0].n;
  assert.ok(total > 0, `${table}: no fixture rows`);
  const columns = (await requiredColumns(db, table)).map((c) => c.column_name);
  if (columns.includes('tenant_id')) {
    const { rows } = await db.query(
      `SELECT tenant_id::text AS k FROM ${name} WHERE tenant_id::text = ANY($1::text[]) GROUP BY tenant_id`,
      [f.tenants]
    );
    assert.equal(rows.length, f.tenants.length, `${table}: fixture rows missing for a tenant`);
  }
  const schoolColumn = ['organization_id', 'school_id'].find((c) => columns.includes(c));
  if (schoolColumn) {
    const schools = f.schools.flat();
    const col = quote(schoolColumn);
    const { rows } = await db.query(
      `SELECT ${col}::text AS k FROM ${name} WHERE ${col}::text = ANY($1::text[]) GROUP BY ${col}`,
      [schools]
    );
    assert.equal(rows.length, schools.length, `${table}: fixture rows missing for a school`);
  }
}

// SQLSTATE 42501 is the only accepted refusal; savepoints keep the outer
// transaction usable after each expected refusal.
async function denied(db, sql, params, label) {
  await db.exec('SAVEPOINT g34_denied');
  try {
    await assert.rejects(db.query(sql, params), { code: DENIED }, label);
  } finally {
    await db.exec('ROLLBACK TO SAVEPOINT g34_denied');
    await db.exec('RELEASE SAVEPOINT g34_denied');
  }
}

async function asRole(db, role, f, action) {
  const claims = {
    sub: f.actor,
    role,
    tenant_id: f.tenants[0],
    organization_id: f.schools[0][0],
    school_id: f.schools[0][0],
    app_metadata: { tenant_id: f.tenants[0] },
  };
  await db.query(
    `SELECT set_config('request.jwt.claims',$1,false), set_config('request.jwt.claim.sub',$2,false), set_config('request.jwt.claim.role',$3,false)`,
    [JSON.stringify(claims), f.actor, role]
  );
  await db.exec('SAVEPOINT g34_role');
  await db.exec(`SET ROLE ${role}`);
  try {
    const { rows } = await db.query(
      'SELECT current_user AS name, rolsuper, rolbypassrls FROM pg_roles WHERE rolname=current_user'
    );
    assert.deepEqual(rows, [{ name: role, rolsuper: false, rolbypassrls: false }]);
    await action();
  } finally {
    // Recover an aborted SQL probe without masking its original error at RESET.
    await db.exec('ROLLBACK TO SAVEPOINT g34_role');
    await db.exec('RELEASE SAVEPOINT g34_role');
    await db.exec('RESET ROLE');
  }
}

async function prove(db, row, f) {
  const table = `public.${quote(row.table)}`;
  const tableOid = (await db.query('SELECT $1::regclass::oid AS oid', [table])).rows[0].oid;
  assert.equal(row.rls, true, `${row.table}: RLS disabled`);
  assert.equal(
    (await db.query(`SELECT relrowsecurity FROM pg_class WHERE oid=$1::regclass`, [table])).rows[0]
      .relrowsecurity,
    true,
    `${row.table}: live RLS disabled`
  );
  // No public/browser ACL is intentional: these are backend-mediated tables,
  // not tenant-readable browser tables. Missing policies mean default deny.
  assert.deepEqual(
    row.grants.filter((g) => g.grantee !== 'service_role'),
    [],
    `${row.table}: client grant`
  );
  for (const p of row.policies) {
    if (p.roles === '{service_role}') continue;
    assert.equal(p.qual, 'false', `${row.table}: permissive read predicate`);
    assert.equal(p.with_check, 'false', `${row.table}: permissive write predicate`);
  }
  const col = row.tenantColumn ? 'tenant_id' : 'id';
  const columns = (
    await db.query(
      `SELECT attname FROM pg_attribute WHERE attrelid=$1::regclass AND attnum>0 AND NOT attisdropped ORDER BY attnum`,
      [table]
    )
  ).rows;
  const update = columns.find((c) => c.attname === col)?.attname ?? columns[0].attname;
  // One rolled-back transaction: fixture rows, grants and role switches never
  // persist past this table's proof.
  await db.exec('BEGIN');
  try {
    // Fixture rows need NOT NULL and uniqueness, not each domain CHECK. Domain
    // CHECKs are dropped only inside this rolled-back transaction; the RLS and
    // ACL assertions below do not depend on them.
    const checks = await db.query(
      `SELECT conname FROM pg_constraint WHERE conrelid=$1::regclass AND contype='c' ORDER BY conname`,
      [table]
    );
    for (const c of checks.rows)
      await db.exec(`ALTER TABLE ${table} DROP CONSTRAINT ${quote(c.conname)}`);
    await db.exec('SET LOCAL session_replication_role = replica');
    await seedRows(db, row.table, f);
    await db.exec('SET LOCAL session_replication_role = origin');
    await assertFixtureRows(db, row.table, f);

    // ACL containment: without grants, browser roles are refused at SQLSTATE 42501.
    for (const role of ROLES) {
      await asRole(db, role, f, async () => {
        // A schema-level refusal must not mask an unexpected table grant.
        for (const privilege of ['SELECT', 'INSERT', 'UPDATE', 'DELETE']) {
          const result = await db.query(
            'SELECT has_table_privilege(current_user, $1::oid, $2::text) AS allowed',
            [tableOid, privilege]
          );
          assert.equal(
            result.rows[0].allowed,
            false,
            `${row.table}: ${role}: live ${privilege} grant`
          );
        }
        for (const sql of [
          `SELECT * FROM ${table}`,
          `INSERT INTO ${table} DEFAULT VALUES`,
          `UPDATE ${table} SET ${quote(update)}=${quote(update)}`,
          `DELETE FROM ${table}`,
        ]) {
          await denied(db, sql, [], `${row.table}: ${role}: ${sql}`);
        }
      });
    }

    // RLS isolation: grant the privileges inside this transaction only, so an
    // empty result or refused write can only come from RLS. Seeded rows of both
    // tenants and both schools exist, so an empty result is not vacuous. User
    // triggers are disabled for this phase only: a BEFORE trigger can refuse a
    // write before WITH CHECK runs, and that would not test RLS.
    await db.exec('SET LOCAL session_replication_role = replica');
    await db.exec('GRANT USAGE ON SCHEMA public TO authenticated, anon');
    await db.exec(`GRANT SELECT, INSERT, UPDATE, DELETE ON ${table} TO authenticated, anon`);

    const forbiddenScopes = [
      { tenant: f.tenants[0], school: f.schools[0][1] },
      ...fixtureScopes(f).filter((s) => s.tenant !== f.tenants[0]),
    ];
    for (const role of ROLES) {
      await asRole(db, role, f, async () => {
        assert.deepEqual(
          (await db.query(`SELECT * FROM ${table}`)).rows,
          [],
          `${row.table}: ${role} read rows`
        );
        assert.equal(
          (await db.query(`UPDATE ${table} SET ${quote(update)}=${quote(update)}`)).affectedRows,
          0,
          `${row.table}: ${role} updated rows`
        );
        assert.equal(
          (await db.query(`DELETE FROM ${table}`)).affectedRows,
          0,
          `${row.table}: ${role} deleted rows`
        );
        // Sibling-school and other-tenant writes must both hit WITH CHECK.
        for (const scope of forbiddenScopes) {
          const { sql, values } = await rowInsert(db, row.table, scope, 0);
          await denied(db, sql, values, `${row.table}: ${role}: forbidden-scope insert`);
        }
      });
    }
  } finally {
    await db.exec('ROLLBACK');
  }
}

export async function domainProof(t, domain) {
  const realPostgres = Boolean(process.env.G34_POSTGRES_URL || process.env.G34_POSTGRES_CONTAINER);
  const replay = realPostgres ? replayPostgresChain : replayChain;
  const { db, files, failures } = await replay(fileURLToPath(new URL('..', import.meta.url)));
  const engine = realPostgres ? db.engine : 'pglite';
  try {
    assert.ok(files.length >= 705, `whole-chain migration floor: ${files.length}`);
    assert.deepEqual(failures, []);
    const census = await replayedCensus(db);

    // 135 = 133 + item 20's identity.invitation.reissue and identity.recovery_link.issue (batch 75, BP-INVITATION-REISSUE-001,
    // BP-IDENTITY-RECOVERY-ASSIST-001). An added catalogued operation must move this pin deliberately.
    // 136 = 135 + asset.alert.list (item 39's scoped, advisory-only stores read).
    // 146 = 136 + the ten scheduler.* SCHEDULED_JOB entries of the scheduled control plane (INV-AUTHZ-156).
    // 148 = 146 + OWNER-INVITE-002 platform invitation and A5 setup; no proof floor is reduced.
    // Combined SEC-090/092 landing: measured 149 = 148 + security.lockouts.read, no new tables.
    // 155 (measured) = 150 + Amendment 7 cohort change + standalone academic.year.create + SEC-127 factors, enroll
    // and replace; the newly mapped learner operation reaches its existing replay table below.
    // 169 (measured) = 157 + batch 81 wave 3's twelve catalogued operations: the six attendance
    // session/policy/commit reads, enrolment.prerequisite.authorize with prerequisite-policy draft/publish,
    // and publication.grade decide/draft.save/publish; no proof floor is reduced.
    // 175 measured by catalogue-owner-pass2-measure-20261222.mjs:
    // 170 + two own-session reads, tenant restrict/lift and journey signal read.
    // Integration round 4: 176 measured by b84-integration-repairs-r4-measure-20261222.mjs,
    // adding only publication.policy.current.read; table pins await canonical inventory refresh.
    // 179 = 176 + the three DISABLED notification.inbox.* routes (measured by
    // scripts/lib/preflight-g3-4-census.mjs; the reached table count is unchanged).
    // Joined with the three approver naming routes: 182 (measured on the joined tree).
    // Capability grant issue and withdraw (pull request 1003): 184 (measured on the joined tree).
    // 189 = 179 (approver naming) + the school capability grant routes' two + wiring wave a2's eight, all disabled;
    // 203 = 189 + wiring wave a1's fourteen; 345 tables measured by preflight-g3-4-census.mjs --write.
    // Wave c1 adds its sixteen operations and seven tables on top (measured).
    // 190 (written by the same generator) = 189 + timetable.assignable_teacher.list.
    // 191 = 189 + the two "hire an existing member" operations (BM-070).
    // 333 tables measured by preflight-g3-4-census.mjs --write.
    // Integration 3 with pull request 983: 198 operations and 338 tables, both measured by --write.
    assert.equal(census.operations.length, 251);
    // asset.alert.list adds stock_movements to the conservative import-closure census.
    // 302 = 238 + the tables reached by the ten scheduler.* entries' import closure (INV-AUTHZ-156).
    // 303 = 302 + control_plane_pending_elevations (PR #911, ADR-007 A4 sections 6-7): its Prisma model makes the
    // release-control and provisioning import closure reach it; identity-platform domain, RLS on, deny-direct policy.

    // 304 = 303 + existing learner_onboard_intents, newly reached by learner.onboard.create:
    // learner-onboard.controller -> learner-onboard.service -> learner-onboard.helper (replay)
    // and learner-onboard-write.helper (commit); no new schema or weaker proof floor.
    // Measured coverage count (not a debt ceiling): 316, from
    // docs/evidence/b85-four-reds/measure.mjs. Relative to 2259dfdf57's 307,
    // 86ec3c0dc9 reaches stock_reservations and f72f82cb42's own-session and
    // journey-signal bindings reach eight existing tables; see measure.log.
    // Wave c1 adds its sixteen operations and seven tables on top (measured).
    // Integration 6 on dev 0359a2d4a9: the writer measures 224/379; dev alone measures 374 tables
    // against its recorded 373, so the sides add up to 379 (367 + 374 - 362).
    // Integration 5 side: 319 = 318 + access_write_fences, counted by the closure since train 10
    // (dev b1381a0371; not at c898248525). Ledger BM-153: supervisor ruling 2026-12-23, owner
    // confirms before main. Review file: merge-receipts/verifier-inbox-pins-811e048e38.json.
    // Integration merge with dev: measured by censusSources() on the merged tree.
    assert.equal(census.tables.length, 387);

    const rows = census.tables.filter((r) => r.domain === domain);
    assert.ok(rows.length > 0);
    const publicTables = (
      await db.query(
        "SELECT count(*)::int AS n FROM information_schema.tables WHERE table_schema='public' AND table_type='BASE TABLE'"
      )
    ).rows[0].n;
    console.log(
      `G3.4 census: operations=${census.operations.length} tables=${census.tables.length} public_tables=${publicTables} policy_absent=${census.tables.filter((r) => r.policies.length === 0).length}`
    );
    const f = await seed(db);

    const provedTables = new Set();
    for (const row of rows) {
      await t.test(
        `G3.4 ${row.table}: authenticated/anon CRUD denied; independent RLS default-deny`,
        async () => {
          await prove(db, row, f);
          provedTables.add(row.table);
        }
      );
    }
    // Classify every operation by its conservative import-closure table set.
    // Each domain must have executed the ACL and independent RLS proof for
    // EVERY table it owns in that set; catalogue growth cannot be exempted.
    const operations = [];
    for (const operation of census.operations) {
      const linked = census.tables.filter((row) =>
        row.references.some((ref) => ref.operations.includes(operation.id))
      );
      // Stateless operations (for example version-policy lookup) have no
      // database tables. Their source closure still must contain the root;
      // every database-consuming operation is covered by the loop below.
      assert.ok(operation.sources.includes(operation.root), `${operation.id}: missing source root`);
      for (const row of linked)
        assert.ok(['academic', 'finance', 'identity-platform'].includes(row.domain), `${row.table}: unclassified domain`);
      const owned = linked.filter((row) => row.domain === domain);
      for (const row of owned)
        assert.ok(provedTables.has(row.table), `${operation.id}: unproved ${row.table}`);
      if (owned.length > 0) operations.push(operation.id);
    }
    console.log(`G3.4 operation coverage: domain=${domain} operations=${operations.length} proved_tables=${provedTables.size}`);
    console.log(
      `G3.4 ${domain}: engine=${engine} migrations=${files.length} replay_failures=${failures.length} tables=${rows.length}`
    );
    return { engine, tables: rows.length, operations };
  } finally {
    await db.close();
  }
}