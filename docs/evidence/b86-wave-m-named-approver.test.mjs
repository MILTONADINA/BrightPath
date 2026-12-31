// Docker-free storage proof (feature 60 FR-022): the event guard admits only the
// school's live nomination for the step's family. Never touches a network database.
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { join } from 'node:path';
import test, { after } from 'node:test';
import { replayChain } from '../../scripts/lib/pglite-whole-chain-replay.mjs';

const run = replayChain(join(process.cwd(), 'supabase/migrations'));
after(async () => (await run).db.close());
const hex = 'a'.repeat(64);
const defaults = { uuid: randomUUID, text: () => 'x', 'character varying': () => 'x',
  character: (c) => 'a'.repeat(c.character_maximum_length ?? 1), integer: () => 1, smallint: () => 1,
  bigint: () => 1, numeric: () => 1, boolean: () => true,
  'timestamp with time zone': () => new Date().toISOString(), 'timestamp without time zone': () => new Date().toISOString(),
  date: () => new Date().toISOString().slice(0, 10), jsonb: () => '{}', json: () => '{}', ARRAY: () => '{}' };

async function insert(db, table, row) {
  const cols = Object.keys(row);
  return (await db.query(`INSERT INTO public.${table} (${cols.join(',')}) VALUES (${cols.map((_, i) => `$${i + 1}`).join(',')}) RETURNING *`, Object.values(row))).rows[0];
}
async function parent(db, table, values) {
  const { rows } = await db.query(`SELECT column_name, data_type, character_maximum_length FROM information_schema.columns
    WHERE table_schema='public' AND table_name=$1 AND is_nullable='NO' AND column_default IS NULL AND is_generated='NEVER'`, [table]);
  const row = { ...values };
  for (const c of rows) if (!(c.column_name in row)) {
    assert.ok(defaults[c.data_type], `missing placeholder ${table}.${c.column_name}`);
    row[c.column_name] = defaults[c.data_type](c);
  }
  return insert(db, table, row);
}
async function transaction(db, fn) {
  await db.exec('BEGIN');
  try { const result = await fn(); await db.exec('COMMIT'); return result; }
  catch (error) { await db.exec('ROLLBACK'); throw error; }
}
async function fixture(db) {
  const f = { tenant: randomUUID(), school: randomUUID(), actor: randomUUID(), recipient: randomUUID(),
    admin: randomUUID(), other: randomUUID(), policy: randomUUID() };
  // Parent identities only; never disable a trigger on any Conduct or grant write.
  await db.exec('SET session_replication_role=replica');
  try {
    await parent(db, 'tenants', { id: f.tenant, slug: `t-${f.tenant}` });
    await parent(db, 'organizations', { id: f.school, tenant_id: f.tenant, type: 'school' });
    for (const id of [f.actor, f.recipient, f.admin, f.other]) await parent(db, 'users', { id, tenant_id: f.tenant, email: `${id}@example.test` });
  } finally { await db.exec('SET session_replication_role=origin'); }
  await insert(db, 'conduct_policy_versions', { id: f.policy, tenant_id: f.tenant, organization_id: f.school,
    jurisdiction: 'school-policy-fixture', effective_from: '2026-01-01T00:00:00Z', allowed_outcome_types: ['support_plan'] });
  return f;
}
/** A feature 30 nomination with its reasoned ISSUED event, as the school writes it. */
async function nominate(db, f, family, overrides = {}) {
  const intent = randomUUID();
  const from = overrides.effective_from ?? '2026-01-01T00:00:00Z';
  return transaction(db, async () => {
    const grant = await insert(db, 'access_grants', { id: randomUUID(), tenant_id: f.tenant, organization_id: f.school,
      principal_id: f.actor, scope_kind: 'SCHOOL', operations: [`school.named_approver.${family}`], status: 'ACTIVE',
      effective_from: from, effective_to: new Date(Date.now() + 365 * 86_400_000).toISOString(), granted_by: f.admin, intent_id: intent,
      request_digest: hex, grant_key: randomUUID().replaceAll('-', '').padEnd(64, '0'), ...overrides });
    await parent(db, 'access_grant_events', { tenant_id: f.tenant, organization_id: f.school, grant_id: grant.id,
      kind: 'ISSUED', actor_id: f.admin, effective_at: from, intent_id: intent, request_digest: hex,
      reason: 'School appointment recorded', from_version: null, to_version: 1 });
    return grant;
  });
}
/** The pre-nomination shape: a conduct.* operation grant bound to a purpose. */
async function legacyMandate(db, f, kind, target) {
  return insert(db, 'access_grants', { id: randomUUID(), tenant_id: f.tenant, organization_id: f.school, principal_id: f.actor,
    scope_kind: 'SCHOOL', operations: [`conduct.${kind}`], purposes: [`conduct:${f.policy}:${target}`], status: 'ACTIVE',
    effective_from: '2026-01-01T00:00:00Z', granted_by: f.admin, intent_id: randomUUID(), request_digest: hex,
    grant_key: randomUUID().replaceAll('-', '').padEnd(64, '0') });
}
async function event(db, f, kind, id, mandate, overrides = {}) {
  const audit = await insert(db, 'audit_logs', { tenant_id: f.tenant, school_id: f.school, user_id: f.actor,
    action: `conduct.${kind}`, resource_type: 'x', resource_id: id, status: 'success', intent_id: randomUUID(), outcome_version: 1 });
  return insert(db, 'conduct_authority_events', { tenant_id: f.tenant, organization_id: f.school, intent_id: randomUUID(),
    request_digest: hex, kind, purpose_grant_id: kind.startsWith('purpose.') ? id : null,
    assignment_id: kind.startsWith('purpose.') ? null : id, from_version: 0, to_version: 1, actor_id: f.actor,
    authority_grant_id: mandate.id, authority_version: 1, policy_version_id: f.policy, reason_code: 'school_policy',
    audit_log_id: audit.id, ...overrides });
}
const STEPS = [
  ['purpose.issue', 'conduct.purpose_grants', 'witness'],
  ['safety.appoint', 'conduct.safety_appointments', 'conduct_safety_authority'],
  ['retention.appoint', 'conduct.retention_appointments', 'conduct_retention_operator'],
];
/** Writes the step's row and its event in one transaction, under `mandate`.
 * `row` and `receipt` change columns of the row and of its event. */
function step(db, f, [kind, , target], mandate, { row: changed = {}, receipt = {} } = {}) {
  return transaction(db, async () => {
    const row = kind === 'purpose.issue'
      ? await insert(db, 'conduct_purpose_grants', { tenant_id: f.tenant, organization_id: f.school, principal_id: f.recipient,
          partition: target, reason_code: 'school_policy', granted_by: f.actor, expires_at: new Date(Date.now() + 365 * 86_400_000).toISOString(),
          policy_version_id: f.policy, authority_grant_id: mandate.id, ...changed })
      : await insert(db, 'conduct_safety_assignments', { tenant_id: f.tenant, organization_id: f.school, user_id: f.recipient,
          capability: target, granted_by: f.actor, policy_version_id: f.policy, authority_grant_id: mandate.id, ...changed });
    await event(db, f, kind, row.id, mandate, receipt);
    return row;
  });
}
const REFUSED = /conduct school-named approver required/;

test('the whole chain replays with no failed migration', async () => {
  const { failures } = await run;
  assert.deepEqual(failures, []);
});

for (const spec of STEPS) {
  const [kind, family, target] = spec;
  test(`${kind}: the school's ${family} nomination commits the step`, async () => {
    const { db } = await run; const f = await fixture(db);
    const row = await step(db, f, spec, await nominate(db, f, family));
    assert.ok(row.id);
  });
  test(`${kind}: a conduct.* operation grant is not a school nomination`, async () => {
    const { db } = await run; const f = await fixture(db);
    await assert.rejects(step(db, f, spec, await legacyMandate(db, f, kind, target)), REFUSED);
  });
  test(`${kind}: another family's, an ended or a revoked nomination is refused`, async () => {
    const { db } = await run; const f = await fixture(db);
    const other = STEPS.find((s) => s[1] !== family)[1];
    await assert.rejects(step(db, f, spec, await nominate(db, f, other)), REFUSED);
    const ended = await nominate(db, f, family, { effective_from: '2025-01-01T00:00:00Z', effective_to: '2025-02-01T00:00:00Z' });
    await assert.rejects(step(db, f, spec, ended), REFUSED);
    const revoked = await nominate(db, f, family);
    const intent = randomUUID(); const at = new Date().toISOString();
    await transaction(db, async () => {
      await parent(db, 'access_grant_revocations', { tenant_id: f.tenant, organization_id: f.school, grant_id: revoked.id,
        revoked_by: f.admin, revoked_at: at, intent_id: intent, request_digest: hex, reason: 'Appointment ended' });
      await parent(db, 'access_grant_events', { tenant_id: f.tenant, organization_id: f.school, grant_id: revoked.id,
        kind: 'REVOKED', actor_id: f.admin, effective_at: at, intent_id: intent, request_digest: hex,
        reason: 'Appointment ended', from_version: 1, to_version: 1 });
    });
    await assert.rejects(step(db, f, spec, revoked), REFUSED);
  });
}

// Each case below differs from the admitted step in one thing only, so it fails
// if the guard's predicate for that one thing is removed.
for (const spec of STEPS) {
  const [kind, family, target] = spec;
  test(`${kind}: another person's nomination is not the actor's`, async () => {
    const { db } = await run; const f = await fixture(db);
    const theirs = await nominate(db, f, family, { principal_id: f.other });
    await assert.rejects(step(db, f, spec, theirs), REFUSED);
  });
  test(`${kind}: the pinned grant itself must be the nomination, not another of the actor`, async () => {
    const { db } = await run; const f = await fixture(db);
    await nominate(db, f, family);
    await assert.rejects(step(db, f, spec, await legacyMandate(db, f, kind, target)), REFUSED);
  });
  test(`${kind}: a stale nomination version is refused`, async () => {
    const { db } = await run; const f = await fixture(db);
    const mandate = await nominate(db, f, family);
    await assert.rejects(step(db, f, spec, mandate, { receipt: { authority_version: 2 } }), REFUSED);
  });
  test(`${kind}: a nomination that has not started is refused`, async () => {
    const { db } = await run; const f = await fixture(db);
    const later = new Date(Date.now() + 86_400_000).toISOString();
    const mandate = await nominate(db, f, family, { effective_from: later });
    await assert.rejects(step(db, f, spec, mandate), REFUSED);
  });
  test(`${kind}: the actor is never the subject of the step`, async () => {
    const { db } = await run; const f = await fixture(db);
    const mandate = await nominate(db, f, family);
    const own = kind === 'purpose.issue' ? { principal_id: f.actor, granted_by: f.other }
      : { user_id: f.actor, granted_by: f.other };
    await assert.rejects(step(db, f, spec, mandate, { row: own }), /conduct no-self or event version violation/);
  });
}
for (const [held, asKind, family] of [
  ['conduct_safety_authority', 'retention.appoint', 'conduct.retention_appointments'],
  ['conduct_retention_operator', 'safety.appoint', 'conduct.safety_appointments'],
]) {
  test(`a ${asKind} receipt cannot cover a ${held} row`, async () => {
    const { db } = await run; const f = await fixture(db);
    const spec = STEPS.find((s) => s[0] === asKind);
    const mandate = await nominate(db, f, family);
    await assert.rejects(step(db, f, spec, mandate, { row: { capability: held } }), /conduct capabilities stay separate/);
  });
}
