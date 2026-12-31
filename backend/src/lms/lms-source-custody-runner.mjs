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
  // The frozen check also asks that the approver is a member of this school.
  await seed('user_roles', { id: id(216), tenant_id: tenant, organization_id: school, user_id: approver, role: 'teacher' });
  await seed('access_grants', {
    id: id(210), tenant_id: tenant, organization_id: school, scope_kind: 'SCHOOL', principal_id: approver,
    role: null, operations: [approverOperation('lms.discussion_policy')], effective_from: past,
    status: 'ACTIVE', granted_by: author, intent_id: id(211), request_digest: 'probe-digest', grant_key: 'probe-key',
  });
  await seed('lms_governance_versions', {
    tenant_id: tenant, organization_id: school, family: 'lms_transfer_limits', version_no: 1, intent_id: 'intent-1',
    source_ref: 'retained-source-1', actor_id: approver, subject_id: author, reason: 'Institution review',
    profile_version: 'profile-1', artifact_ref: 'artifact-1', provenance: 'review-1', state: 'published',
    effective_from: past, effective_to: future,
    operation_id: 'lms.governance.lms_transfer_limits.publish',
  });
  await seed('lms_access_policy_versions', { ...decision, id: policy, intent_id: 'policy-1', family: 'lms_accommodation' });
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
  // A published material whose source is a stored object.
  const objectMaterial = id(240);
  await seed('course_materials', {
    id: objectMaterial, tenant_id: tenant, organization_id: school, course_id: course, material_type: 'document',
    title: 'Synthetic object', uploaded_by: author, source_kind: 'object',
    file_url: 'school/approved-object.pdf', publication_state: 'published', publication_version_no: 1,
  });
  await seed('lms_material_publication_versions', {
    tenant_id: tenant, organization_id: school, material_id: objectMaterial, version_no: 1, base_version_no: 0,
    state: 'published', actor_id: approver, actor_authority_version: 'v1', audience_rule_version: 1,
    audience_anchor: '{}', reason: 'Publish', intent_id: id(241),
  });
  await db.exec('SET session_replication_role = origin');

  // The in-transaction grant check through real Prisma SQL.
  const named = new NamedApproverService(prisma, { user: { tenant_id: tenant } });
  const check = () => prisma.$transaction((tx) =>
    named.decision(school, 'lms.discussion_policy', approver, tx));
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
    ['access policy rewrite', `UPDATE public.lms_access_policy_versions SET purposes = ARRAY['rewritten']`, /LMS\.ACCESS\.APPEND_ONLY/],
    ['measurement rewrite', `UPDATE public.lms_measurement_evidence SET passed = false`, /append-only/],
    ['measurement removal', `DELETE FROM public.lms_measurement_evidence`, /append-only/],
    ['governance version removal', `DELETE FROM public.lms_governance_versions`, /LMS_GOVERNANCE_HISTORY_IMMUTABLE/],
    ['access policy removal', `DELETE FROM public.lms_access_policy_versions`, /LMS\.ACCESS\.APPEND_ONLY|foreign key/],
  ];
  for (const [name, statement, refusal] of retained) {
    await assert.rejects(db.exec(statement), refusal, `${name} was not refused`);
    console.log(`LMS_CUSTODY_HELD ${name}`);
  }

  // Published material sources and the append-only evidence records.
  if (process.argv.includes('--drop-custody'))
    await db.exec(`
      DROP TRIGGER course_materials_published_custody ON public.course_materials;
      DROP TRIGGER course_materials_published_custody_no_truncate ON public.course_materials;`);
  await db.exec('SET session_replication_role = replica');
  const draft = id(216), school2 = id(217);
  await seed('organizations', { id: school2, tenant_id: tenant, type: 'school', is_active: true });
  await seed('users', { id: approver });
  await seed('course_materials', {
    id: draft, tenant_id: tenant, organization_id: school, course_id: course, material_type: 'link',
    title: 'Draft link', uploaded_by: author, source_kind: 'external',
    external_url: 'https://learning.example/draft', publication_state: 'draft', publication_version_no: 0,
  });
  for (const [n, subject] of [[218, material], [219, draft]])
    await seed('lms_media_representations', {
      id: id(n), tenant_id: tenant, organization_id: school, material_id: subject, profile_id: 'profile-1',
      codec: 'h264', container: 'mp4', byte_size: 10, operation_id: 'lms.media.representation.record',
    });
  for (const [n, owner] of [[220, school], [221, school2]])
    await seed('lms_discussion_policy_versions', {
      id: id(n), tenant_id: tenant, organization_id: owner, version: 1, operation_id: 'lms.discussion.policy.publish',
    });
  await seed('lms_completion_evidence', {
    id: id(222), tenant_id: tenant, organization_id: school, course_id: course, module_id: id(223),
    learner_id: id(224), evidence_version: 1, source: 'school-rule', operation_id: 'lms.completion.evidence.record',
  });
  await db.exec('SET session_replication_role = origin');

  const custody = /lms\.material_source_custody/;
  const appendOnly = /lms\.append_only/;
  const own = `WHERE id = '${material}'`;
  for (const [name, statement, refusal] of [
    ['published material source rewrite', `UPDATE public.course_materials SET external_url = 'https://other.example/x' ${own}`, custody],
    ['published material object swap', `UPDATE public.course_materials SET source_kind = 'object', file_url = 'other', external_url = NULL ${own}`, custody],
    ['published material file_url rewrite', `UPDATE public.course_materials SET file_url = 'school/other-object.pdf' WHERE id = '${objectMaterial}'`, custody],
    ['published material removal', `DELETE FROM public.course_materials ${own}`, custody],
    ['published material truncate', `TRUNCATE public.course_materials CASCADE`, /lms\.material_source_custody|lms\.append_only/],
    ['media representation rewrite', `UPDATE public.lms_media_representations SET codec = 'vp9' WHERE id = '${id(218)}'`, appendOnly],
    ['media representation removal', `DELETE FROM public.lms_media_representations WHERE id = '${id(218)}'`, appendOnly],
    ['discussion policy rewrite', `UPDATE public.lms_discussion_policy_versions SET appeal_window_days = 9`, appendOnly],
    ['discussion policy removal', `DELETE FROM public.lms_discussion_policy_versions WHERE id = '${id(220)}'`, appendOnly],
    ['completion evidence rewrite', `UPDATE public.lms_completion_evidence SET source = 'other'`, appendOnly],
    ['completion evidence removal', `DELETE FROM public.lms_completion_evidence`, appendOnly],
    ['discussion policy truncate', `TRUNCATE public.lms_discussion_policy_versions`, appendOnly],
    ['completion evidence truncate', `TRUNCATE public.lms_completion_evidence`, appendOnly],
    ['media representation truncate', `TRUNCATE public.lms_media_representations`, appendOnly],
  ]) {
    await assert.rejects(db.exec(statement), refusal, `${name} was not refused`);
    console.log(`LMS_CUSTODY_HELD ${name}`);
  }

  // What must keep working: withdrawal, a title edit, an erasure of the
  // uploader reference, a draft discard and a school removal cascade.
  const works = async (name, statement, rows = 1) => {
    const result = await db.query(statement);
    assert.equal(result.affectedRows, rows, name);
    console.log(`LMS_CUSTODY_ALLOWS ${name}`);
  };
  await works('published material title edit', `UPDATE public.course_materials SET title = 'Renamed' ${own}`);
  await works('withdrawal', `UPDATE public.course_materials SET publication_state = 'withdrawn', publication_version_no = 2 ${own}`);
  await works('uploader reference change', `UPDATE public.course_materials SET uploaded_by = '${approver}' ${own}`);
  await assert.rejects(db.exec(`DELETE FROM public.course_materials ${own}`), custody);
  console.log('LMS_CUSTODY_HELD withdrawn material removal');
  await works('draft source edit', `UPDATE public.course_materials SET external_url = 'https://learning.example/d2' WHERE id = '${draft}'`);
  await works('draft discard', `DELETE FROM public.course_materials WHERE id = '${draft}'`);
  const left = await db.query('SELECT id FROM public.lms_media_representations WHERE material_id = $1', [draft]);
  assert.equal(left.rows.length, 0);
  console.log('LMS_CUSTODY_ALLOWS draft representation cascade');
  await works('school removal cascade', `DELETE FROM public.organizations WHERE id = '${school2}'`);
  const gone = await db.query('SELECT id FROM public.lms_discussion_policy_versions WHERE organization_id = $1', [school2]);
  assert.equal(gone.rows.length, 0);

  // The governed record lifecycles through real Prisma SQL (FR-013.a, .b, FR-002.a).
  await db.exec('SET session_replication_role = replica');
  await seed('users', { id: author, email: 'drafter@example.invalid' }); // the audit actor
  await db.exec('SET session_replication_role = origin');
  const { LmsGovernedRecordsService } = require('./governed-records/lms-governed-records.service');
  const { quizProofKindsInForce } = require('./governed-records/lms-governed-in-force.helper');
  const { LmsDiscussionRetentionService } = require('./lms-discussion-retention.service');
  const { LmsDiscussionTransitionEngine } = require('./lms-discussion-transition.engine');
  const redacted = [];
  const contributions = {
    findContribution: async (_tx, _tenant, _schools, found) => ({ id: found, authorId: id(230) }),
    redactContribution: async (_tx, _tenant, _school, found) => redacted.push(found) > 0,
  };
  const records = new LmsGovernedRecordsService(
    prisma,
    { requireNamedApprover: async () => {}, isCurrentStaff: async () => true },
    contributions,
    { isAdmitted: async () => true },
  );
  const drafter = { tenantId: tenant, schoolId: school, personId: author };
  const publisher = { ...drafter, personId: approver };
  let intent = 0;
  const publish = async (family, action, payload, baseVersion = 0) => {
    const draft = await records.draft(drafter, family, {
      intentId: `intent-${++intent}`, baseVersion, action, reason: 'Review', evidenceRef: 'evidence-1', payload,
    });
    return records.publish(publisher, family, draft.id, { intentId: `publish-${intent}` });
  };
  const held = id(231), free = id(232);
  await publish('discussion-holds', 'place', { contributionId: held, holdRef: 'case-1' });
  const plan = await publish('discussion-retention', 'approve', {
    planKey: id(233), policyRef: 'policy-v1',
    items: [{ kind: 'contribution', contributionId: held }, { kind: 'contribution', contributionId: free }],
  });
  const stored = await db.query('SELECT record_ref FROM public.lms_governed_records WHERE id = $1', [plan.id]);
  const executor = new LmsDiscussionRetentionService(new LmsDiscussionTransitionEngine(prisma), contributions);
  const run = await executor.execute(
    { tenantId: tenant, actorId: approver, organizationIds: [school] },
    stored.rows[0].record_ref,
    { intent_id: id(234) },
  );
  assert.deepEqual([run.completed, run.excepted, redacted], [1, 1, [free]]);
  console.log('LMS_GOVERNED_WRITES purge completed=1 excepted=hold');
  await publish('discussion-holds', 'release', { contributionId: held, holdRef: 'case-1' }, 1);
  const released = await db.query('SELECT count(*)::int AS n FROM public.lms_discussion_holds WHERE released_at IS NOT NULL');
  assert.equal(released.rows[0].n, 1);
  console.log('LMS_GOVERNED_WRITES hold released');
  const proof = { profileId: 'profile-1', proofKind: 'anti_replay', receiptRef: 'receipt-1' };
  await publish('offline-quiz-proofs', 'record', proof);
  assert.deepEqual(await quizProofKindsInForce(prisma, tenant, school, 'profile-1'), ['anti_replay']);
  await publish('offline-quiz-proofs', 'withdraw', proof, 1);
  await publish('offline-quiz-proofs', 'record', { ...proof, receiptRef: 'receipt-2' }, 2);
  console.log('LMS_GOVERNED_WRITES proof recorded withdrawn recorded');
  for (const [table, privilege] of [
    ['lms_governed_records', 'INSERT'], ['lms_discussion_holds', 'UPDATE'],
    ['lms_discussion_retention_plans', 'INSERT'], ['lms_discussion_retention_plan_items', 'INSERT'],
    ['lms_offline_quiz_proofs', 'INSERT'],
  ]) {
    const can = await db.query(`SELECT has_table_privilege('service_role', $1, $2) AS ok`, [`public.${table}`, privilege]);
    assert.equal(can.rows[0].ok, true, `service_role ${privilege} ${table}`);
  }
  const denied = await db.query(`SELECT has_table_privilege('service_role', 'public.lms_governed_records', 'UPDATE') AS ok`);
  assert.equal(denied.rows[0].ok, false);
  console.log('LMS_GOVERNED_WRITES service_role grants');
  for (const [name, statement] of [
    ['governed record rewrite', `UPDATE public.lms_governed_records SET reason = 'other'`],
    ['governed record removal', `DELETE FROM public.lms_governed_records`],
    ['governed record truncate', `TRUNCATE public.lms_governed_records CASCADE`],
  ]) {
    await assert.rejects(db.exec(statement), appendOnly, `${name} was not refused`);
    console.log(`LMS_CUSTODY_HELD ${name}`);
  }

  // The requester's stored draft of an access decision (FR-003, two people).
  const { LmsAccessDraftService } = require('./access-grants/access-draft.service');
  const { requireAccessDraft } = require('./access-grants/access-draft-check');
  const drafts = new LmsAccessDraftService(prisma, { isAdmitted: async () => true });
  const requester = { tenantId: tenant, organizationId: school, userId: author };
  const asked = {
    intentId: 'draft-intent-1', baseVersion: 0, requestedBy: author, reason: 'Review',
    evidenceRef: 'evidence-1', provenanceRef: 'provenance-1',
    effectiveFrom: new Date(past), effectiveUntil: new Date(future),
    family: 'lms_accommodation',
    values: { purposes: [], projections: [], accommodationRules: ['rule-1'] },
  };
  await drafts.policy(requester, asked);
  const relied = (input) => prisma.$transaction((tx) => requireAccessDraft(
    tx, { ...requester, userId: approver }, 'lms.access.policy.publish', input,
  ));
  await relied(asked);
  await assert.rejects(relied({ ...asked, reason: 'Other' }), /not available/);
  console.log('LMS_ACCESS_DRAFT stored matched changed=refused');
  const privilege = async (role, kind) => (await db.query(
    `SELECT has_table_privilege($1, 'public.lms_access_decision_drafts', $2) AS ok`, [role, kind],
  )).rows[0].ok;
  for (const [role, kind, held] of [
    ['service_role', 'SELECT', true], ['service_role', 'INSERT', true],
    ['service_role', 'UPDATE', false], ['service_role', 'DELETE', false],
    ['anon', 'SELECT', false], ['authenticated', 'INSERT', false],
  ])
    assert.equal(await privilege(role, kind), held, `${role} ${kind}`);
  console.log('LMS_ACCESS_DRAFT grants');
  for (const [name, statement] of [
    ['access draft rewrite', `UPDATE public.lms_access_decision_drafts SET intent_id = 'other'`],
    ['access draft removal', `DELETE FROM public.lms_access_decision_drafts`],
    ['access draft truncate', `TRUNCATE public.lms_access_decision_drafts`],
  ]) {
    await assert.rejects(db.exec(statement), /LMS\.ACCESS\.APPEND_ONLY/, `${name} was not refused`);
    console.log(`LMS_CUSTODY_HELD ${name}`);
  }
} finally {
  await prisma.$disconnect();
  await pool.end();
  await db.close();
}
