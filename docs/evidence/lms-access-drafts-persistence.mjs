// Run from repo root: node docs/evidence/lms-access-drafts-persistence.mjs
// Feature 66 FR-009.c on a real engine: the whole migration chain is replayed in
// PGlite, then the production draft service and policy writer draft and publish
// through a narrow SQL adapter. Drafter, profile, role and draft rows are real;
// the named approver, admission and audit-fact inputs are the only stubs.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { replayChain } from '../../scripts/lib/pglite-whole-chain-replay.mjs';

const root = resolve(import.meta.dirname, '../..');
const require = createRequire(resolve(root, 'backend/package.json'));
require('ts-node').register({ transpileOnly: true, project: resolve(root, 'backend/tsconfig.json') });
require('reflect-metadata');
const { LmsAccessDrafts } = require(resolve(root, 'backend/src/lms/access-grants/lms-access-drafts.service.ts'));
const { LmsAccessPolicyService } = require(resolve(root, 'backend/src/lms/access-grants/access-policy.service.ts'));
const { policyProposal } = require(resolve(root, 'backend/src/lms/access-grants/lms-access-proposals.helper.ts'));
const { db, files, failures } = await replayChain(resolve(root, 'supabase/migrations'));
try {
  assert.deepEqual(failures, []);
  console.log(`PASS: PGlite whole-chain replay ${files.length} migrations, zero failures`);
  const id = (n) => `10000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
  const [tenant, school, approver, drafter] = [id(1), id(2), id(3), id(4)];
  await db.query("INSERT INTO public.tenants(id,name,type,slug,country_code) VALUES ($1,'School fixture','school','lms-draft-fixture','KE')", [tenant]);
  await db.exec('BEGIN');
  await db.query("INSERT INTO public.organizations(id,tenant_id,name,type) VALUES ($1,$2,'School fixture','school')", [school, tenant]);
  await db.query("INSERT INTO public.schools(id,tenant_id,organization_id,name) VALUES ($1,$2,$3,'School fixture')", [id(13), tenant, school]);
  await db.exec('COMMIT');
  for (const [person, email] of [[approver, 'approver'], [drafter, 'drafter']]) {
    await db.query('INSERT INTO auth.users(id) VALUES ($1)', [person]);
    await db.query('INSERT INTO public.profiles(id,tenant_id,organization_id) VALUES ($1,$2,$3)', [person, tenant, school]);
    await db.query('INSERT INTO public.users(id,tenant_id,email,first_name,last_name) VALUES ($1,$2,$3,$4,$4)', [person, tenant, `${email}@example.test`, 'Test']);
  }
  await db.query("INSERT INTO public.user_roles(tenant_id,user_id,organization_id,role) VALUES ($1,$2,$3,'teacher')", [tenant, drafter, school]);
  await db.exec('GRANT USAGE ON SCHEMA public TO authenticated; GRANT SELECT ON public.lms_access_drafts TO authenticated; SET ROLE service_role');

  const jsonColumns = new Set(['values', 'payload', 'changes']);
  const where = (filter, params) =>
    Object.entries(filter).map(([column, value]) => {
      assert.match(column, /^[a-z_]+$/);
      if (value === null) return `"${column}" IS NULL`;
      params.push(value);
      return `"${column}" = $${params.length}`;
    }).join(' AND ');
  function table(name) {
    const select = async (filter, orderBy) => {
      const params = [];
      const predicate = where(filter, params);
      const order = orderBy ? ` ORDER BY "${Object.keys(orderBy)[0]}" DESC` : '';
      const result = await db.query(`SELECT * FROM public.${name} WHERE ${predicate}${order}`, params);
      if (name === 'audit_facts') for (const row of result.rows) row.sequence = BigInt(row.sequence);
      return result.rows;
    };
    return {
      async create({ data }) {
        const entries = Object.entries(data).filter(([, value]) => value !== undefined);
        const params = entries.map(([column, value]) => typeof value === 'bigint' ? value.toString() : jsonColumns.has(column) && value !== null ? JSON.stringify(value) : value);
        const result = await db.query(`INSERT INTO public.${name} (${entries.map(([c]) => `"${c}"`).join(',')}) VALUES (${entries.map((_, i) => `$${i + 1}`).join(',')}) RETURNING *`, params);
        return result.rows[0];
      },
      findFirst: async ({ where: filter, orderBy }) => (await select(filter, orderBy))[0] ?? null,
      findMany: async ({ where: filter }) => select(filter),
    };
  }
  const tx = {};
  for (const name of ['lms_access_drafts', 'lms_access_policy_versions', 'profiles', 'user_roles', 'students', 'schools', 'audit_logs', 'audit_facts']) tx[name] = table(name);
  tx.$executeRaw = async (query, ...params) => {
    if (!Array.isArray(query)) { await db.query(query.text, query.values); return 1; }
    await db.query(query.reduce((text, part, i) => text + (i ? `$${i}` : '') + part, ''), params);
    return 1;
  };
  tx.$transaction = async (work) => {
    await db.exec('BEGIN');
    try { const result = await work(tx); await db.exec('COMMIT'); return result; }
    catch (error) { await db.exec('ROLLBACK'); throw error; }
  };

  const named = { isNamedApprover: async () => true };
  const admission = { isAdmitted: async () => true };
  const drafts = new LmsAccessDrafts(tx, named, admission);
  const policies = new LmsAccessPolicyService(tx, named, admission);
  const input = {
    intentId: id(20), baseVersion: 0, reason: 'School decision', evidenceRef: 'evidence-1', provenanceRef: 'source-1',
    effectiveFrom: new Date('2026-12-01T00:00:00Z'), effectiveUntil: new Date('2027-01-01T00:00:00Z'),
    family: 'lms_guardian_material',
    values: { purposes: ['learning_content'], projections: ['summary'], accommodationRules: [] },
  };
  const as = (userId) => ({ tenantId: tenant, organizationId: school, userId });
  const step = (userId, draftId) =>
    drafts.twoPerson(as(userId), policyProposal(input), draftId, (requestedBy) =>
      policies.publish(as(userId), { ...input, requestedBy }));

  const draft = await step(drafter);
  assert.equal(draft.stage, 'draft');
  assert.deepEqual(await step(drafter), draft);
  await assert.rejects(step(drafter, draft.id), (error) => error.getStatus() === 403);
  const published = await step(approver, draft.id);
  const row = (await db.query('SELECT actor_id, requested_by FROM public.lms_access_policy_versions WHERE id = $1', [published.id])).rows[0];
  assert.deepEqual(row, { actor_id: approver, requested_by: drafter });
  console.log('PASS: draft, drafter replay, self-publication refusal and two-person publication persisted');

  const stored = await tx.lms_access_drafts.findFirst({ where: { id: draft.id } });
  await assert.rejects(tx.lms_access_drafts.create({ data: { ...stored, id: id(30) } }), /lms_access_draft_intent_key/);
  await assert.rejects(tx.lms_access_drafts.create({ data: { ...stored, id: id(31), intent_id: id(21), operation_id: undefined } }), /operation_id.*not-null/);
  await assert.rejects(tx.lms_access_drafts.create({ data: { ...stored, id: id(32), intent_id: id(22), organization_id: id(99) } }), /foreign key/);
  for (const verb of ["UPDATE public.lms_access_drafts SET content='rewrite'", 'DELETE FROM public.lms_access_drafts', 'TRUNCATE public.lms_access_drafts'])
    await assert.rejects(db.exec(verb), /LMS.ACCESS.APPEND_ONLY|permission denied/);
  await db.exec('RESET ROLE');
  for (const verb of ["UPDATE public.lms_access_drafts SET content='rewrite'", 'DELETE FROM public.lms_access_drafts', 'TRUNCATE public.lms_access_drafts'])
    await assert.rejects(db.exec(verb), /LMS.ACCESS.APPEND_ONLY/);
  await db.exec('SET ROLE authenticated');
  assert.equal((await db.query('SELECT count(*)::int AS n FROM public.lms_access_drafts')).rows[0].n, 0);
  await db.exec('RESET ROLE');
  console.log('PASS: drafts are one per intent, school-bound and append-only; authenticated reads see no row');
} finally {
  await db.close();
}
