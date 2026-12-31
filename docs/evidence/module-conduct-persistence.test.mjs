// Docker-free storage proof. Never applies anything to a network database.
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { join } from 'node:path';
import test, { after } from 'node:test';
import { replayChain, expectedColumns, actualColumns, compare } from '../../scripts/lib/pglite-whole-chain-replay.mjs';
import { readFileSync } from 'node:fs';
const migration = '20261222106000_conduct_grant_withdrawal_and_transitions.sql';
const run = replayChain(join(process.cwd(), 'supabase/migrations'));
after(async () => (await run).db.close());
const hex = 'a'.repeat(64);
const uuid = () => randomUUID();
const defaults = { uuid, text: () => 'x', 'character varying': () => 'x', character: (c) => 'a'.repeat(c.character_maximum_length ?? 1),
  integer: () => 1, smallint: () => 1, bigint: () => 1, numeric: () => 1, boolean: () => true,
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
const FAMILIES = { purpose: 'conduct.purpose_grants', safety: 'conduct.safety_appointments', retention: 'conduct.retention_appointments' };
/** A feature 30 school nomination of the actor with its reasoned ISSUED event. */
async function nominate(db, f, family) {
  const id = uuid();
  const intent = uuid();
  const from = '2026-01-01T00:00:00Z';
  await db.exec('BEGIN');
  await insert(db, 'access_grants', { id, tenant_id: f.tenant, organization_id: f.school, principal_id: f.actor,
    scope_kind: 'SCHOOL', operations: [`school.named_approver.${family}`], effective_from: from,
    effective_to: new Date(Date.now() + 365 * 86_400_000).toISOString(), status: 'ACTIVE', granted_by: f.recipient, intent_id: intent, request_digest: hex,
    grant_key: id.replaceAll('-', '').padEnd(64, '0') });
  await parent(db, 'access_grant_events', { tenant_id: f.tenant, organization_id: f.school, grant_id: id, kind: 'ISSUED',
    actor_id: f.recipient, effective_at: from, intent_id: intent, request_digest: hex, reason: 'School appointment recorded',
    from_version: null, to_version: 1 });
  await db.exec('COMMIT');
  return id;
}
async function fixture(db) {
  const f = { tenant: uuid(), school: uuid(), otherSchool: uuid(), actor: uuid(), recipient: uuid(), policy: uuid() };
  // Parent identities only; never disable a trigger on any Conduct or grant write.
  await db.exec('SET session_replication_role=replica');
  try {
    await parent(db, 'tenants', { id: f.tenant, slug: `t-${f.tenant}` });
    for (const id of [f.school, f.otherSchool]) await parent(db, 'organizations', { id, tenant_id: f.tenant, type: 'school' });
    for (const id of [f.actor, f.recipient]) await parent(db, 'users', { id, tenant_id: f.tenant, email: `${id}@example.test` });
  } finally { await db.exec('SET session_replication_role=origin'); }
  await insert(db, 'conduct_policy_versions', { id: f.policy, tenant_id: f.tenant, organization_id: f.school,
    jurisdiction: 'school-policy-fixture', effective_from: '2026-01-01T00:00:00Z', allowed_outcome_types: ['support_plan'] });
  f.mandates = {};
  for (const [prefix, family] of Object.entries(FAMILIES)) f.mandates[prefix] = await nominate(db, f, family);
  return f;
}
async function receipt(db, f, kind, id, from, to, overrides = {}) {
  const intent = overrides.intent_id ?? uuid();
  const audit = await insert(db, 'audit_logs', { tenant_id: f.tenant, school_id: f.school, user_id: f.actor,
    action: `conduct.${kind}`, resource_type: kind.startsWith('purpose.') ? 'conduct_purpose_grant' : 'conduct_safety_assignment',
    resource_id: id, status: 'success', intent_id: intent, outcome_version: to });
  return insert(db, 'conduct_authority_events', { tenant_id: f.tenant, organization_id: f.school, intent_id: intent, request_digest: hex,
    kind, purpose_grant_id: kind.startsWith('purpose.') ? id : null, assignment_id: kind.startsWith('purpose.') ? null : id,
    from_version: from, to_version: to, actor_id: f.actor, authority_grant_id: f.mandates[kind.split('.')[0]], authority_version: 1, policy_version_id: f.policy,
    reason_code: 'school_policy', audit_log_id: audit.id, ...overrides });
}
async function grant(db, f, { renewed_from_id = null, version = 1, principal_id = f.recipient, expires_at = new Date(Date.now() + 86_400_000).toISOString() } = {}) {
  return insert(db, 'conduct_purpose_grants', { tenant_id: f.tenant, organization_id: f.school, principal_id,
    partition: 'witness', reason_code: 'school_policy', granted_by: f.actor, expires_at, version, renewed_from_id,
    policy_version_id: f.policy, authority_grant_id: f.mandates.purpose });
}
async function transaction(db, fn) {
  await db.exec('BEGIN');
  try { const result = await fn(); await db.exec('COMMIT'); return result; }
  catch (error) { await db.exec('ROLLBACK'); throw error; }
}

test('whole migration chain and all changed Prisma columns agree', async () => {
  const { db, files, failures } = await run;
  assert.ok(files.includes(migration));
  assert.deepEqual(failures, []);
  const models = expectedColumns(readFileSync('backend/prisma/schema.prisma', 'utf8')).models.filter((m) =>
    ['conduct_purpose_grants', 'conduct_purpose_withdrawals', 'conduct_safety_assignments', 'conduct_authority_events', 'access_grants'].includes(m.table));
  assert.equal(models.length, 5);
  assert.deepEqual(compare({ models }, await actualColumns(db)).mismatches, []);
  console.log(`CONDUCT PGLITE: ${files.length} migrations replayed; 0 failures; 5 changed models match`);
});

test('purpose issue, renewal and exact withdrawal commit with immutable events and atomic audit', async () => {
  const { db } = await run; const f = await fixture(db);
  const old = await transaction(db, async () => { const g = await grant(db, f); await receipt(db, f, 'purpose.issue', g.id, 0, 1); return g; });
  const next = await transaction(db, async () => { const g = await grant(db, f, { renewed_from_id: old.id, version: 2 }); await receipt(db, f, 'purpose.renew', g.id, 1, 2); return g; });
  await transaction(db, async () => {
    await insert(db, 'conduct_purpose_withdrawals', { tenant_id: f.tenant, organization_id: f.school, grant_id: old.id, withdrawn_by: f.actor });
    await receipt(db, f, 'purpose.withdraw', old.id, 1, 1);
  });
  const live = (await db.query(`SELECT g.id FROM public.conduct_purpose_grants g WHERE tenant_id=$1 AND organization_id=$2 AND principal_id=$3
    AND (expires_at IS NULL OR expires_at > now()) AND NOT EXISTS (SELECT 1 FROM public.conduct_purpose_withdrawals w
      WHERE w.grant_id=g.id AND w.tenant_id=g.tenant_id AND w.organization_id=g.organization_id) LIMIT 100`, [f.tenant, f.school, f.recipient])).rows;
  assert.deepEqual(live.map((r) => r.id), [next.id]);
  await assert.rejects(db.exec(`UPDATE public.conduct_purpose_grants SET expires_at=now() WHERE id='${old.id}'`), /append-only/);
  for (const table of ['conduct_purpose_withdrawals', 'conduct_authority_events']) {
    await assert.rejects(db.exec(`UPDATE public.${table} SET created_at=now()`), /append-only/);
    await assert.rejects(db.exec(`DELETE FROM public.${table}`), /append-only/);
    await assert.rejects(db.exec(`TRUNCATE public.${table}`), /append-only/);
  }
  console.log('CONDUCT PGLITE: issue/renew/withdraw writes persisted; next read retains only the independent live grant');
});

test('missing audit, wrong school, duplicate withdrawal and self grant refuse atomically', async () => {
  const { db } = await run; const f = await fixture(db);
  await assert.rejects(transaction(db, () => grant(db, f)), /event and scoped audit required/);
  assert.equal((await db.query('SELECT id FROM public.conduct_purpose_grants WHERE tenant_id=$1 AND organization_id=$2', [f.tenant, f.school])).rows.length, 0);
  await assert.rejects(transaction(db, () => grant(db, f, { principal_id: f.actor })), /no_self/);
  const old = await transaction(db, async () => { const g = await grant(db, f); await receipt(db, f, 'purpose.issue', g.id, 0, 1); return g; });
  await assert.rejects(transaction(db, () => insert(db, 'conduct_purpose_withdrawals', {
    tenant_id: f.tenant, organization_id: f.otherSchool, grant_id: old.id, withdrawn_by: f.actor })), /foreign key/);
  await transaction(db, async () => { await insert(db, 'conduct_purpose_withdrawals', {
    tenant_id: f.tenant, organization_id: f.school, grant_id: old.id, withdrawn_by: f.actor }); await receipt(db, f, 'purpose.withdraw', old.id, 1, 1); });
  await assert.rejects(transaction(db, () => insert(db, 'conduct_purpose_withdrawals', {
    tenant_id: f.tenant, organization_id: f.school, grant_id: old.id, withdrawn_by: f.actor })), /conduct_purpose_withdrawals_grant_key/);
  console.log('CONDUCT PGLITE: missing-receipt/self/sibling-school/duplicate-withdrawal writes refused without partial effects');
});

test('one tenant intent cannot create a second effect in another independently authorized school', async () => {
  const { db } = await run; const first = await fixture(db);
  const second = { ...first, school: first.otherSchool, policy: uuid() };
  await insert(db, 'conduct_policy_versions', { id: second.policy, tenant_id: second.tenant, organization_id: second.school,
    jurisdiction: 'school-policy-fixture', effective_from: '2026-01-01T00:00:00Z', allowed_outcome_types: ['support_plan'] });
  second.mandates = { purpose: await nominate(db, second, FAMILIES.purpose) };
  const intent = uuid();
  await transaction(db, async () => { const g = await grant(db, first); await receipt(db, first, 'purpose.issue', g.id, 0, 1, { intent_id: intent }); });
  await assert.rejects(transaction(db, async () => {
    const g = await grant(db, second); await receipt(db, second, 'purpose.issue', g.id, 0, 1, { intent_id: intent });
  }), /conduct_authority_events_intent_key/);
  assert.equal((await db.query('SELECT id FROM public.conduct_purpose_grants WHERE tenant_id=$1 AND organization_id=$2',
    [second.tenant, second.school])).rows.length, 0);
  console.log('CONDUCT PGLITE: same tenant intent in a different authorized school refused; second effect rolled back');
});

test('both safety and retention projections require versioned transitions and immutable audit history', async () => {
  const { db } = await run; const f = await fixture(db);
  for (const [family, capability] of [['safety', 'conduct_safety_authority'], ['retention', 'conduct_retention_operator']]) {
    const row = await transaction(db, async () => {
      const a = await insert(db, 'conduct_safety_assignments', { tenant_id: f.tenant, organization_id: f.school, user_id: f.recipient,
        capability, granted_by: f.actor, policy_version_id: f.policy, authority_grant_id: f.mandates[family] });
      await receipt(db, f, `${family}.appoint`, a.id, 0, 1); return a;
    });
    await transaction(db, async () => {
      const changed = await db.query(`UPDATE public.conduct_safety_assignments SET revoked_at=now(), version=version+1
        WHERE id=$1 AND tenant_id=$2 AND organization_id=$3 AND version=1 AND revoked_at IS NULL RETURNING id`, [row.id, f.tenant, f.school]);
      assert.equal(changed.rows.length, 1); await receipt(db, f, `${family}.revoke`, row.id, 1, 2);
    });
    await transaction(db, async () => {
      const stale = await db.query(`UPDATE public.conduct_safety_assignments SET revoked_at=NULL, version=version+1
        WHERE id=$1 AND tenant_id=$2 AND organization_id=$3 AND version=1 RETURNING id`, [row.id, f.tenant, f.school]);
      assert.equal(stale.rows.length, 0);
      const changed = await db.query(`UPDATE public.conduct_safety_assignments SET revoked_at=NULL, version=version+1
        WHERE id=$1 AND tenant_id=$2 AND organization_id=$3 AND version=2 AND revoked_at IS NOT NULL RETURNING id`, [row.id, f.tenant, f.school]);
      assert.equal(changed.rows.length, 1); await receipt(db, f, `${family}.reinstate`, row.id, 2, 3);
    });
    assert.equal((await db.query('SELECT version FROM public.conduct_safety_assignments WHERE id=$1', [row.id])).rows[0].version, 3);
    const events = (await db.query(`SELECT kind FROM public.conduct_authority_events WHERE assignment_id=$1 ORDER BY to_version`, [row.id])).rows;
    assert.deepEqual(events.map((e) => e.kind), [`${family}.appoint`, `${family}.revoke`, `${family}.reinstate`]);
    await assert.rejects(db.query('UPDATE public.conduct_safety_assignments SET revoked_at=now() WHERE id=$1', [row.id]), /version or state/);
    await assert.rejects(db.query('DELETE FROM public.conduct_safety_assignments WHERE id=$1', [row.id]), /cannot be deleted/);
  }
  for (const role of ['anon', 'authenticated']) {
    await db.exec(`SET ROLE ${role}`);
    for (const table of ['conduct_purpose_withdrawals', 'conduct_authority_events']) await assert.rejects(db.exec(`SELECT * FROM public.${table}`), /permission denied/);
    await db.exec('RESET ROLE');
  }
  console.log('CONDUCT PGLITE: safety+retention appoint/revoke/reinstate persisted at version 3; stale CAS refused; direct client roles denied');
});
