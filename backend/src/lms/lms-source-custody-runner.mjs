// Repository-level probe: retained LMS sources and the in-transaction grant check
// on the replayed migration chain. Invoked by the repo-contract battery.
// `--drop-guards` removes the immutability triggers first and must fail.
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
const { NamedApproverService } = require('../approver-grants/named-approver.service');
const { approverOperation } = require('../approver-grants/approver-families');

const { db, failures } = await replayChain(
  fileURLToPath(new URL('../../../supabase/migrations/', import.meta.url)),
);
assert.deepEqual(failures, []);
const pool = new Pool();
pool.query = async (config) => {
  const text = typeof config === 'string' ? config : config.text;
  const result = await db.query(text, typeof config === 'string' ? [] : config.values);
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
const tenant = id(201), school = id(202), author = id(203), approver = id(204);
const course = id(205), material = id(206), policy = id(207), measurement = id(208);
const past = '2020-01-01T00:00:00Z', future = '2099-01-01T00:00:00Z';
const synthetic = {
  uuid: () => id(299), text: () => 'x', 'character varying': () => 'x', integer: () => 1,
  smallint: () => 1, bigint: () => 1, numeric: () => 1, boolean: () => false,
  'timestamp with time zone': () => new Date(), date: () => '2026-12-22', jsonb: () => '{}', ARRAY: () => '{}',
};
/** Fills unnamed NOT NULL columns. Seeding only: guards are on for every probe. */
async function seed(table, values) {
  const { rows } = await db.query(
    `SELECT column_name, data_type FROM information_schema.columns
     WHERE table_schema = 'public' AND table_name = $1 AND is_nullable = 'NO'
       AND column_default IS NULL AND is_generated = 'NEVER'`,
    [table],
  );
  const row = { ...values };
  for (const column of rows)
    if (!Object.hasOwn(row, column.column_name)) row[column.column_name] = synthetic[column.data_type]();
  const fields = Object.keys(row);
  await db.query(
    `INSERT INTO public."${table}" (${fields.map((f) => `"${f}"`).join(',')})
     VALUES (${fields.map((_, i) => `$${i + 1}`).join(',')})`,
    fields.map((f) => row[f]),
  );
}
const decision = {
  tenant_id: tenant, organization_id: school, version_no: 1, actor_id: approver, requested_by: author,
  reason: 'Institution review', evidence_ref: 'evidence-1', provenance_ref: 'provenance-1',
  effective_from: past, effective_until: future, request: '{}', operation_id: 'lms.access.policy.publish',
};

try {
  await db.exec('SET session_replication_role = replica');
  await seed('tenants', { id: tenant, slug: 'custody-probe', type: 'school', country_code: 'KE' });
  await seed('organizations', { id: school, tenant_id: tenant, type: 'school', is_active: true });
  await seed('schools', { tenant_id: tenant, organization_id: school, name: 'Synthetic school' });
  for (const person of [author, approver]) {
    await db.query('INSERT INTO auth.users(id) VALUES ($1)', [person]);
    await seed('profiles', { id: person, tenant_id: tenant, status: 'active', email: `${person}@example.invalid` });
  }
  await seed('access_grants', {
    id: id(210), tenant_id: tenant, organization_id: school, scope_kind: 'SCHOOL', principal_id: approver,
    role: null, operations: [approverOperation('lms.discussion_policy')], effective_from: past,
    status: 'ACTIVE', granted_by: author, intent_id: id(211), request_digest: 'probe-digest', grant_key: 'probe-key',
  });
  await seed('lms_governance_versions', {
    tenant_id: tenant, organization_id: school, family: 'lms_transfer_limits', version_no: 1, intent_id: 'intent-1',
    source_ref: 'retained-source-1', actor_id: approver, subject_id: author, reason: 'Institution review',
    profile_version: 'profile-1', artifact_ref: 'artifact-1', provenance: 'review-1', state: 'published',
    effective_from: past, effective_to: future, values: '{}',
    operation_id: 'lms.governance.lms_transfer_limits.publish',
  });
  await seed('lms_access_policy_versions', { ...decision, id: policy, intent_id: 'policy-1', family: 'lms_accommodation', values: '{}' });
  await seed('lms_accommodation_decisions', {
    ...decision, intent_id: 'decision-1', chain_id: id(212), policy_id: policy, record_ref: id(213), state: 'approved',
  });
  await seed('lms_measurement_evidence', {
    id: measurement, profile_id: 'profile-1', journey: 'read', artifact_hash: 'a'.repeat(64),
    device_model: 'cohort-phone', device_ram_mb: 2048, network_profile: 'adverse', downlink_kbps: 100,
    rtt_ms: 500, accessibility_mode: true, thresholds_version: 'v1', passed: true, recorded_by_tool: 'probe',
  });
  await seed('course_materials', {
    id: material, tenant_id: tenant, organization_id: school, course_id: course, material_type: 'link',
    title: 'Synthetic link', uploaded_by: author, source_kind: 'external',
    external_url: 'https://learning.example/approved', publication_state: 'published', publication_version_no: 1,
  });
  await seed('lms_material_publication_versions', {
    tenant_id: tenant, organization_id: school, material_id: material, version_no: 1, base_version_no: 0,
    state: 'published', actor_id: approver, actor_authority_version: 'v1', audience_rule_version: 1,
    audience_anchor: '{}', reason: 'Publish', intent_id: id(215),
  });
  await db.exec('SET session_replication_role = origin');

  // The in-transaction grant check through real Prisma SQL.
  const named = new NamedApproverService(prisma, { user: { tenant_id: tenant } });
  const check = () => prisma.$transaction((tx) =>
    named.decision(school, 'lms.discussion_policy', approver, new Date(), tx));
  assert.equal(await check(), 'NAMED_APPROVER');
  await db.exec('SET session_replication_role = replica');
  await seed('access_grant_revocations', {
    tenant_id: tenant, organization_id: school, grant_id: id(210), revoked_by: author,
    revoked_at: future, intent_id: id(214), request_digest: 'probe-digest', reason: 'Appointment ended',
  });
  await db.exec('SET session_replication_role = origin');
  assert.equal(await check(), 'APPROVER_NOT_NAMED_YET');
  console.log('LMS_GRANT_CHECK held=NAMED_APPROVER future_dated_revocation=refused');

  if (process.argv.includes('--drop-guards'))
    await db.exec(`
      DROP TRIGGER lms_governance_no_mutation ON public.lms_governance_versions;
      DROP TRIGGER lms_access_policy_versions_immutable ON public.lms_access_policy_versions;
      DROP TRIGGER lms_measurement_evidence_append_only ON public.lms_measurement_evidence;`);

  // Sources that the database already retains.
  const retained = [
    ['governance source reference', `UPDATE public.lms_governance_versions SET source_ref = 'other'`, /LMS_GOVERNANCE_HISTORY_IMMUTABLE/],
    ['access policy rewrite', `UPDATE public.lms_access_policy_versions SET values = '{"rewritten":true}'`, /LMS\.ACCESS\.APPEND_ONLY/],
    ['measurement rewrite', `UPDATE public.lms_measurement_evidence SET passed = false`, /append-only/],
    ['measurement removal', `DELETE FROM public.lms_measurement_evidence`, /append-only/],
    ['governance version removal', `DELETE FROM public.lms_governance_versions`, /LMS_GOVERNANCE_HISTORY_IMMUTABLE/],
    ['access policy removal', `DELETE FROM public.lms_access_policy_versions`, /LMS\.ACCESS\.APPEND_ONLY|foreign key/],
  ];
  for (const [name, statement, refusal] of retained) {
    await assert.rejects(db.exec(statement), refusal, `${name} was not refused`);
    console.log(`LMS_CUSTODY_HELD ${name}`);
  }

  // Sources with no database custody yet. Reported, never asserted as correct.
  const published = await db.query(
    `SELECT count(*)::int AS n FROM public.lms_material_publication_versions
     WHERE material_id = $1 AND state = 'published'`,
    [material],
  );
  assert.equal(published.rows[0].n, 1);
  for (const [name, statement] of [
    ['published material source rewrite', `UPDATE public.course_materials SET external_url = 'https://other.example/x' WHERE publication_state = 'published'`],
    ['published material removal', `DELETE FROM public.course_materials WHERE publication_state = 'published'`],
  ]) {
    await db.exec('BEGIN');
    try {
      const result = await db.query(statement);
      console.log(`LMS_CUSTODY_GAP ${name} rows=${result.affectedRows}`);
    } catch (error) {
      console.log(`LMS_CUSTODY_HELD ${name}: ${error.message}`);
    } finally {
      await db.exec('ROLLBACK');
    }
  }
} finally {
  await prisma.$disconnect();
  await pool.end();
  await db.close();
}
