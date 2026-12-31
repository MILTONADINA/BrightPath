// Host-side whole-chain proof. No network/socket, deployed database or migration apply.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { EventEmitter } from 'node:events';
import { fileURLToPath } from 'node:url';
import { replayChain } from '../../scripts/lib/pglite-whole-chain-replay.mjs';

const backend = new URL('../../backend/', import.meta.url);
const require = createRequire(new URL('package.json', backend));
const compiler = require('ts-node').register({ transpileOnly: true, project: fileURLToPath(new URL('tsconfig.json', backend)) });
const { PrismaClient } = require('@prisma/client');
const { PrismaPg } = require('@prisma/adapter-pg');
const { Pool } = require('pg');

export async function harness() {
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
const tenantId = '11111111-1111-4111-8111-111111111111';
const organizationId = '22222222-2222-4222-8222-222222222222';
const otherSchool = '22222222-2222-4222-8222-222222222223';
const otherTenant = '11111111-1111-4111-8111-111111111112';
const actor = '88888888-8888-4888-8888-888888888888';
const batch = '33333333-3333-4333-8333-333333333333';
const sessionId = '44444444-4444-4444-8444-444444444444';
const scope = { tenantId, organizationId };
assert.deepEqual(failures, []);
console.log(`PASS round6 whole-chain replay: migrations=${files.length}; failures=0`);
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

return { db, prisma, pool, sqlLog, require, compiler, scope, actor, offering: offering.id, period: period.id, otherTenant, otherSchool, batch, sessionId };
}
