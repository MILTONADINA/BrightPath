// Host-side whole-chain proof. No network/socket, deployed database or migration apply.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { EventEmitter } from 'node:events';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { replayChain } from '../../scripts/lib/pglite-whole-chain-replay.mjs';

const backend = new URL('../../backend/', import.meta.url);
const require = createRequire(new URL('package.json', backend));
const compiler = require('ts-node').register({ transpileOnly: true, project: fileURLToPath(new URL('tsconfig.json', backend)) });
const { PrismaClient } = require('@prisma/client');
const { PrismaPg } = require('@prisma/adapter-pg');
const { Pool } = require('pg');
const sourcePath = fileURLToPath(new URL('src/tertiary-attendance/tertiary-attendance-prisma-history.helper.ts', backend));
const mutation = process.env.TERTIARY_HISTORY_MUTATION;
const mutations = {
  scope: ['organization_id: scope.organizationId,', ''],
  cas: ['where: { ...where, lifecycle_version: expectedPriorVersion },', 'where,'],
  replay: ['row.reason !== next.reason ||', ''],
  audit: ['await auditTertiary(', 'await Promise.resolve('],
  timezone: ["await tx.$executeRaw(Prisma.sql`SET LOCAL TIME ZONE 'UTC'`);", 'await Promise.resolve(0);'],
  reason: ['!next.reason?.trim() ||', ''],
};
let implementation;
if (mutation) {
  assert.ok(Object.hasOwn(mutations, mutation), 'unknown mutation');
  const [from, to] = mutations[mutation];
  const source = readFileSync(sourcePath, 'utf8');
  assert.ok(source.includes(from), 'mutation target must exist');
  const { Module } = require('node:module');
  const compiled = new Module(sourcePath);
  compiled.filename = sourcePath;
  compiled.paths = Module._nodeModulePaths(fileURLToPath(new URL('src/tertiary-attendance/', backend)));
  compiled._compile(compiler.compile(source.replace(from, to), sourcePath), sourcePath);
  implementation = compiled.exports;
  console.log(`MUTATION history ${mutation}: production helper changed only in process memory`);
} else {
  implementation = require(sourcePath);
}
const { PrismaTertiaryAttendanceHistory } = implementation;
const { db, files, failures } = await replayChain(fileURLToPath(new URL('../../supabase/migrations/', import.meta.url)));
const pool = new Pool();
// Prisma still generates/decodes every SQL query through its real pg adapter.
// Only pg's transport is replaced by in-process PostgreSQL, preserving transactions.
let gate = Promise.resolve();
async function acquire() {
  const prior = gate;
  let unlock;
  gate = new Promise(resolve => { unlock = resolve; });
  await prior;
  return unlock;
}
const sqlLog = [];
async function execute(config) {
  assert.equal(typeof config.text, 'string');
  sqlLog.push(config.text);
  const result = await db.query(config.text, config.values ?? []);
  return {
    fields: result.fields, rowCount: result.affectedRows,
    rows: result.rows.map(row => result.fields.map(field => {
      const value = row[field.name];
      if (value instanceof Date) return value.toISOString();
      if (value !== null && (field.dataTypeID === 114 || field.dataTypeID === 3802)) return JSON.stringify(value);
      return value;
    })),
  };
}
pool.query = async config => {
  const release = await acquire();
  try { return await execute(config); } finally { release(); }
};
pool.connect = async () => {
  const release = await acquire();
  return Object.assign(new EventEmitter(), { query: execute, release });
};
const prisma = new PrismaClient({ adapter: new PrismaPg(pool) });
const store = new PrismaTertiaryAttendanceHistory(prisma);
const tenantId = '11111111-1111-4111-8111-111111111111';
const organizationId = '22222222-2222-4222-8222-222222222222';
const otherSchool = '22222222-2222-4222-8222-222222222223';
const otherTenant = '11111111-1111-4111-8111-111111111112';
const actor = '88888888-8888-4888-8888-888888888888';
const batch = '33333333-3333-4333-8333-333333333333';
const sessionId = '44444444-4444-4444-8444-444444444444';
const scope = { tenantId, organizationId };
try {
  assert.deepEqual(failures, []);
  console.log(`PASS history whole-chain replay: migrations=${files.length}; failures=0`);
  for (const [id, slug] of [[tenantId, 'history-fixture'], [otherTenant, 'history-other']]) {
    await db.query("INSERT INTO tenants(id,name,type,slug,country_code) VALUES($1,'Fixture','school',$2,'KE')", [id, slug]);
  }
  for (const id of [organizationId, otherSchool]) {
    await db.transaction(async tx => {
      await tx.query("INSERT INTO organizations(id,tenant_id,name,type) VALUES($1,$2,'Fixture','school')", [id, tenantId]);
      await tx.query("INSERT INTO schools(tenant_id,organization_id,name) VALUES($1,$2,'Fixture')", [tenantId, id]);
    });
  }
  await db.query("INSERT INTO users(id,tenant_id,email,first_name,last_name) VALUES($1,$2,'history@example.test','Test','Actor')", [actor, tenantId]);
  const { rows: [course] } = await db.query("INSERT INTO courses(tenant_id,course_code,course_name,credit_hours,level) VALUES($1,'AT-H','History fixture',1,1) RETURNING id", [tenantId]);
  const { rows: [year] } = await db.query("INSERT INTO academic_years(tenant_id,name,start_date,end_date,status) VALUES($1,'2027','2027-01-01','2027-12-31','active') RETURNING id", [tenantId]);
  const { rows: [offering] } = await db.query('INSERT INTO course_offerings(tenant_id,organization_id,course_id,academic_year_id,semester) VALUES($1,$2,$3,$4,1) RETURNING id', [tenantId, organizationId, course.id, year.id]);
  const { rows: [period] } = await db.query(`INSERT INTO tertiary_academic_period_versions
    (tenant_id,organization_id,period_key,version,model,timezone,start_date,end_date,registration_start,registration_end,add_drop_end,exam_start,exam_end,result_publication_date,effective_from,intent_id,actor_id)
    VALUES($1,$2,'2027-S1',1,'semester','Africa/Nairobi','2027-01-01','2027-06-30','2027-01-01','2027-01-15','2027-01-20','2027-06-01','2027-06-20','2027-06-30','2027-01-01','period-history',$3) RETURNING id`, [tenantId, organizationId, actor]);
  await db.exec('SET ROLE service_role');
  await db.query(`INSERT INTO course_session_batches(id,tenant_id,organization_id,offering_id,period_id,timetable_version,idempotency_key,intent_id,payload_digest,created_by,sessions)
    VALUES($1,$2,$3,$4,$5,1,'idem-0001','draft-history','fixture',$6,'[]')`, [batch, tenantId, organizationId, offering.id, period.id, actor]);
  await db.query(`INSERT INTO course_sessions(id,tenant_id,organization_id,batch_id,offering_id,period_id,session_kind,starts_at,ends_at,timezone,calendar_version,session_data,lifecycle_version)
    VALUES($1,$2,$3,$4,$5,$6,'fixture-kind','2027-02-01T08:00:00Z','2027-02-01T09:00:00Z','Africa/Nairobi','1','{}',1)`, [sessionId, tenantId, organizationId, batch, offering.id, period.id]);
  await db.query(`INSERT INTO course_session_versions(tenant_id,organization_id,session_id,version,state,changed_by,changed_at)
    VALUES($1,$2,$3,1,'completed',$4,'2027-02-01T09:00:00Z')`, [tenantId, organizationId, sessionId, actor]);
  const original = await store.sessionHistory(scope, sessionId);
  assert.equal(original.length, 1);
  assert.equal(original[0].state, 'completed');
  for (const foreign of [
    { tenantId: otherTenant, organizationId },
    { tenantId, organizationId: otherSchool },
  ]) {
    assert.deepEqual(await store.sessionHistory(foreign, sessionId), []);
    await assert.rejects(store.appendSessionVersion(foreign, sessionId, {
      sessionId, version: 2, state: 'corrected', supersedesVersion: 1,
      changedBy: actor, reason: 'Foreign correction', changedAtIso: '2027-02-01T10:00:00.000Z',
    }, 1), /Not found/);
  }
  console.log('PASS history scope: both methods refuse foreign tenant and school; no foreign writes');
  const next = { sessionId, version: 2, state: 'corrected', supersedesVersion: 1,
    changedBy: actor, reason: 'Verified correction', changedAtIso: '2027-02-01T10:00:00.000Z' };
  // A deliberate non-UTC database session exposes offset-free pg Date binding.
  await db.exec("SET TIME ZONE 'Africa/Nairobi'");
  assert.deepEqual(await store.appendSessionVersion(scope, sessionId, next, 1), next);
  assert.equal((await db.query("SELECT current_setting('TimeZone') AS timezone")).rows[0].timezone, 'Africa/Nairobi');
  assert.deepEqual(await store.appendSessionVersion(scope, sessionId, next, 1), next);
  const history = await store.sessionHistory(scope, sessionId);
  assert.deepEqual(history, [...original, next]);
  assert.equal((await prisma.course_sessions.findFirst({ where: { tenant_id: tenantId, organization_id: organizationId, id: sessionId } })).lifecycle_version, 2);
  const audits = await prisma.audit_logs.findMany({ where: { tenant_id: tenantId, school_id: organizationId, resource_id: sessionId, action: 'tertiary_attendance.session.corrected' } });
  assert.equal(audits.length, 1);
  assert.equal(audits[0].user_id, actor);
  assert.deepEqual(audits[0].changes, { session_id: sessionId, version: 2, supersedes_version: 1 });
  assert.ok(!JSON.stringify(audits[0].changes).includes(next.reason));
  console.log('PASS history persistence: real Prisma preserves prior version, advances scoped CAS and writes one ids-only canonical audit; replay is unchanged');
  await assert.rejects(store.appendSessionVersion(scope, sessionId, { ...next, reason: 'Different request' }, 1), /Version conflict/);
  await assert.rejects(store.appendSessionVersion(scope, sessionId, { ...next, version: 3, supersedesVersion: 2, reason: ' ' }, 2), /Version conflict/);
  await assert.rejects(store.appendSessionVersion(scope, sessionId, { ...next, version: 4, supersedesVersion: 3 }, 3), /Version conflict/);
  console.log('PASS history refusals: changed replay, blank reason and stale predecessor commit nothing');
  await db.exec(`RESET ROLE;
    CREATE FUNCTION public.history_fixture_refuse_audit() RETURNS trigger LANGUAGE plpgsql AS $$
      BEGIN IF NEW.action='tertiary_attendance.session.corrected' THEN RAISE EXCEPTION 'fixture audit unavailable'; END IF; RETURN NEW; END; $$;
    CREATE TRIGGER history_fixture_audit BEFORE INSERT ON public.audit_logs FOR EACH ROW EXECUTE FUNCTION public.history_fixture_refuse_audit();
    SET ROLE service_role`);
  await assert.rejects(store.appendSessionVersion(scope, sessionId, { ...next, version: 3, supersedesVersion: 2 }, 2), /fixture audit unavailable/);
  assert.deepEqual(await store.sessionHistory(scope, sessionId), history);
  assert.equal((await prisma.course_sessions.findFirst({ where: { tenant_id: tenantId, organization_id: organizationId, id: sessionId } })).lifecycle_version, 2);
  await db.exec('RESET ROLE; DROP TRIGGER history_fixture_audit ON public.audit_logs; SET ROLE service_role');
  console.log('PASS history audit rollback: failed audit rolls back both appended version and CAS head');
  await assert.rejects(db.query('UPDATE course_session_versions SET reason=$1 WHERE tenant_id=$2 AND organization_id=$3 AND session_id=$4', ['rewrite', tenantId, organizationId, sessionId]), /sealed attendance is append-only/);
  const predicates = sqlLog.filter(sql => /(?:SELECT|UPDATE).*"public"\."course_(?:sessions|session_versions)"/s.test(sql));
  assert.ok(predicates.length > 0);
  for (const sql of predicates) {
    const predicate = sql.slice(sql.indexOf('WHERE'));
    assert.match(predicate, /tenant_id/);
    assert.match(predicate, /organization_id/);
  }
  console.log('PASS history Prisma transport: generated reads and CAS carry tenant and school predicates');
  console.log('PASS tertiary attendance history persistence');
} finally {
  await prisma.$disconnect();
  await pool.end();
  await db.close();
}
