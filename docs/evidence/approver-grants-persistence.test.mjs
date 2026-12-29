// In-process persistence proof: whole committed migration chain, then the real
// Nest application services through a parameterized Prisma-shaped SQL transport.
// This is not proof of inter-connection PostgreSQL advisory-lock contention.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomUUID } from 'node:crypto';
import test, { after } from 'node:test';
import { setTimeout as sleep } from 'node:timers/promises';
import { replayChain } from '../../scripts/lib/pglite-whole-chain-replay.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const require = createRequire(join(root, 'backend/package.json'));
require('ts-node').register({ transpileOnly: true, project: join(root, 'backend/tsconfig.json') });
const { ApproverGrantsService } = require(join(root, 'backend/src/approver-grants/approver-grants.service.ts'));
const { NamedApproverService } = require(join(root, 'backend/src/approver-grants/named-approver.service.ts'));
const { APPROVER_FAMILIES } = require(join(root, 'backend/src/approver-grants/approver-families.ts'));
const source = (path) => require(join(root, 'backend/src', path));
const { endErasedTenantGrants } = source('gdpr/gdpr-canonical-membership.helper.ts');
const { runExitFence } = source('auth/principal-exit-fence.helper.ts');
const { nominationPage } = source('approver-grants/approver-nominations-read.helper.ts');
const replay = replayChain(join(root, 'supabase/migrations'));
after(async () => (await replay).db.close());

const quote = (name) => {
  assert.match(name, /^[a-z_]+$/);
  return `"${name}"`;
};
function filter(where, values) {
  return Object.entries(where ?? {}).map(([name, condition]) => {
    if (name === 'AND' || name === 'OR') return `(${condition.map((part) => filter(part, values)).join(` ${name} `)})`;
    if (condition === null) return `${quote(name)} IS NULL`;
    if (condition && typeof condition === 'object' && !(condition instanceof Date) && !Array.isArray(condition)) {
      return Object.entries(condition).map(([op, bound]) => {
        if (op === 'in') {
          // Prisma accepts an empty list and matches nothing; SQL has no "IN ()".
          if (bound.length === 0) return 'FALSE';
          const parameters = bound.map((value) => { values.push(value); return `$${values.length}`; });
          return `${quote(name)} IN (${parameters.join(',')})`;
        }
        if (op === 'hasSome') { values.push(bound); return `${quote(name)} && $${values.length}`; }
        if (op === 'not' && bound === null) return `${quote(name)} IS NOT NULL`;
        const operator = { lte: '<=', gt: '>', equals: '=', not: '<>' }[op];
        assert.ok(operator, `unmodelled operator ${op}`);
        values.push(bound); return `${quote(name)} ${operator} $${values.length}`;
      }).join(' AND ');
    }
    values.push(condition); return `${quote(name)} = $${values.length}`;
  }).join(' AND ') || 'TRUE';
}
function transport(sql, rootDb = sql) {
  const client = {};
  for (const table of ['access_grants', 'access_grant_revocations', 'access_grant_events',
    'access_duty_conflicts', 'profiles', 'organizations', 'user_roles', 'audit_logs',
    'access_exit_work_items']) {
    const read = async (args, first = false) => {
      const values = [];
      const where = filter(args.where, values);
      const select = args.select ? Object.keys(args.select).filter((name) => args.select[name]).map(quote).join(',') : '*';
      const order = args.orderBy ? ` ORDER BY ${Object.entries(args.orderBy).map(([key, value]) => {
        assert.equal(value, 'asc'); return `${quote(key)} ASC`;
      }).join(',')}` : '';
      const take = first ? 1 : args.take;
      if (take !== undefined) assert.ok(Number.isInteger(take) && take > 0);
      const { rows } = await sql.query(`SELECT ${select} FROM public.${quote(table)} WHERE ${where}${order}${take ? ` LIMIT ${take}` : ''}`, values);
      return first ? (rows[0] ?? null) : rows;
    };
    client[table] = {
      findFirst: (args) => read(args, true), findMany: (args) => read(args),
      create: async ({ data }) => {
        const fields = Object.keys(data);
        const values = fields.map((field) => {
          const value = data[field];
          return value && typeof value === 'object' && !(value instanceof Date) && !Array.isArray(value)
            ? JSON.stringify(value) : value;
        });
        return (await sql.query(`INSERT INTO public.${quote(table)} (${fields.map(quote).join(',')}) VALUES (${fields.map((_, i) => `$${i + 1}`).join(',')}) RETURNING *`, values)).rows[0];
      },
      updateMany: async ({ where, data }) => {
        const values = [];
        const sets = Object.entries(data).map(([field, value]) => {
          if (value?.increment !== undefined) { values.push(value.increment); return `${quote(field)} = ${quote(field)} + $${values.length}`; }
          values.push(value); return `${quote(field)} = $${values.length}`;
        });
        const { rows } = await sql.query(`UPDATE public.${quote(table)} SET ${sets.join(',')} WHERE ${filter(where, values)} RETURNING id`, values);
        return { count: rows.length };
      },
    };
  }
  client.$executeRaw = async (query) => { await sql.query(query.text, query.values); return 1; };
  client.$queryRaw = async (query, ...values) => {
    // Prisma.sql objects and tagged templates both reach the database.
    const text = Array.isArray(query)
      ? query.reduce((built, part, index) => `${built}$${index}${part}`)
      : query.text;
    return (await sql.query(text, Array.isArray(query) ? values : query.values)).rows;
  };
  client.$transaction = (fn) => rootDb.transaction((tx) => fn(transport(tx, rootDb)));
  return client;
}
const synthetic = {
  uuid: () => randomUUID(), text: () => 'x', 'character varying': () => 'x',
  integer: () => 1, smallint: () => 1, bigint: () => 1, numeric: () => 1, boolean: () => false,
  'timestamp with time zone': () => new Date(), 'timestamp without time zone': () => new Date(),
  date: () => '2026-12-22', jsonb: () => '{}', json: () => '{}', ARRAY: () => '{}',
};
async function fill(db, table, values) {
  const { rows } = await db.query(`SELECT column_name,data_type FROM information_schema.columns
    WHERE table_schema='public' AND table_name=$1 AND is_nullable='NO' AND column_default IS NULL AND is_generated='NEVER'`, [table]);
  const row = { ...values };
  for (const column of rows) {
    if (Object.hasOwn(row, column.column_name)) continue;
    assert.ok(synthetic[column.data_type], `missing fixture value for ${table}.${column.column_name}`);
    row[column.column_name] = synthetic[column.data_type]();
  }
  const fields = Object.keys(row);
  await db.query(`INSERT INTO public.${quote(table)} (${fields.map(quote).join(',')}) VALUES (${fields.map((_, i) => `$${i + 1}`).join(',')})`, fields.map((field) => row[field]));
}
async function fixture(db) {
  const tenant = randomUUID(), school = randomUUID(), admin = randomUUID(), person = randomUUID(), other = randomUUID();
  // Parent-only synthetic setup, matching the repository's whole-chain fixtures.
  // ALL grant, event, revocation and audit writes below retain every DB guard.
  await db.exec('SET session_replication_role = replica');
  try {
    await fill(db, 'tenants', { id: tenant, slug: `synthetic-${tenant}`, type: 'school', country_code: 'KE' });
    await fill(db, 'organizations', { id: school, tenant_id: tenant, type: 'school', is_active: true });
    await fill(db, 'schools', { tenant_id: tenant, organization_id: school, name: 'Synthetic school' });
    for (const id of [admin, person, other]) {
      await db.query('INSERT INTO auth.users(id) VALUES ($1)', [id]);
      await fill(db, 'profiles', { id, tenant_id: tenant, status: 'active', email: `${id}@example.test` });
      await fill(db, 'users', { id, tenant_id: tenant, email: `${id}@example.test` });
      await fill(db, 'user_roles', { user_id: id, tenant_id: tenant, organization_id: school, role: 'teacher' });
    }
  } finally { await db.exec('SET session_replication_role = origin'); }
  const now = await databaseTime(db);
  await db.query(`INSERT INTO public.access_grants
    (tenant_id,organization_id,scope_kind,principal_id,role,operations,effective_from,status,granted_by,intent_id,request_digest,grant_key)
    VALUES ($1,$2,'SCHOOL',$3,'school_administrator',ARRAY['BP-GRANT-ISSUE-001'],$4,'ACTIVE',$5,$6,'fixture-digest',$7)`,
    [tenant, school, admin, new Date(now.getTime() - 60_000), other, randomUUID(), `fixture-${tenant}`]);
  const client = transport(db);
  const at = await soon(db);
  return { tenant, school, admin, person, at, client, service: new ApproverGrantsService(client),
    check: new NamedApproverService(client, { user: { tenant_id: tenant } }),
    actor: { tenantId: tenant, principalId: admin, mfaVerified: true, impersonated: false },
    body: { organizationId: school, family: 'university.research_panels', personId: person,
      intentId: randomUUID(), effectiveFrom: at, effectiveTo: new Date(now.getTime() + 86_400_000), reason: 'Synthetic school appointment' } };
}
const databaseTime = async (db) => (await db.query('SELECT clock_timestamp() AS now')).rows[0].now;
/** A start the database clock has not passed yet, far enough ahead for a loaded
 * machine to issue before it; started() waits until the clock has passed it.
 */
let latestStart = new Date(0);
const soon = async (db) => (latestStart = new Date((await databaseTime(db)).getTime() + 4_000));
const started = async (db) => {
  while ((await databaseTime(db)) <= latestStart) await sleep(50);
};

test('whole migration chain applies with no failures, including the reserved nomination migration', async () => {
  const { files, failures } = await replay;
  assert.deepEqual(failures, []);
  assert.ok(files.includes('20261223121000_school_named_approver_grants.sql'));
  console.log(`PASS whole-chain PGlite replay: ${files.length} migrations, zero failures`);
});

test('production issue, correction, revoke, replay and refusal persist through the real schema', async () => {
  const { db } = await replay; const f = await fixture(db);
  assert.equal(await f.check.decision(f.school, f.body.family, f.person), 'APPROVER_NOT_NAMED_YET');
  await assert.rejects(() => f.service.issue(f.actor, { ...f.body, personId: f.admin }));
  const grant = await f.service.issue(f.actor, f.body);
  assert.equal((await f.service.issue(f.actor, f.body)).id, grant.id);
  await started(db);
  assert.equal(await f.check.isNamedApprover(f.school, f.body.family, f.person), true);
  assert.equal(await db.transaction((tx) => f.check.isNamedApprover(f.school, f.body.family, f.person, transport(tx, db))), true);
  const corrected = await f.service.issue(f.actor, { ...f.body, effectiveFrom: await soon(db), intentId: randomUUID(), supersedesGrantId: grant.id, reason: 'Corrected effective window' });
  assert.equal(corrected.parent_grant_id, grant.id);
  await started(db);
  assert.equal(await f.check.isNamedApprover(f.school, f.body.family, f.person), true);
  const revoked = { organizationId: f.school, family: f.body.family, grantId: corrected.id,
    intentId: randomUUID(), reason: 'Synthetic appointment ended' };
  await f.service.revoke(f.actor, revoked);
  await f.service.revoke(f.actor, revoked);
  assert.equal(await f.check.isNamedApprover(f.school, f.body.family, f.person), false);
  const history = await db.query(`SELECT
    (SELECT count(*)::int FROM public.access_grants WHERE tenant_id=$1 AND role IS NULL) grants,
    (SELECT count(*)::int FROM public.access_grant_revocations WHERE tenant_id=$1) revocations,
    (SELECT count(*)::int FROM public.access_grant_events WHERE tenant_id=$1) events,
    (SELECT count(*)::int FROM public.audit_logs WHERE tenant_id=$1) audits`, [f.tenant]);
  assert.deepEqual(history.rows[0], { grants: 2, revocations: 2, events: 4, audits: 4 });
  console.log('PASS production persistence: 2 immutable nominations, 2 revocations, 4 events, 4 audits');
  await assert.rejects(() => db.query('UPDATE public.access_grants SET status=\'REVOKED\' WHERE id=$1', [grant.id]), /append-only/);
  await assert.rejects(() => db.query('DELETE FROM public.access_grants WHERE id=$1', [grant.id]), /append-only/);
  const rls = await db.query(`SELECT count(*)::int n FROM pg_class WHERE oid IN
    ('public.access_grants'::regclass,'public.access_grant_events'::regclass,'public.access_grant_revocations'::regclass) AND relrowsecurity`);
  assert.equal(rls.rows[0].n, 3);
  console.log('PASS database guards: immutable nominations and RLS on all 3 reused grant/history tables');
});

test('every closed family can be persisted; adding vocabulary is not release admission', async () => {
  const { db } = await replay; const f = await fixture(db);
  for (const family of APPROVER_FAMILIES) {
    const grant = await f.service.issue(f.actor, { ...f.body, family, effectiveFrom: await soon(db), intentId: randomUUID() });
    assert.equal(grant.operations[0], `school.named_approver.${family}`);
  }
  await started(db);
  for (const family of APPROVER_FAMILIES)
    assert.equal(await f.check.isNamedApprover(f.school, family, f.person), true);
  console.log(`PASS family persistence: ${APPROVER_FAMILIES.length} closed families through the canonical issuer`);
});

test('database rejects missing history, invalid shape, self naming and an unrevoked correction parent', async () => {
  const { db } = await replay; const f = await fixture(db);
  const first = await f.service.issue(f.actor, f.body);
  const original = (await db.query('SELECT * FROM public.access_grants WHERE id=$1', [first.id])).rows[0];
  const client = transport(db);
  const candidate = (label, changes = {}) => ({ ...original, id: randomUUID(),
    intent_id: randomUUID(), grant_key: `test-key-${label}`, ...changes });
  await assert.rejects(() => client.access_grants.create({ data: candidate('history') }), /reasoned same-scope event/);
  await assert.rejects(() => client.access_grants.create({ data: candidate('self', { principal_id: f.admin }) }), /invalid school approver nomination/);
  await assert.rejects(() => client.access_grants.create({ data: candidate('shape', { delegable: true }) }), /invalid school approver nomination/);
  await assert.rejects(() => client.access_grants.create({ data: candidate('parent', { parent_grant_id: first.id }) }), /revoked predecessor/);
  await assert.rejects(() => db.transaction(async (tx) => {
    const c = transport(tx);
    const grant = await c.access_grants.create({ data: candidate('reason') });
    await c.access_grant_events.create({ data: {
      tenant_id: f.tenant, organization_id: f.school, grant_id: grant.id, kind: 'ISSUED',
      to_version: 1, effective_at: f.at, actor_id: f.admin, intent_id: grant.intent_id,
      request_digest: grant.request_digest, reason: ' ',
    } });
  }), /reasoned same-scope event/);
  await assert.rejects(() => client.access_grant_revocations.create({ data: {
    tenant_id: f.tenant, organization_id: f.school, grant_id: first.id,
    revoked_by: f.admin, revoked_at: f.at, intent_id: randomUUID(), request_digest: 'test-digest-1', reason: 'Ended',
  } }), /reasoned same-scope event/);
  console.log('PASS database refusals: missing/blank history, self naming, invalid shape, unrevoked predecessor');
});

test('a nomination with no start is admitted at once, a retry returns it, and the list reads it', async () => {
  const { db } = await replay; const f = await fixture(db);
  const body = { ...f.body, effectiveFrom: undefined, intentId: randomUUID() };
  const grant = await f.service.issue(f.actor, body);
  assert.equal(await f.check.isNamedApprover(f.school, body.family, f.person), true);
  assert.equal((await f.service.issue(f.actor, body)).id, grant.id);
  const scope = { tenantId: f.tenant, organizationId: f.school };
  const page = await nominationPage(f.client, scope, {}, await databaseTime(db));
  assert.deepEqual(page.items.map((item) => [item.id, item.family, item.state]), [[grant.id, body.family, 'ACTIVE']]);
  assert.equal(page.next_cursor, null);
  console.log('PASS start now: admitted at once, retry returns the same row, the list reads it from the real schema');
});

/** A nomination plus everything needed to show the row never changed. */
async function nominated(db) {
  const f = await fixture(db);
  const grant = await f.service.issue(f.actor, f.body);
  const row = async () => (await db.query('SELECT * FROM public.access_grants WHERE id=$1', [grant.id])).rows[0];
  const history = async () => (await db.query(`SELECT r.reason, e.kind, e.actor_id FROM public.access_grant_revocations r
    JOIN public.access_grant_events e ON e.grant_id = r.grant_id AND e.intent_id = r.intent_id WHERE r.grant_id=$1`, [grant.id])).rows;
  return { ...f, grant, row, history, before: await row() };
}
test('the erasure adapter ends a nomination only through the appending path', async () => {
  const { db } = await replay; const f = await nominated(db);
  const erase = (actor) => db.transaction((tx) =>
    endErasedTenantGrants(transport(tx, db), f.person, f.tenant, new Date(), actor));
  await assert.rejects(() => erase(f.person), (error) => error.response?.code === 'APPROVER_SELF_NAMING');
  assert.deepEqual(await f.history(), []);
  await erase(f.admin);
  await erase(f.admin);
  assert.deepEqual(await f.row(), f.before);
  assert.deepEqual(await f.history(), [{ reason: 'gdpr_erasure', kind: 'REVOKED', actor_id: f.admin }]);
  console.log('PASS erasure: the real adapter appends one ending, leaves the row, refuses self with APPROVER_SELF_NAMING');
});

test('the exit adapter ends live and scheduled nominations by appending, and a later run succeeds', async () => {
  const { db } = await replay; const f = await nominated(db);
  const scheduled = await f.service.issue(f.actor, { ...f.body, family: 'quiz.policy', intentId: randomUUID(),
    effectiveFrom: new Date((await databaseTime(db)).getTime() + 3_600_000) });
  // One the school withdrew before the exit: the fence must not touch its row.
  const withdrawn = await f.service.issue(f.actor, { ...f.body, family: 'evidence_hold', intentId: randomUUID(),
    effectiveFrom: new Date((await databaseTime(db)).getTime() + 3_600_000) });
  await f.service.revoke(f.actor, { organizationId: f.school, family: 'evidence_hold', grantId: withdrawn.id,
    intentId: randomUUID(), reason: 'Appointment ended before the exit' });
  // A plain role grant of the same person, to show the fence still fences those.
  await db.query(`INSERT INTO public.access_grants
    (tenant_id,organization_id,scope_kind,principal_id,role,operations,effective_from,status,granted_by,intent_id,request_digest,grant_key)
    VALUES ($1,$2,'SCHOOL',$3,'teacher',ARRAY['BP-GRANT-ISSUE-001'],$4,'ACTIVE',$5,$6,'fixture-digest',$7)`,
    [f.tenant, f.school, f.person, new Date((await databaseTime(db)).getTime() - 60_000), f.admin, randomUUID(), `teacher-${f.tenant}`]);
  await started(db);
  const fence = { id: randomUUID(), tenant_id: f.tenant, organization_id: f.school, principal_id: f.person,
    created_by: f.admin, effective_at: new Date((await databaseTime(db)).getTime() - 1_000) };
  await fill(db, 'access_exit_fences', { ...fence, status: 'SCHEDULED', intent_id: randomUUID(), request_digest: 'exit-fixture' });
  await fill(db, 'access_exit_work_items', { tenant_id: f.tenant, organization_id: f.school, fence_id: fence.id, kind: 'GRANTS', state: 'PENDING' });
  const rows = async () => (await db.query('SELECT * FROM public.access_grants WHERE id = ANY($1) ORDER BY id', [[f.grant.id, scheduled.id]])).rows;
  const before = await rows();
  const item = async () => (await db.query('SELECT state, detail FROM public.access_exit_work_items WHERE fence_id=$1', [fence.id])).rows[0];
  const run = async () => runExitFence(f.client, fence, await databaseTime(db));
  assert.equal((await run()).items.GRANTS, 'DONE');
  assert.deepEqual(await item(), { state: 'DONE', detail: 'FENCED_3' });
  await db.query("UPDATE public.access_exit_work_items SET state='FAILED' WHERE fence_id=$1", [fence.id]);
  assert.equal((await run()).items.GRANTS, 'DONE');
  assert.deepEqual(await item(), { state: 'DONE', detail: 'FENCED_0' });
  assert.deepEqual(await rows(), before);
  const endings = await db.query(`SELECT grant_id, reason FROM public.access_grant_revocations
    WHERE grant_id = ANY($1) ORDER BY grant_id`, [[f.grant.id, scheduled.id]]);
  assert.deepEqual(endings.rows, [f.grant.id, scheduled.id].sort().map((grant_id) => ({ grant_id, reason: 'EXIT_FENCE' })));
  console.log('PASS exit: the real adapter appends both endings, updates no nomination row, and a later run succeeds');
});

test('the exit ends grants scheduled for later, within the window constraint of the real table', async () => {
  const { db } = await replay; const f = await fixture(db);
  const start = new Date((await databaseTime(db)).getTime() + 86_400_000);
  const insert = async (operations, key) => (await db.query(`INSERT INTO public.access_grants
    (tenant_id,organization_id,scope_kind,principal_id,operations,effective_from,status,granted_by,intent_id,request_digest,grant_key)
    VALUES ($1,$2,'SCHOOL',$3,$4,$5,'ACTIVE',$6,gen_random_uuid(),'fixture-digest',$7) RETURNING id`,
    [f.tenant, f.school, f.person, operations, start, f.admin, `${key}-${f.tenant}`])).rows[0].id;
  const plain = await insert(['BP-GRANT-ISSUE-001'], 'later');
  const mixed = await insert(['access.grant.read', 'payroll.recovery'], 'later-mixed');
  const fence = { id: randomUUID(), tenant_id: f.tenant, organization_id: f.school, principal_id: f.person,
    created_by: f.admin, effective_at: new Date((await databaseTime(db)).getTime() - 1_000) };
  await fill(db, 'access_exit_fences', { ...fence, status: 'SCHEDULED', intent_id: randomUUID(), request_digest: 'exit-later' });
  await fill(db, 'access_exit_work_items', { tenant_id: f.tenant, organization_id: f.school, fence_id: fence.id, kind: 'GRANTS', state: 'PENDING' });
  assert.equal((await runExitFence(f.client, fence, await databaseTime(db))).items.GRANTS, 'DONE');
  const status = async (id) => (await db.query('SELECT status FROM public.access_grants WHERE id=$1', [id])).rows[0].status;
  assert.deepEqual([await status(plain), await status(mixed)], ['REVOKED', 'SUPERSEDED']);
  const kept = (await db.query(`SELECT operations, effective_from FROM public.access_grants
    WHERE parent_grant_id=$1 AND status='ACTIVE'`, [mixed])).rows;
  assert.deepEqual(kept, [{ operations: ['payroll.recovery'], effective_from: start }]);
  console.log('PASS scheduled: both ended before they started; the preserved part keeps its start');
});

test('one exit run ends 201 grants behind 200 withdrawn nominations, on the real schema', async () => {
  const { db } = await replay; const f = await fixture(db);
  for (let index = 0; index < 200; index++) {
    const grant = await f.service.issue(f.actor, { ...f.body, effectiveFrom: undefined, intentId: randomUUID() });
    await f.service.revoke(f.actor, { organizationId: f.school, family: f.body.family, grantId: grant.id,
      intentId: randomUUID(), reason: 'Appointment ended' });
  }
  // 201 plain grants whose ids sort after the nominations.
  await db.query(`INSERT INTO public.access_grants
    (id,tenant_id,organization_id,scope_kind,principal_id,operations,effective_from,status,granted_by,intent_id,request_digest,grant_key)
    SELECT ('ffffffff-ffff-4fff-8fff-' || lpad(n::text, 12, '0'))::uuid, $1, $2, 'SCHOOL', $3, ARRAY['BP-GRANT-ISSUE-001'],
      clock_timestamp() - interval '1 minute', 'ACTIVE', $4, gen_random_uuid(), 'fixture-digest', 'capped-' || n
    FROM generate_series(1, 201) AS n`, [f.tenant, f.school, f.person, f.admin]);
  const fence = { id: randomUUID(), tenant_id: f.tenant, organization_id: f.school, principal_id: f.person,
    created_by: f.admin, effective_at: new Date((await databaseTime(db)).getTime() - 1_000) };
  await fill(db, 'access_exit_fences', { ...fence, status: 'SCHEDULED', intent_id: randomUUID(), request_digest: 'exit-capped' });
  await fill(db, 'access_exit_work_items', { tenant_id: f.tenant, organization_id: f.school, fence_id: fence.id, kind: 'GRANTS', state: 'PENDING' });
  const item = async () => (await db.query('SELECT state, detail FROM public.access_exit_work_items WHERE fence_id=$1', [fence.id])).rows[0];
  const left = async () => (await db.query(`SELECT count(*)::int n FROM public.access_grants
    WHERE tenant_id=$1 AND status='ACTIVE' AND id::text LIKE 'ffffffff-%'`, [f.tenant])).rows[0].n;
  const run = async () => runExitFence(f.client, fence, await databaseTime(db));
  // Three pages of grant rows, each written to before the next is read.
  await run();
  assert.deepEqual(await item(), { state: 'DONE', detail: 'FENCED_201' });
  assert.equal(await left(), 0);
  console.log('PASS long history: all 201 grants ended in one run');
});
