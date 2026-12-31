// Run from repo root: node docs/evidence/module-build-lms-access-persistence.mjs
// Real whole-chain PGlite writes through the production services. Context readers
// are explicit transport stubs; all policy/grant/partition/decision/audit writes
// and transactions below execute on the replayed database, never a table seed.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { replayChain } from '../../scripts/lib/pglite-whole-chain-replay.mjs';

const root = resolve(import.meta.dirname, '../..');
const require = createRequire(resolve(root, 'backend/package.json'));
require('ts-node').register({ transpileOnly: true, project: resolve(root, 'backend/tsconfig.json') });
const { LmsAccessPolicyService } = require(resolve(root, 'backend/src/lms/access-grants/access-policy.service.ts'));
const { LmsGuardianGrantService } = require(resolve(root, 'backend/src/lms/access-grants/guardian-grant.service.ts'));
const { LmsAccommodationGrantService } = require(resolve(root, 'backend/src/lms/access-grants/accommodation-grant.service.ts'));
const { db, files, failures } = await replayChain(resolve(root, 'supabase/migrations'));
try {
  assert.deepEqual(failures, []);
  console.log(`PASS: PGlite whole-chain replay ${files.length} migrations, zero failures`);
  const id = (n) => `10000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
  const actor = { tenantId: id(1), organizationId: id(2), userId: id(3) };
  const from = new Date('2026-12-01T00:00:00Z');
  const until = new Date('2027-01-01T00:00:00Z');
  const input = {
    intentId: 'intent-1', baseVersion: 0, requestedBy: id(4), reason: 'School decision',
    evidenceRef: 'evidence-1', provenanceRef: 'source-1', effectiveFrom: from, effectiveUntil: until,
  };
  await db.query("INSERT INTO public.tenants(id,name,type,slug,country_code) VALUES ($1,'School fixture','school','lms-access-fixture','KE')", [id(1)]);
  await db.exec('BEGIN');
  await db.query("INSERT INTO public.organizations(id,tenant_id,name,type) VALUES ($1,$2,'School fixture','school')", [id(2), id(1)]);
  await db.query("INSERT INTO public.schools(id,tenant_id,organization_id,name) VALUES ($1,$2,$3,'School fixture')", [id(13), id(1), id(2)]);
  await db.query("INSERT INTO public.organizations(id,tenant_id,name,type) VALUES ($1,$2,'Sibling fixture','school')", [id(21), id(1)]);
  await db.query("INSERT INTO public.schools(id,tenant_id,organization_id,name) VALUES ($1,$2,$3,'Sibling fixture')", [id(22), id(1), id(21)]);
  await db.exec('COMMIT');
  await db.query('INSERT INTO auth.users(id) VALUES ($1)', [id(3)]);
  await db.query('INSERT INTO public.profiles(id,tenant_id,organization_id) VALUES ($1,$2,$3)', [id(3), id(1), id(2)]);
  await db.query("INSERT INTO public.users(id,tenant_id,email,first_name,last_name) VALUES ($1,$2,'approver@example.test','Test','Approver')", [id(3), id(1)]);
  // Give the synthetic browser role read privileges so RLS itself must deny it,
  // even when the full chain's schema privilege hardening would deny it first.
  await db.exec('GRANT USAGE ON SCHEMA public TO authenticated; GRANT SELECT ON public.lms_access_policy_versions, public.lms_guardian_grant_decisions, public.lms_accommodation_decisions TO authenticated; SET ROLE service_role');
  const jsonColumns = new Set(['values', 'payload', 'changes']);
  function table(name) {
    assert.match(name, /^[a-z_]+$/);
    return {
      async create({ data }) {
        const entries = Object.entries(data).filter(([, v]) => v !== undefined);
        for (const [column] of entries) assert.match(column, /^[a-z_]+$/);
        const params = entries.map(([column, value]) => typeof value === 'bigint' ? value.toString() : jsonColumns.has(column) && value !== null ? JSON.stringify(value) : value);
        const result = await db.query(`INSERT INTO public.${name} (${entries.map(([c]) => `"${c}"`).join(',')}) VALUES (${entries.map((_, i) => `$${i + 1}`).join(',')}) RETURNING *`, params);
        return result.rows[0];
      },
      async findFirst({ where, orderBy }) {
        const entries = Object.entries(where);
        const params = [];
        const predicate = entries.map(([column, value]) => {
          assert.match(column, /^[a-z_]+$/);
          if (value === null) return `"${column}" IS NULL`;
          params.push(value); return `"${column}" = $${params.length}`;
        }).join(' AND ');
        let order = '';
        if (orderBy) {
          const [column, direction] = Object.entries(orderBy)[0];
          assert.match(column, /^[a-z_]+$/); assert.equal(direction, 'desc'); order = ` ORDER BY "${column}" DESC`;
        }
        const result = await db.query(`SELECT * FROM public.${name} WHERE ${predicate}${order} LIMIT 1`, params);
        const row = result.rows[0] ?? null;
        if (row && name === 'audit_facts') row.sequence = BigInt(row.sequence);
        return row;
      },
    };
  }
  const tx = {};
  for (const name of ['lms_access_policy_versions', 'lms_guardian_grant_decisions', 'lms_accommodation_decisions', 'lms_material_guardian_grants', 'lms_accommodation_partitions', 'audit_logs', 'audit_facts']) tx[name] = table(name);
  // Both Prisma call forms: a tagged template, or one Sql object (the school lock).
  tx.$executeRaw = async (query, ...params) => {
    if (!Array.isArray(query)) { await db.query(query.text, query.values); return 1; }
    const sql = query.reduce((text, part, i) => text + (i ? `$${i}` : '') + part, '');
    await db.query(sql, params); return 1;
  };
  tx.$transaction = async (work) => {
    await db.exec('BEGIN');
    try { const result = await work(tx); await db.exec('COMMIT'); return result; }
    catch (error) { await db.exec('ROLLBACK'); throw error; }
  };
  tx.students = { findFirst: async () => ({ id: id(5), profile_id: id(6) }) };
  tx.profiles = { findFirst: async () => ({ id: id(13) }) }; // the current drafter
  tx.schools = table('schools');
  tx.lms_capability_profile = { findFirst: async () => ({ id: id(7) }) };
  tx.course_materials = { findFirst: async () => ({ id: id(8), class_id: id(9), course_id: null }) };
  tx.student_guardians = { findFirst: async () => ({ id: id(10) }) };
  tx.student_enrollments = { findFirst: async () => ({ id: id(11) }) };
  const named = { isNamedApprover: async () => true };
  const admission = { isAdmitted: async () => true };
  const policies = new LmsAccessPolicyService(tx, named, admission);
  const guardians = new LmsGuardianGrantService(tx, named, admission);
  const accommodations = new LmsAccommodationGrantService(tx, named, admission);
  const gp = await policies.publish(actor, { ...input, family: 'lms_guardian_material', values: { purposes: ['learning_content'], projections: ['summary', 'content'], accommodationRules: [] } });
  const ap = await policies.publish(actor, { ...input, intentId: 'intent-2', family: 'lms_accommodation', values: { purposes: [], projections: [], accommodationRules: ['school-rule-1'] } });
  const guardianInput = { ...input, target: { materialId: id(8), studentId: id(5), guardianUserId: id(12), purpose: 'learning_content', projection: 'summary', publicationVersion: 3, releaseProfileVersion: 'profile-1' }, state: 'approved' };
  const grant = await guardians.decide(actor, guardianInput);
  assert.deepEqual(await guardians.decide(actor, guardianInput), grant);
  await guardians.authorize({ ...actor, userId: id(12) }, guardianInput.target);
  await guardians.decide(actor, { ...guardianInput, baseVersion: 1, intentId: 'intent-3', state: 'revoked' });
  await assert.rejects(guardians.authorize({ ...actor, userId: id(12) }, guardianInput.target), /not available/);
  assert.equal((await db.query('SELECT count(*)::int AS n FROM public.lms_material_guardian_grants')).rows[0].n, 1);
  console.log('PASS: J145 production grant, exact replay, read and append-only revocation persisted');
  const accommodationInput = { ...input, target: { studentId: id(5), rule: 'school-rule-1', evidenceState: 'clear', evidence: { school: 'synthetic-evidence-1' } }, state: 'approved' };
  const first = await accommodations.decide(actor, accommodationInput);
  assert.deepEqual(await accommodations.decide(actor, accommodationInput), first);
  const corrected = await accommodations.decide(actor, { ...accommodationInput, baseVersion: 1, intentId: 'intent-4' });
  assert.notEqual(corrected.accommodationRef, first.accommodationRef);
  assert.equal((await accommodations.current(actor, id(5))).accommodationRef, corrected.accommodationRef);
  await accommodations.decide(actor, { ...accommodationInput, baseVersion: 2, intentId: 'intent-5', state: 'revoked' });
  await assert.rejects(accommodations.current(actor, id(5)), /not available/);
  assert.equal((await db.query('SELECT count(*)::int AS n FROM public.lms_accommodation_partitions')).rows[0].n, 2);
  console.log('PASS: J146 production protected versions, exact replay, correction and revocation persisted');
  for (const name of ['lms_access_policy_versions', 'lms_guardian_grant_decisions', 'lms_accommodation_decisions']) {
    const row = await tx[name].findFirst({ where: { tenant_id: id(1), organization_id: id(2) } });
    await assert.rejects(tx[name].create({ data: { ...row, id: id(30), intent_id: 'invalid-operation-1', version_no: 20, operation_id: undefined } }), /operation_id.*not-null/);
    await assert.rejects(tx[name].create({ data: { ...row, id: id(30), intent_id: 'self-approval-1', version_no: 20, requested_by: actor.userId } }), /check constraint/);
    for (const verb of [`UPDATE public.${name} SET reason='rewrite'`, `DELETE FROM public.${name}`, `TRUNCATE public.${name} CASCADE`]) await assert.rejects(db.exec(verb), /LMS.ACCESS.APPEND_ONLY/);
    await db.exec('SET ROLE authenticated');
    assert.equal((await db.query(`SELECT count(*)::int AS n FROM public.${name}`)).rows[0].n, 0);
    await db.exec('RESET ROLE');
  }
  console.log('PASS: all three new stores require operation provenance and separation; deny UPDATE, DELETE, TRUNCATE and authenticated reads');
  await assert.rejects(tx.lms_guardian_grant_decisions.create({ data: { ...(await tx.lms_guardian_grant_decisions.findFirst({ where: { id: grant.id } })), id: id(20), organization_id: id(21), intent_id: 'foreign-1' } }), /foreign key/);
  console.log('PASS: decision policy/school foreign-key scope rejects a foreign school');
  const createAudit = tx.audit_logs.create;
  tx.audit_logs.create = async () => { throw new Error('audit-failure-probe'); };
  await assert.rejects(accommodations.decide(actor, { ...accommodationInput, baseVersion: 3, intentId: 'intent-6' }), /audit-failure-probe/);
  tx.audit_logs.create = createAudit;
  assert.equal((await db.query('SELECT count(*)::int AS n FROM public.lms_accommodation_partitions')).rows[0].n, 2);
  assert.equal((await db.query('SELECT count(*)::int AS n FROM public.audit_facts')).rows[0].n, 7);
  assert.ok(gp.id && ap.id);
  console.log('PASS: required audit failure rolls back the production partition and decision writes');
} finally { await db.close(); }
