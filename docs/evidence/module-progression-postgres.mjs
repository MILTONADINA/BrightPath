// UNRUN J165 two-connection PostgreSQL proof. Requires an owner-prepared disposable
// local database with the complete migration chain. This script applies no migrations.
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import pg from 'pg';
const url = new URL(process.env.J165_LOCAL_POSTGRES_URL ?? 'invalid:');
assert.ok(['localhost','127.0.0.1','[::1]'].includes(url.hostname), 'local PostgreSQL only');
assert.ok(url.pathname.startsWith('/bp_job_progression_'), 'dedicated progression proof database only');
const a = new pg.Client({ connectionString: url.toString() });
const b = new pg.Client({ connectionString: url.toString() });
const tenant = randomUUID(); const school = randomUUID();
const identity = `progression-policy-school:${JSON.stringify([tenant, school])}`;
await a.connect(); await b.connect();
try {
  await a.query('BEGIN'); await b.query('BEGIN');
  await a.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))', [identity]);
  assert.equal((await b.query('SELECT pg_try_advisory_xact_lock(hashtextextended($1,0)) AS held', [identity])).rows[0].held, false);
  await a.query('ROLLBACK');
  assert.equal((await b.query('SELECT pg_try_advisory_xact_lock(hashtextextended($1,0)) AS held', [identity])).rows[0].held, true);
  await b.query('ROLLBACK');
  console.log('PASS J165 independent publisher/consumer connections serialize the school policy boundary');
  await a.query('BEGIN');
  await a.query(`INSERT INTO public.tenants (id,name,type,slug,country_code) VALUES ($1,'Policy proof','school',$1::uuid::text,'KE')`, [tenant]);
  await a.query(`INSERT INTO public.organizations (id,tenant_id,name,type,is_active) VALUES ($1,$2,'Policy school','school',true)`, [school, tenant]);
  await a.query(`INSERT INTO public.schools (tenant_id,organization_id,name,type,level) VALUES ($1,$2,'Policy school','k12','secondary')`, [tenant, school]);
  const insert = (version) => a.query(`INSERT INTO public.progression_policy_versions (tenant_id,organization_id,version,programme_type,status,effective_from,rule_ref,required_evidence,notice_ref,appeal_ref,approved_by) VALUES ($1,$2,$3,'school_level','approved','2026-01-01','school/rule','[]','school/notice','school/appeal',$4)`, [tenant, school, version, randomUUID()]);
  await insert(1);
  await a.query('SAVEPOINT overlap');
  await assert.rejects(insert(2), { code: '23P01' });
  await a.query('ROLLBACK TO SAVEPOINT overlap');
  await a.query('ROLLBACK');
  console.log('PASS J165 real PostgreSQL refuses overlapping approved intervals');
} finally {
  await a.query('ROLLBACK'); await b.query('ROLLBACK');
  await a.end(); await b.end();
}
