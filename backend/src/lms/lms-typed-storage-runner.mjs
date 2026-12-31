// Repository-level probe: the typed LMS storage on the replayed migration chain.
// Each section prints LMS_TYPED_OK only after its round trip and refusals pass.
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { replayChain } from '../../../scripts/lib/pglite-whole-chain-replay.mjs';

const require = createRequire(import.meta.url);
require('ts-node/register/transpile-only');
const { Pool } = require('pg');
const { PrismaPg } = require('@prisma/adapter-pg');
const { PrismaClient } = require('@prisma/client');

const { db, failures } = await replayChain(
  fileURLToPath(new URL('../../../supabase/migrations/', import.meta.url)),
);
assert.deepEqual(failures, []);
const pool = new Pool();
pool.query = async (config, parameters) => {
  const text = typeof config === 'string' ? config : config.text;
  const result = await db.query(text, typeof config === 'string' ? (parameters ?? []) : config.values);
  return {
    fields: result.fields,
    rowCount: result.affectedRows,
    rows: result.rows.map((row) =>
      result.fields.map((field) => {
        const value = row[field.name];
        if (value instanceof Date) return value.toISOString();
        if (typeof value === 'bigint') return value.toString();
        if (value !== null && [114, 3802].includes(field.dataTypeID)) return JSON.stringify(value);
        return value;
      }),
    ),
  };
};
pool.connect = async () => Object.assign(new EventEmitter(), { query: pool.query, release() {} });
const prisma = new PrismaClient({ adapter: new PrismaPg(pool) });

const id = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const tenant = id(301), school = id(302), author = id(303), approver = id(304);

await db.exec('SET session_replication_role = replica');
await db.query(`INSERT INTO public.tenants (id, slug, name, type, country_code) VALUES ($1, 'typed-probe', 'x', 'school', 'KE')`, [tenant]);
await db.query(`INSERT INTO public.organizations (id, tenant_id, type, name, is_active) VALUES ($1, $2, 'school', 'x', true)`, [school, tenant]);
await db.query(`INSERT INTO public.schools (tenant_id, organization_id, name) VALUES ($1, $2, 'x')`, [tenant, school]);
await db.query(`INSERT INTO public.users (id, email, first_name, last_name) VALUES ($1, 'a@example.invalid', 'a', 'a'), ($2, 'b@example.invalid', 'b', 'b')`, [author, approver]);
await db.query(`INSERT INTO public.profiles (id, tenant_id, status) VALUES ($1, $3, 'active'), ($2, $3, 'active')`, [author, approver, tenant]);
await db.exec('SET session_replication_role = origin');

async function refuses(sql, pattern, name) {
  await assert.rejects(db.exec(sql), pattern, `${name} was not refused`);
}
async function noJson(tables) {
  const { rows } = await db.query(
    `SELECT table_name, column_name FROM information_schema.columns
     WHERE table_schema = 'public' AND table_name = ANY($1) AND data_type IN ('json', 'jsonb')`,
    [tables],
  );
  assert.deepEqual(rows, []);
}
async function deniedDirect(table) {
  const { rows } = await db.query(
    `SELECT c.relrowsecurity AS rls,
       has_table_privilege('service_role', c.oid, 'UPDATE') AS can_update,
       has_table_privilege('service_role', c.oid, 'DELETE') AS can_delete,
       has_table_privilege('authenticated', c.oid, 'SELECT') AS can_read,
       (SELECT count(*)::int FROM pg_policy p WHERE p.polrelid = c.oid) AS policies
     FROM pg_class c WHERE c.oid = $1::regclass`,
    [`public.${table}`],
  );
  assert.deepEqual(rows[0], { rls: true, can_update: false, can_delete: false, can_read: false, policies: 1 }, table);
}
async function appendOnly(table, pattern) {
  await refuses(`UPDATE public.${table} SET tenant_id = tenant_id`, pattern, `${table} update`);
  await refuses(`DELETE FROM public.${table}`, pattern, `${table} delete`);
  await refuses(`TRUNCATE public.${table} CASCADE`, pattern, `${table} truncate`);
}
const actor = { tenantId: tenant, schoolId: school, personId: approver, scope: { tenantWide: false, organizationIds: [school] } };

async function accessPolicy() {
  await noJson(['lms_access_policy_versions']);
  const { LmsAccessPolicyService, requireAccessPolicy } = require('./access-grants/access-policy.service');
  const { LmsAccessReads } = require('./access-grants/lms-access-reads.service');
  const yes = async () => true;
  const access = { tenantId: tenant, organizationId: school, userId: approver };
  const service = new LmsAccessPolicyService(prisma, { isNamedApprover: yes }, { isAdmitted: yes });
  const values = { purposes: ['learning_content'], projections: ['summary', 'content'], accommodationRules: [] };
  const { LmsAccessDraftService } = require('./access-grants/access-draft.service');
  const decision = {
    family: 'lms_guardian_material', values, intentId: id(310), baseVersion: 0, requestedBy: author,
    reason: 'Review', evidenceRef: 'e-1', provenanceRef: 'p-1',
    effectiveFrom: new Date('2020-01-01T00:00:00Z'), effectiveUntil: new Date('2099-01-01T00:00:00Z'),
  };
  // FR-009: the second person's own stored draft comes first.
  await new LmsAccessDraftService(prisma, { isAdmitted: yes }).policy({ ...access, userId: author }, decision);
  await service.publish(access, decision);
  const row = await requireAccessPolicy(prisma, access, 'lms_guardian_material', new Date());
  assert.deepEqual(
    [row.purposes, row.projections, row.allowed_rules],
    [values.purposes, values.projections, []],
  );
  const reads = new LmsAccessReads(prisma, { isNamedApprover: yes }, { isAdmitted: yes });
  assert.deepEqual((await reads.policy(access, 'lms_guardian_material', 1)).values, values);
  await refuses(`UPDATE public.lms_access_policy_versions SET purposes = '{}'`, /LMS\.ACCESS\.APPEND_ONLY/, 'policy rewrite');
}

async function governedRecords() {
  await noJson(['lms_governed_records', 'lms_governed_record_items']);
  const { LmsGovernedRecordsService } = require('./governed-records/lms-governed-records.service');
  const { LmsGovernedRecordsReads } = require('./governed-records/lms-governed-records-reads.service');
  const authority = { requireNamedApprover: async () => {}, isCurrentStaff: async () => true };
  const contributions = { findContribution: async (_t, _a, _b, found) => ({ id: found, authorId: id(330) }) };
  const records = new LmsGovernedRecordsService(prisma, authority, contributions, { isAdmitted: async () => true });
  const reads = new LmsGovernedRecordsReads(prisma, authority);
  const drafter = { tenantId: tenant, schoolId: school, personId: author };
  const publisher = { ...drafter, personId: approver };
  let intent = 0;
  const publish = async (family, action, payload) => {
    const draft = await records.draft(drafter, family, {
      intentId: `i-${++intent}`, baseVersion: 0, action, reason: 'Review', evidenceRef: 'e-1', payload,
    });
    const published = await records.publish(publisher, family, draft.id, { intentId: `p-${intent}` });
    return { draft, published };
  };
  const cases = [
    ['discussion-holds', 'place', { contributionId: id(331), holdRef: 'case-1' }],
    ['discussion-retention', 'approve', {
      planKey: id(333), policyRef: 'v1',
      items: [{ kind: 'safeguarding_evidence', contributionId: id(332) }, { kind: 'contribution', contributionId: id(331) }],
    }],
    ['offline-quiz-proofs', 'record', { profileId: 'profile-1', proofKind: 'anti_replay', receiptRef: 'r-1' }],
  ];
  const own = ['contributionId', 'holdRef', 'planKey', 'policyRef', 'items', 'profileId', 'proofKind', 'receiptRef'];
  const payloadOf = (view) => Object.fromEntries(own.filter((key) => key in view).map((key) => [key, view[key]]));
  for (const [family, action, payload] of cases) {
    const { draft, published } = await publish(family, action, payload);
    for (const view of [draft, published, await reads.current(publisher, family, published.chainId), await reads.draft(publisher, family, draft.id)])
      assert.deepEqual(payloadOf(view), payload, family);
    const page = await reads.history(publisher, family, published.chainId, {});
    assert.deepEqual(payloadOf(page.items[0]), payload, `${family} history`);
  }
  for (const table of ['lms_governed_record_items']) await deniedDirect(table);
  await appendOnly('lms_governed_record_items', /lms\.append_only/);
  const base = `tenant_id, organization_id, operation_id, family, chain_id, version_no, stage, action, reason, evidence_ref, intent_id, request, drafter_id`;
  const head = (family, action, key) => `'${tenant}', '${school}', 'op', '${family}', 'c', 9, 'draft', '${action}', 'r', 'e', '${key}', 'q', '${author}'`;
  await refuses(`INSERT INTO public.lms_governed_records (${base}) VALUES (${head('discussion_hold', 'place', 'x-1')})`,
    /lms_governed_records_content/, 'hold without subject');
  await refuses(`INSERT INTO public.lms_governed_records (${base}, plan_key, policy_ref, item_count) VALUES (${head('discussion_retention', 'approve', 'x-2')}, '${id(333)}', 'v1', 1)`,
    /lms\.governed_records\.items_incomplete/, 'plan without its items');
  await refuses(`INSERT INTO public.lms_governed_record_items (tenant_id, organization_id, record_id, position, item_kind, contribution_id, version_no, operation_id)
    SELECT tenant_id, organization_id, id, item_count, 'contribution', '${id(339)}', version_no, operation_id FROM public.lms_governed_records WHERE item_count > 0 LIMIT 1`,
    /lms\.append_only/, 'item added to a stored record');
}

async function governanceVersions() {
  const children = ['lms_governance_capability_entries', 'lms_governance_resource_entries', 'lms_governance_transfer_limit_entries'];
  await noJson(['lms_governance_versions', ...children]);
  const { LmsGovernanceStore } = require('./governance/lms-governance-store.service');
  const { LmsGovernanceReads } = require('./governance/lms-governance-reads.service');
  const store = new LmsGovernanceStore(prisma);
  const reads = new LmsGovernanceReads(prisma, { admitted: async () => {} });
  const cases = {
    lms_capability_profile: [
      { capability: 'b', outcome_id: 'o-2', operation_id: 'materials.read', guardian_reads_enabled: true, guardian_operation_id: 'materials.read' },
      { capability: 'a', outcome_id: 'o-1', operation_id: 'materials.read', guardian_reads_enabled: false },
    ],
    lms_external_resource_registry: [{
      host: 'learning.example', path_prefix: '/a', allow_subdomains: false, redirect_policy: 'none',
      tracking_params_allowed: false, age_safety_status: 'approved', accessibility_status: 'unreviewed',
      link_status: 'available', link_checked_at: '2026-12-22T00:00:00.000Z', alternative_url: null,
    }],
    lms_transfer_limits: [
      { category: 'video', limit_bytes: 9007199254740991, resumable_approved: true, evidence_ref: 'e-1', resumable_evidence_ref: 'e-2' },
      { category: 'audio', limit_bytes: 2048, resumable_approved: false, evidence_ref: 'e-3' },
    ],
  };
  let intent = 0;
  const append = (family, baseVersion, state, values) => store.append(
    actor,
    { family, intentId: `g-${++intent}`, baseVersion, sourceRef: 's-1', reason: 'Review' },
    {
      tenant_id: tenant, organization_id: school, family, version_no: baseVersion + 1, intent_id: `g-${intent}`,
      source_ref: 's-1', actor_id: approver, subject_id: author, reason: 'Review', profile_version: 'profile-1',
      artifact_ref: 'artifact-1', provenance: 'p-1', state, values,
      effective_from: new Date('2020-01-01T00:00:00Z'), effective_to: new Date('2099-01-01T00:00:00Z'),
      operation_id: `lms.governance.${family}.publish`,
    },
    async () => {},
  );
  for (const [family, entries] of Object.entries(cases)) {
    for (const [baseVersion, state, values] of [[0, 'published', { entries }], [1, 'published', { entries: [] }], [2, 'withdrawn', {}]]) {
      assert.deepEqual((await append(family, baseVersion, state, values)).values, values, `${family} append`);
      assert.deepEqual((await reads.version(actor, family, baseVersion + 1)).values, values, `${family} exact`);
      assert.deepEqual((await store.current(actor, family)).values, values, `${family} current`);
    }
    const page = await reads.history(actor, family, {});
    assert.deepEqual(page.items.map((item) => item.values), [{}, { entries: [] }, { entries }], `${family} history`);
  }
  for (const table of children) {
    await deniedDirect(table);
    await appendOnly(table, /LMS_GOVERNANCE_HISTORY_IMMUTABLE/);
  }
  await refuses(`INSERT INTO public.lms_governance_transfer_limit_entries
    (tenant_id, organization_id, version_id, position, category, limit_bytes, resumable_approved, evidence_ref, version_no, operation_id)
    SELECT tenant_id, organization_id, id, entry_count, 'late', 1, false, 'e', version_no, operation_id FROM public.lms_governance_versions
    WHERE family = 'lms_transfer_limits' AND version_no = 1`, /LMS_GOVERNANCE_HISTORY_IMMUTABLE/, 'entry added to a stored version');
  await refuses(`INSERT INTO public.lms_governance_versions
    (tenant_id, organization_id, family, version_no, intent_id, source_ref, actor_id, subject_id, reason, profile_version,
     artifact_ref, provenance, state, effective_from, effective_to, entry_count, operation_id)
    VALUES ('${tenant}', '${school}', 'lms_transfer_limits', 9, 'raw', 's', '${approver}', '${author}', 'r', 'p', 'a', 'v', 'published',
     now(), now() + interval '1 day', 1, 'lms.governance.lms_transfer_limits.publish')`,
    /LMS_GOVERNANCE_ENTRIES_INCOMPLETE/, 'version without its entries');
}

try {
  for (const [name, section] of [['access policy', accessPolicy], ['governed records', governedRecords], ['governance versions', governanceVersions]]) {
    try {
      await section();
      console.log(`LMS_TYPED_OK ${name}`);
    } catch (error) {
      console.log(`LMS_TYPED_FAIL ${name}: ${String(error?.message ?? error).split('\n').slice(-6).join(' | ')}`);
      await db.exec('ROLLBACK').catch(() => {});
      await db.exec('SET session_replication_role = origin');
    }
  }
} finally {
  await prisma.$disconnect();
  await pool.end();
  await db.close();
}
