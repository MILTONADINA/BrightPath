// Real writers on both sides of the per-person duty lock (feature-30 FR-037,
// FR-038): the real issue, reinstatement, role-grant and nomination services on
// real PostgreSQL with the whole migration chain. A gate connection holds the
// person lock until both writers wait on it, which fixes their order. Socket
// only throwaway cluster, no Docker. Needs initdb and pg_ctl on PATH and a
// non-root user. Run:
//   TMPDIR=<short folder> node --test docs/evidence/approver-grants-person-lock.test.mjs
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { mkdtempSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir, userInfo } from 'node:os';
import { dirname, join } from 'node:path';
import test, { after, before } from 'node:test';
import { setTimeout as sleep } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { replayChain } from '../../scripts/lib/pglite-whole-chain-replay.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const require = createRequire(join(root, 'backend/package.json'));
require('ts-node').register({ transpileOnly: true, project: join(root, 'backend/tsconfig.json') });
const { Client } = require('pg');
const source = (path) => require(join(root, 'backend/src', path));

const home = mkdtempSync(join(tmpdir(), 'agl-'));
const data = join(home, 'data');
const FAMILY = 'university.research_panels';
const APPROVER = `school.named_approver.${FAMILY}`;
const TENANT_DUTY = 'access.tenant_grant.revoke';
const connect = async () => {
  const client = new Client({ host: home, user: userInfo().username, database: 'postgres' });
  await client.connect();
  return client;
};
let admin, gate, prisma;
let started = false;

before(async () => {
  execFileSync('initdb', ['-D', data, '-A', 'trust', '--no-sync'], { stdio: 'ignore' });
  execFileSync('pg_ctl', ['-D', data, '-l', join(home, 'log'), '-w', '-o', `-c listen_addresses='' -c fsync=off -k ${home}`, 'start'], { stdio: 'ignore' });
  started = true;
  admin = await connect();
  const { failures } = await replayChain(join(root, 'supabase/migrations'), {
    database: { exec: (sql) => admin.query(sql) },
  });
  assert.deepEqual(failures, []);
  await admin.query('SET search_path = public');
  gate = await connect();
  process.env.DATABASE_URL = `postgresql://${userInfo().username}@localhost/postgres?host=${encodeURIComponent(home)}`;
  const { PrismaService } = source('prisma/prisma.service.ts');
  prisma = new PrismaService();
});

after(async () => {
  await prisma?.$disconnect();
  await gate?.end();
  await admin?.end();
  if (started) execFileSync('pg_ctl', ['-D', data, '-m', 'fast', '-w', 'stop'], { stdio: 'ignore' });
});

const synthetic = {
  uuid: () => randomUUID(), text: () => 'x', 'character varying': () => 'x',
  integer: () => 1, smallint: () => 1, bigint: () => 1, numeric: () => 1, boolean: () => false,
  'timestamp with time zone': () => new Date(), 'timestamp without time zone': () => new Date(),
  date: () => '2026-12-22', jsonb: () => '{}', json: () => '{}', ARRAY: () => '{}',
};
async function fill(table, values) {
  const { rows } = await admin.query(`SELECT column_name,data_type FROM information_schema.columns
    WHERE table_schema='public' AND table_name=$1 AND is_nullable='NO' AND column_default IS NULL AND is_generated='NEVER'`, [table]);
  const row = { ...values };
  for (const column of rows)
    if (!Object.hasOwn(row, column.column_name)) row[column.column_name] = synthetic[column.data_type]();
  const fields = Object.keys(row);
  await admin.query(`INSERT INTO public."${table}" (${fields.map((f) => `"${f}"`).join(',')})
    VALUES (${fields.map((_, i) => `$${i + 1}`).join(',')})`, fields.map((f) => row[f]));
}
async function insertGrant(row) {
  const fields = Object.keys(row);
  const { rows } = await admin.query(`INSERT INTO public.access_grants (${fields.join(',')},effective_from)
    VALUES (${fields.map((_, i) => `$${i + 1}`).join(',')},clock_timestamp() - interval '1 minute') RETURNING id`,
    fields.map((name) => row[name]));
  return rows[0].id;
}

/** One tenant and school, a delegating administrator and one member. */
async function fixture(forbidden) {
  const tenant = randomUUID(), school = randomUUID(), boss = randomUUID(), person = randomUUID(), other = randomUUID();
  await admin.query('SET session_replication_role = replica');
  try {
    await fill('tenants', { id: tenant, slug: `s-${tenant}`, type: 'school', country_code: 'KE' });
    await fill('organizations', { id: school, tenant_id: tenant, type: 'school', is_active: true });
    await fill('schools', { tenant_id: tenant, organization_id: school, name: 'S' });
    for (const id of [boss, person, other]) {
      await admin.query('INSERT INTO auth.users(id) VALUES ($1)', [id]);
      await fill('profiles', { id, tenant_id: tenant, status: 'active', email: `${id}@example.test` });
      await fill('users', { id, tenant_id: tenant, email: `${id}@example.test` });
      await fill('user_roles', { user_id: id, tenant_id: tenant, organization_id: school, role: 'teacher' });
    }
  } finally { await admin.query('SET session_replication_role = origin'); }
  const base = () => ({ tenant_id: tenant, status: 'ACTIVE', granted_by: other, intent_id: randomUUID(),
    request_digest: 'd', grant_key: `k-${randomUUID()}` });
  await insertGrant({ ...base(), organization_id: school, scope_kind: 'SCHOOL', principal_id: boss,
    role: 'school_administrator', operations: ['BP-GRANT-ISSUE-001'] });
  // The administrator's own delegable tenant-wide grant.
  await insertGrant({ ...base(), organization_id: null, scope_kind: 'TENANT', principal_id: boss,
    operations: ['access.tenant_grant.issue', TENANT_DUTY], delegable: true });
  await admin.query('INSERT INTO public.access_duty_conflicts (tenant_id,operation_a,operation_b,created_by) VALUES ($1,$2,$3,$4)',
    [tenant, forbidden, APPROVER, boss]);
  const { ApproverGrantsService } = source('approver-grants/approver-grants.service.ts');
  const { NamedApproverService } = source('approver-grants/named-approver.service.ts');
  const { PrincipalCapabilitiesService } = source('auth/principal-capabilities.service.ts');
  const { PrincipalGrantTransitionsService } = source('auth/principal-grant-transitions.service.ts');
  const capabilities = new PrincipalCapabilitiesService(prisma, { channel: 'test', notifyGrantIssued: async () => {} });
  const transitions = new PrincipalGrantTransitionsService(capabilities);
  const approvers = new ApproverGrantsService(prisma);
  const actor = { tenantId: tenant, principalId: boss, mfaVerified: true, impersonated: false };
  const stamp = async () => (await capabilities.delegableSet(actor, 'TENANT', null)).authorityStamp;
  const count = async (where) => (await admin.query(
    `SELECT count(*)::int n FROM public.access_grants WHERE tenant_id=$1 AND principal_id=$2 AND status='ACTIVE' AND ${where}`,
    [tenant, person])).rows[0].n;
  return {
    tenant, school, boss, person, actor,
    check: new NamedApproverService(prisma, { user: { tenant_id: tenant } }),
    name: () => approvers.issue(actor, { organizationId: school, family: FAMILY, personId: person,
      intentId: randomUUID(), effectiveTo: new Date(Date.now() + 86_400_000), reason: 'lock proof' }),
    issue: async () => capabilities.issue(actor, { intent_id: randomUUID(), principal_id: person,
      grantor_authority_stamp: await stamp(), scope_kind: 'TENANT', operations: [TENANT_DUTY], mfa_condition: 'REQUIRED' }),
    /** A tenant-wide grant of the person that was revoked earlier. */
    async revoked() {
      const id = await insertGrant({ ...base(), organization_id: null, scope_kind: 'TENANT', principal_id: person,
        operations: [TENANT_DUTY], status: 'REVOKED', mfa_condition: 'REQUIRED' });
      return async () => transitions.reinstate(actor, id, { intent_id: randomUUID(), expected_version: 1,
        grantor_authority_stamp: await stamp(), reason: 'back again' });
    },
    nominations: () => count('role IS NULL AND organization_id IS NOT NULL'),
    tenantGrants: () => count('organization_id IS NULL'),
  };
}

/** How many backends wait for an advisory lock, once `wanted` do or after 3 s. */
async function waiters(wanted) {
  let seen = 0;
  for (let attempt = 0; attempt < 60 && seen < wanted; attempt++) {
    seen = (await admin.query("SELECT count(*)::int n FROM pg_locks WHERE locktype = 'advisory' AND NOT granted")).rows[0].n;
    if (seen < wanted) await sleep(50);
  }
  return seen;
}
const outcome = (promise) => promise.then(() => 'done', (error) => error.code ?? error.response?.code ?? error.message);

/** Queues `first` then `second` on the person lock, then lets them run. */
async function race(f, first, second) {
  await gate.query('BEGIN');
  await gate.query('SELECT pg_advisory_xact_lock(hashtextextended($1, 0))', [`access-duty:${f.tenant}:${f.person}`]);
  let one, two, firstWaiting, bothWaiting;
  try {
    one = outcome(first());
    firstWaiting = await waiters(1);
    two = outcome(second());
    bothWaiting = await waiters(2);
  } finally { await gate.query('COMMIT'); }
  const results = [await one, await two];
  assert.deepEqual([firstWaiting, bothWaiting], [1, 2], `both writers must wait on the lock; they answered ${results}`);
  return results;
}

test('naming first: the real issue waits, then refuses the tenant-wide grant', async () => {
  const f = await fixture(TENANT_DUTY);
  assert.deepEqual(await race(f, f.name, f.issue), ['done', 'ACCESS.GRANT.DUTY_CONFLICT']);
  assert.deepEqual([await f.nominations(), await f.tenantGrants()], [1, 0]);
});

test('grant first: the real nomination waits, then refuses the person', async () => {
  const f = await fixture(TENANT_DUTY);
  assert.deepEqual(await race(f, f.issue, f.name), ['done', 'ACCESS.GRANT.DUTY_CONFLICT']);
  assert.deepEqual([await f.nominations(), await f.tenantGrants()], [0, 1]);
});

test('naming first: the real reinstatement waits, then refuses', async () => {
  const f = await fixture(TENANT_DUTY);
  const reinstate = await f.revoked();
  assert.deepEqual(await race(f, f.name, reinstate), ['done', 'ACCESS.GRANT.DUTY_CONFLICT']);
  assert.deepEqual([await f.nominations(), await f.tenantGrants()], [1, 0]);
});

test('reinstatement first: the real nomination waits, then refuses the person', async () => {
  const f = await fixture(TENANT_DUTY);
  const reinstate = await f.revoked();
  assert.deepEqual(await race(f, reinstate, f.name), ['done', 'ACCESS.GRANT.DUTY_CONFLICT']);
  assert.deepEqual([await f.nominations(), await f.tenantGrants()], [0, 1]);
});

/** The real role writer, in the transaction its callers give it. `spell` is the
 * letter case its caller sends the ids in. */
function roleGrant(f, spell = (id) => id) {
  const { writeRoleGrant } = source('auth/role-grants/role-grant-issue.helper.ts');
  return () => prisma.$transaction((tx) => writeRoleGrant(tx, {
    tenantId: spell(f.tenant), organizationId: spell(f.school), principalId: spell(f.person), role: 'finance_approver',
    grantedBy: spell(f.boss), effectiveFrom: new Date(Date.now() - 1_000), effectiveTo: null,
    intentId: randomUUID(), digest: 'd', now: new Date(), auditAction: 'access.role_grant.issued',
  }));
}
const ROLE_DUTY = 'BP-FIN-CORRECTION-001:APPROVE';
const roleRows = async (f) => (await admin.query(
  "SELECT count(*)::int n FROM public.access_grants WHERE tenant_id=$1 AND principal_id=$2 AND role='finance_approver'",
  [f.tenant, f.person])).rows[0].n;

test('naming first: the real role grant waits, then refuses the role', async () => {
  const f = await fixture(ROLE_DUTY);
  assert.deepEqual(await race(f, f.name, roleGrant(f)), ['done', 'ACCESS.GRANT.DUTY_CONFLICT']);
  assert.deepEqual([await f.nominations(), await roleRows(f)], [1, 0]);
});

test('role grant first: the real nomination waits, then refuses the person', async () => {
  const f = await fixture(ROLE_DUTY);
  assert.deepEqual(await race(f, roleGrant(f), f.name), ['done', 'ACCESS.GRANT.DUTY_CONFLICT']);
  assert.deepEqual([await f.nominations(), await roleRows(f)], [0, 1]);
});

// FR-034: the gate connection locks the canonical spelling; the writer is sent
// the same ids in another letter case and must wait on that same lock.
const mixed = (id) => [...id].map((c, i) => (i % 2 ? c.toUpperCase() : c)).join('');
const LOCKS = {
  school: (f) => `access-role-grants:${f.tenant}:${f.school}`,
  person: (f) => `access-duty:${f.tenant}:${f.person}`,
};
for (const [label, spell] of [['capitals', (id) => id.toUpperCase()], ['mixed case', mixed]])
  for (const [lock, key] of Object.entries(LOCKS))
    test(`ids in ${label}: the role writer waits on the ${lock} lock, then refuses`, async () => {
      const f = await fixture(ROLE_DUTY);
      await f.name();
      await gate.query('BEGIN');
      await gate.query('SELECT pg_advisory_xact_lock(hashtextextended($1, 0))', [key(f)]);
      let answer, waiting;
      try {
        answer = outcome(roleGrant(f, spell)());
        waiting = await waiters(1);
      } finally { await gate.query('COMMIT'); }
      assert.deepEqual([waiting, await answer, await roleRows(f)], [1, 'ACCESS.GRANT.DUTY_CONFLICT', 0]);
    });

test('a check inside a write waits on the person lock', async () => {
  const f = await fixture(TENANT_DUTY);
  await f.name();
  await gate.query('BEGIN');
  await gate.query('SELECT pg_advisory_xact_lock(hashtextextended($1, 0))', [`access-duty:${f.tenant}:${f.person}`]);
  let answer, waiting;
  try {
    answer = prisma.$transaction((tx) => f.check.isNamedApprover(f.school, FAMILY, f.person, tx));
    waiting = await waiters(1);
  } finally { await gate.query('COMMIT'); }
  assert.equal(await answer, true);
  assert.equal(waiting, 1, 'the check did not wait for the person lock');
});
