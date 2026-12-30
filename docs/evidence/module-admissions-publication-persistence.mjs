// Local-only whole-chain persistence proof. No network, hosted provider, Docker,
// migrations apply, or application environment. Not a backend-mounted Jest test.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { readFileSync } from 'node:fs';
import { replayChain } from '../../scripts/lib/pglite-whole-chain-replay.mjs';
const require = createRequire(resolve('backend/package.json'));
require('ts-node/register/transpile-only');
const { AdmissionsPolicyPublicationService } = require(resolve('backend/src/admissions/admissions-policy-publication.service.ts'));
const { AdmissionsCapacityService } = require(resolve('backend/src/admissions/admissions-capacity.service.ts'));
const { insertPublication } = require(resolve('backend/src/admissions/admissions-policy-publication-store.helper.ts'));
const postgres = process.argv.includes('--postgres');
async function isolatedPostgres() {
  assert(process.env.ADMISSIONS_PUBLICATION_DATABASE_URL, 'requires an isolated, already migrated ADMISSIONS_PUBLICATION_DATABASE_URL');
  const target = new URL(process.env.ADMISSIONS_PUBLICATION_DATABASE_URL);
  assert(['localhost', '127.0.0.1', '[::1]'].includes(target.hostname), 'only loopback PostgreSQL is authorized');
  assert(target.pathname.startsWith('/bp_job_admissions_publication_'), 'requires a job-owned admissions proof database');
  const { Pool } = require('pg');
  const pool = new Pool({ connectionString: process.env.ADMISSIONS_PUBLICATION_DATABASE_URL, max: 3 });
  return {
    query: (sql, values) => pool.query(sql, values),
    exec: (sql) => pool.query(sql),
    transaction: async (fn) => {
      const conn = await pool.connect();
      try { await conn.query('BEGIN'); const value = await fn(conn); await conn.query('COMMIT'); return value; }
      catch (error) { await conn.query('ROLLBACK'); throw error; }
      finally { conn.release(); }
    },
    close: () => pool.end(),
  };
}
const { db, failures } = postgres ? { db: await isolatedPostgres(), failures: [] } : await replayChain(resolve('supabase/migrations'));
const baseline = JSON.parse(readFileSync('scripts/pglite-whole-chain-replay-baseline.json', 'utf8'));
console.log(postgres ? 'POSTGRES: isolated pre-migrated fixture; no migrations applied' : `REPLAY failures: ${JSON.stringify(failures)}`);
assert(!failures.some((f) => /^(20261229203100_|20261229203200_)/.test(f.file)), 'publication migrations must replay');
// Record inherited substrate failures verbatim, rather than implying zero.
console.log(`REPLAY baseline schema: ${Object.keys(baseline).join(',')}`);
assert.deepEqual(failures, baseline.replay_failures, 'whole-chain failures must match the existing shrink-only baseline');
const mutation = process.argv.find((arg) => arg.startsWith('--mutate-sql-authority='))?.split('=')[1];
if (mutation) {
  assert(!postgres, 'SQL mutation probes run only in disposable PGlite');
  const { PUBLICATION_CAPABILITIES } = require(resolve('backend/src/admissions/admissions-policy-publication-input.helper.ts'));
  assert(Object.hasOwn(PUBLICATION_CAPABILITIES, mutation), 'known mutation kind required');
  const migration = readFileSync('supabase/migrations/20261229203100_admission_policy_publication.sql', 'utf8');
  const start = migration.indexOf('CREATE FUNCTION public.admission_publication_insert_guard()');
  const end = migration.indexOf('END $$;', start) + 'END $$;'.length;
  assert(start >= 0 && end > start);
  const original = "IF NOT FOUND THEN RAISE EXCEPTION 'admission publication grant not found'; END IF;";
  const body = migration.slice(start, end);
  assert(body.includes(original));
  await db.exec(body.replace('CREATE FUNCTION', 'CREATE OR REPLACE FUNCTION').replace(original,
    `IF NOT FOUND AND operation <> '${PUBLICATION_CAPABILITIES[mutation]}' THEN RAISE EXCEPTION 'admission publication grant not found'; END IF;`));
  console.log(`MUTATION active: SQL ${mutation} authority refusal removed; a missing-rejection assertion must fail`);
}
const T = '10000000-0000-4000-8000-000000000001';
const provenanceMutation = process.argv.find((arg) => arg.startsWith('--mutate-sql-provenance='))?.split('=')[1];
if (provenanceMutation) {
  assert(!postgres, 'provenance mutation is restricted to disposable PGlite');
  assert(['EVIDENCE_CRITERIA', 'OFFER_TERMS', 'EXPIRY', 'CAPACITY'].includes(provenanceMutation));
  const migration = readFileSync('supabase/migrations/20261229203200_admission_publication_provenance.sql', 'utf8');
  const start = migration.indexOf('CREATE FUNCTION');
  const end = migration.indexOf('END $$;', start) + 'END $$;'.length;
  const table = provenanceMutation === 'EXPIRY' ? 'admission_expiry_policy_versions' : provenanceMutation === 'CAPACITY' ? 'admission_capacity_versions' : 'admission_policy_versions';
  const bypass = table === 'admission_policy_versions'
    ? `IF TG_TABLE_NAME = '${table}' THEN IF NEW.policy_kind = '${provenanceMutation}' THEN RETURN NEW; END IF; END IF;`
    : `IF TG_TABLE_NAME = '${table}' THEN RETURN NEW; END IF;`;
  await db.exec(migration.slice(start, end).replace('CREATE FUNCTION', 'CREATE OR REPLACE FUNCTION').replace('BEGIN', `BEGIN\n  ${bypass}`));
  console.log(`MUTATION active: ${provenanceMutation} structured provenance refusal removed`);
}
const S = '20000000-0000-4000-8000-000000000001';
const U = '30000000-0000-4000-8000-000000000001';
const A = '30000000-0000-4000-8000-000000000002';
const G = '40000000-0000-4000-8000-000000000001';
const P = '50000000-0000-4000-8000-000000000001';
const D = '60000000-0000-4000-8000-000000000001';
await db.query(`INSERT INTO public.tenants (id,name,type,slug,country_code) VALUES ($1,'Admission proof','school','admission-proof','KE')`, [T]);
await db.query(`WITH org AS (INSERT INTO public.organizations (id,tenant_id,name,type) VALUES ($1,$2,'School proof','school') RETURNING id)
  INSERT INTO public.schools (tenant_id,organization_id,name) SELECT $2,id,'School proof' FROM org`, [S,T]);
await db.query(`INSERT INTO auth.users (id,email) VALUES ($1,'publisher@example.test'),($2,'approver@example.test')`, [U,A]);
await db.query(`INSERT INTO public.users (id,tenant_id,email,first_name,last_name)
  VALUES ($1,$2,'publisher@example.test','Publication','Proof')`, [U,T]);
await db.query(`INSERT INTO public.access_grants
  (id,tenant_id,organization_id,scope_kind,principal_id,operations,delegable,effective_from,status,version,granted_by,intent_id,request_digest,grant_key)
  VALUES ($1,$2,$3,'SCHOOL',$4,$5,false,now()-interval '1 day','ACTIVE',1,$6,$7,'test-digest','test-grant')`,
[G,T,S,U,['admissions.evidence_criteria_publish','admissions.offer_terms_publish','admissions.expiry_policy_publish','admissions.capacity_publish'],A,'70000000-0000-4000-8000-000000000001']);
await db.query(`INSERT INTO public.access_grant_events
  (tenant_id,organization_id,grant_id,kind,to_version,effective_at,actor_id,intent_id,request_digest)
  VALUES ($1,$2,$3,'ISSUED',1,now()-interval '1 day',$4,$5,'test-digest')`, [T,S,G,A,'70000000-0000-4000-8000-000000000002']);

const names = new Set(['access_grants','access_grant_events','access_grant_revocations','admission_policy_versions','admission_expiry_policy_versions','admission_capacity_versions','admission_capacity_reservations','admission_offers','admission_outbox','audit_logs']);
function whereSql(where, values) {
  return Object.entries(where).map(([column, value]) => {
    if (column === 'OR') return `(${value.map((part) => whereSql(part, values)).join(' OR ')})`;
    assert(/^[a-z_]+$/.test(column));
    if (value === null) return `${column} IS NULL`;
    if (typeof value === 'object' && !(value instanceof Date)) {
      if ('has' in value) { values.push(value.has); return `$${values.length} = ANY(${column})`; }
      const [op, val] = Object.entries(value)[0]; values.push(val);
      assert(['lte','gt'].includes(op)); return `${column} ${op === 'lte' ? '<=' : '>'} $${values.length}`;
    }
    values.push(value); return `${column} = $${values.length}`;
  }).join(' AND ');
}
assert.throws(() => whereSql({ 'unsafe-field': 'x' }, []));
assert.equal(whereSql({ OR: [{ effective_to: null }] }, []), '(effective_to IS NULL)');
console.log('PASS persistence shim: invalid identifiers refused; OR predicate accepted');
function shim(conn) {
  const tx = {
    $queryRaw: async (strings, ...values) => (await conn.query(strings.reduce((sql, part, i) => sql + part + (i < values.length ? `$${i+1}` : ''), ''), values)).rows,
    admission_capacity_reservations: { aggregate: async ({ where }) => {
      const values = []; const predicate = whereSql(where, values);
      const { rows: [row] } = await conn.query(`SELECT count(*)::int AS count, max(slot_no) AS max FROM public.admission_capacity_reservations WHERE ${predicate}`, values);
      return { _count: { _all: row.count }, _max: { slot_no: row.max } };
    } },
  };
  for (const table of names) tx[table] = {
    ...tx[table],
    findFirst: async ({ where, orderBy }) => {
      const values = []; const predicate = whereSql(where, values);
      return (await conn.query(`SELECT * FROM public.${table} WHERE ${predicate}${orderBy ? ' ORDER BY version DESC' : ''} LIMIT 1`, values)).rows[0] ?? null;
    },
    findMany: async ({ where, take }) => {
      assert(Number.isInteger(take) && take >= 0 && take <= 100000);
      const values = []; const predicate = whereSql(where, values);
      values.push(take);
      return (await conn.query(`SELECT * FROM public.${table} WHERE ${predicate} ORDER BY slot_no ASC LIMIT $${values.length}`, values)).rows;
    },
    create: async ({ data }) => {
      const columns = Object.keys(data); assert(columns.every((c) => /^[a-z_]+$/.test(c)));
      const values = Object.entries(data).map(([column, value]) => column === 'evidence_provenance' ? JSON.stringify(value) : value);
      return (await conn.query(`INSERT INTO public.${table} (${columns.join(',')}) VALUES (${values.map((_,i) => `$${i+1}`).join(',')}) RETURNING *`, values)).rows[0];
    },
  };
  return tx;
}
const prisma = { ...shim(db), $transaction: (fn) => db.transaction((conn) => fn(shim(conn))) };
let auditFails = false;
const audit = { logAwait: async (fact, { tx }) => {
  if (auditFails) throw new Error('audit unavailable');
  await tx.audit_logs.create({ data: { tenant_id: fact.tenantId, school_id: fact.schoolId, user_id: fact.userId, action: fact.action, resource_type: fact.resourceType, resource_id: fact.resourceId, changes: fact.changes, status: 'success' } });
} };
const service = new AdmissionsPolicyPublicationService(prisma, audit);
const actor = { tenantId: T, userId: U };
const commands = [
  { kind: 'EVIDENCE_CRITERIA', deadline_policy_ref: 'deadline-1', allowed_evidence_purposes: ['eligibility'] },
  { kind: 'OFFER_TERMS', deadline_policy_ref: 'deadline-1', terms_version: 'terms-1' },
  { kind: 'EXPIRY', deadline_policy_ref: 'deadline-1' },
  { kind: 'CAPACITY', programme_id: P, period_id: D, capacity: 3 },
].map((value) => ({ ...value, organization_id: S, base_version: 0, grant_id: G, signoff_ref: 'school-signoff-1', intent_id: `intent-${value.kind}`, reason: 'School approved publication', effective_from: '2026-12-22T00:00:00.000Z', effective_to: null, evidence_provenance: [{ reference: 'approval-1', source_ref: 'school-record-1', recorded_by: U, recorded_at: '2026-12-21T00:00:00.000Z' }] }));
const tableFor = (kind) => kind === 'CAPACITY' ? 'admission_capacity_versions' : kind === 'EXPIRY' ? 'admission_expiry_policy_versions' : 'admission_policy_versions';
for (const dto of commands) {
  const first = await service.publish(actor, dto);
  assert.equal((await service.publish(actor, dto)).id, first.id);
  assert.equal(first.reason, dto.reason);
  assert.equal(first.effective_from.toISOString(), dto.effective_from);
  assert.equal(first.effective_to, null);
  assert.deepEqual(first.evidence_provenance, dto.evidence_provenance);
  const provenanceAudit = (await db.query(`SELECT changes FROM public.audit_logs WHERE tenant_id=$1 AND school_id=$2 AND resource_id=$3`, [T,S,first.id])).rows[0];
  assert.deepEqual(provenanceAudit.changes.evidence_provenance, dto.evidence_provenance);
  await assert.rejects(service.publish(actor, { ...dto, reason: 'different reason' }), /different content/);
  for (const invalid of [{ reason: null }, { effective_from: null }, { effective_to: dto.effective_from }, { evidence_provenance: [] }, { evidence_provenance: [{ reference: 'incomplete' }] }]) {
    const { id, created_at, ...data } = first;
    assert(id && created_at);
    await assert.rejects(shim(db)[tableFor(dto.kind)].create({ data: { ...data, version: 2, intent_id: `invalid-provenance-${dto.kind}`, ...invalid } }), /structured provenance|recorded evidence|provenance is incomplete/);
  }
  console.log(`PASS provenance ${dto.kind}: SQL readback, atomic audit, replay mismatch and five direct-write refusals`);
  await assert.rejects(service.publish(actor, { ...dto, intent_id: `stale-${dto.kind}` }), /base version is stale/);
  await assert.rejects(service.publish(actor, { ...dto, signoff_ref: 'changed' }), /different content/);
  await assert.rejects(db.query(`UPDATE public.${tableFor(dto.kind)} SET signoff_ref='rewrite' WHERE id=$1`, [first.id]), /append.only/);
  await assert.rejects(db.query(`DELETE FROM public.${tableFor(dto.kind)} WHERE id=$1`, [first.id]));
  auditFails = true;
  await assert.rejects(service.publish(actor, { ...dto, base_version: 1, intent_id: `second-${dto.kind}` }), /audit unavailable/);
  auditFails = false;
  const next = await service.publish(actor, { ...dto, base_version: 1, intent_id: `second-${dto.kind}` });
  assert.equal(next.version, 2);
  const original = (await db.query(`SELECT signoff_ref FROM public.${tableFor(dto.kind)} WHERE id=$1`, [first.id])).rows[0];
  assert.equal(original.signoff_ref, dto.signoff_ref);
  await assert.rejects(insertPublication(shim(db), actor, {
    ...dto, base_version: 2, grant_id: '40000000-0000-4000-8000-000000000002', intent_id: `invalid-grant-${dto.kind}`,
  }), /publication grant not found/);
  console.log(`PASS persistence ${dto.kind}: published, replayed, stale refused, immutable history, audit rollback`);
}
const facts = (await db.query(`SELECT (SELECT count(*)::int FROM public.audit_logs WHERE tenant_id=$1 AND school_id=$2 AND resource_type='AdmissionPolicyPublication') AS audits, (SELECT count(*)::int FROM public.admission_outbox WHERE tenant_id=$1 AND organization_id=$2 AND event_type='ADMISSION_POLICY_PUBLISHED') AS facts`, [T,S])).rows[0];
assert.deepEqual(facts, { audits: 8, facts: 8 });
console.log('PASS persistence atomic facts: 8 publications, 8 audit rows, 8 outbox rows');
const applications = [];
const offers = [];
const terms = (await db.query(`SELECT id FROM public.admission_policy_versions WHERE tenant_id=$1 AND organization_id=$2 AND policy_kind='OFFER_TERMS' ORDER BY version DESC LIMIT 1`, [T,S])).rows[0].id;
for (let n = 1; n <= 3; n++) {
  const application = (await db.query(`INSERT INTO public.admission_applications (tenant_id,organization_id) VALUES ($1,$2) RETURNING id`, [T,S])).rows[0].id;
  const decision = (await db.query(`INSERT INTO public.admission_decisions (tenant_id,organization_id,application_id,decided_by,outcome,reasons,base_versions,intent_id)
    VALUES ($1,$2,$3,$4,'ADMIT','["approved"]','{}',$5) RETURNING id`, [T,S,application,U,`decision-${n}`])).rows[0].id;
  const offer = (await db.query(`INSERT INTO public.admission_offers
    (tenant_id,organization_id,application_id,decision_id,policy_version_id,offer_version,terms_version,expires_at,local_deadline,issued_by,intent_id)
    VALUES ($1,$2,$3,$4,$5,1,'terms-1','2027-01-01T12:00:00Z','2027-01-01',$6,$7) RETURNING id`, [T,S,application,decision,terms,U,`offer-${n}`])).rows[0].id;
  applications.push(application); offers.push(offer);
}
const capacityDto = commands.find((d) => d.kind === 'CAPACITY');
const capacityVersion = (await db.query(`SELECT id FROM public.admission_capacity_versions WHERE tenant_id=$1 AND organization_id=$2 AND programme_id=$3 AND period_id=$4 ORDER BY version DESC LIMIT 1`, [T,S,P,D])).rows[0].id;
const reserve = (n, slot, version, intent) => db.query(`INSERT INTO public.admission_capacity_reservations
  (tenant_id,organization_id,offer_id,application_id,programme_id,period_id,capacity_version_id,slot_no,expires_at,reserved_by,intent_id)
  VALUES ($1,$2,$3,$4,$5,$6,$7,$8,'2027-01-01T12:00:00Z',$9,$10) RETURNING id`, [T,S,offers[n],applications[n],P,D,version,slot,U,intent]);
await reserve(0, 3, capacityVersion, 'reserve-1');
await assert.rejects(service.publish(actor, { ...capacityDto, base_version: 2, capacity: 2, intent_id: 'lower-occupied' }), /below active reservations/);
await assert.rejects(insertPublication(shim(db), actor, { ...capacityDto, base_version: 2, capacity: 2, intent_id: 'raw-lower-occupied' }), /below active reservations/);
console.log('PASS persistence capacity: lower limit refused with one active reservation in slot 3; nothing cancelled or renumbered');
// Explicit fixture release (not a publisher effect), then contend a decrease to
// one place against a new reservation for slot 2. Exactly one may succeed.
await db.query(`UPDATE public.admission_capacity_reservations SET state='RELEASED',released_at=now() WHERE tenant_id=$1 AND organization_id=$2 AND intent_id='reserve-1'`, [T,S]);
await reserve(0, 1, capacityVersion, 'reserve-after-explicit-release');
const outcomes = await Promise.allSettled([
  service.publish(actor, { ...capacityDto, base_version: 2, capacity: 1, intent_id: 'concurrent-publication' }),
  reserve(1, 2, capacityVersion, 'concurrent-reservation'),
]);
assert.equal(outcomes.filter((o) => o.status === 'fulfilled').length, 1);
for (const outcome of outcomes) if (outcome.status === 'rejected') assert.match(outcome.reason.message, /capacity version is stale|below active reservations/);
const latest = (await db.query(`SELECT id,version,capacity FROM public.admission_capacity_versions WHERE tenant_id=$1 AND organization_id=$2 AND programme_id=$3 AND period_id=$4 ORDER BY version DESC LIMIT 1`, [T,S,P,D])).rows[0];
const held = (await db.query(`SELECT count(*)::int AS count,max(slot_no) AS highest FROM public.admission_capacity_reservations WHERE tenant_id=$1 AND organization_id=$2 AND programme_id=$3 AND period_id=$4 AND state='RESERVED'`, [T,S,P,D])).rows[0];
assert(held.count <= latest.capacity && held.highest <= latest.capacity);
await service.publish(actor, { ...capacityDto, base_version: latest.version, intent_id: 'post-race-publication' });
await assert.rejects(reserve(1, 1, capacityVersion, 'stale-reservation'), /capacity version is stale/);
console.log(`PASS ${postgres ? 'PostgreSQL concurrent connections' : 'PGlite serial interleaving only'}: publication versus reservation remains within latest capacity; stale reference refused`);
// Exercise the real reservation caller, not just its INSERT trigger. Authority
// is admitted only by this synthetic adapter, never by a role or live grant.
const reservations = new AdmissionsCapacityService(prisma, audit, { assert: () => Promise.resolve() });
const reservationDto = { organization_id: S, programme_id: P, period_id: D, intent_id: 'service-reserve-1' };
const reserved = await reservations.reserve(T, offers[2], reservationDto, U);
const current = (await db.query(`SELECT id FROM public.admission_capacity_versions WHERE tenant_id=$1 AND organization_id=$2 AND programme_id=$3 AND period_id=$4 ORDER BY version DESC LIMIT 1`, [T,S,P,D])).rows[0];
assert.equal(reserved.capacity_version_id, current.id);
assert.equal((await reservations.reserve(T, offers[2], reservationDto, U)).id, reserved.id);
const saved = (await db.query(`SELECT capacity_version_id,slot_no FROM public.admission_capacity_reservations WHERE tenant_id=$1 AND organization_id=$2 AND id=$3`, [T,S,reserved.id])).rows[0];
assert.equal(saved.capacity_version_id, current.id); assert.equal(saved.slot_no, reserved.slot_no);
const reservationFacts = (await db.query(`SELECT
  (SELECT count(*)::int FROM public.audit_logs WHERE tenant_id=$1 AND school_id=$2 AND resource_type='AdmissionCapacityReservation' AND resource_id=$3) AS audits,
  (SELECT count(*)::int FROM public.admission_outbox WHERE tenant_id=$1 AND organization_id=$2 AND event_type='ADMISSION_CAPACITY_RESERVED' AND aggregate_id=$3) AS facts`, [T,S,reserved.id])).rows[0];
assert.deepEqual(reservationFacts, { audits: 1, facts: 1 });
console.log('PASS persistence reservation caller: school lock, current version, insert, audit/outbox and identical replay');
for (const table of new Set(commands.map((d) => tableFor(d.kind)))) {
  await assert.rejects(db.exec(`TRUNCATE public.${table} CASCADE`));
}
const rls = (await db.query(`SELECT relname,relrowsecurity FROM pg_class WHERE oid IN ('public.admission_policy_versions'::regclass,'public.admission_expiry_policy_versions'::regclass,'public.admission_capacity_versions'::regclass)`)).rows;
assert.equal(rls.length, 3); assert(rls.every((r) => r.relrowsecurity));
console.log('PASS persistence protection: all three stores retain RLS and refuse truncate');
await db.close();
