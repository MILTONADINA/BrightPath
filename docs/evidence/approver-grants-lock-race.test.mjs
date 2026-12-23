// Real lock-wait proof (feature-30 FR-026): a throwaway, socket-only local
// PostgreSQL cluster (no Docker, no TCP port) under $TMPDIR, the committed
// migration chain, the real PrismaService and services, separate connections.
// The server runs in a non-UTC time zone on purpose: a clock read that depends
// on the session zone fails here. Needs initdb and pg_ctl on PATH. Run:
//   TMPDIR=<short folder> node --test docs/evidence/approver-grants-lock-race.test.mjs
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { existsSync, mkdtempSync, writeFileSync } from 'node:fs';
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

// APPROVER_PG_HOME keeps one replayed cluster between repeated (mutation) runs.
const home = process.env.APPROVER_PG_HOME ?? mkdtempSync(join(tmpdir(), 'ag-'));
const data = join(home, 'data');
const replayed = join(home, 'replayed');
let admin, prisma, prismaB, modules;
let started = false;

before(async () => {
  if (!existsSync(replayed)) execFileSync('initdb', ['-D', data, '-A', 'trust', '--no-sync'], { stdio: 'ignore' });
  execFileSync('pg_ctl', ['-D', data, '-l', join(home, 'log'), '-w', '-o', `-c listen_addresses='' -c fsync=off -c timezone=America/Chicago -k ${home}`, 'start'], { stdio: 'ignore' });
  started = true;
  admin = new Client({ host: home, user: userInfo().username, database: 'postgres' });
  await admin.connect();
  if (existsSync(replayed)) {
    console.log('reusing a cluster replayed by an earlier run');
  } else {
    const { files, failures } = await replayChain(join(root, 'supabase/migrations'), {
      database: { exec: (sql) => admin.query(sql) },
    });
    assert.deepEqual(failures, []);
    assert.ok(files.includes('20261223121000_school_named_approver_grants.sql'));
    writeFileSync(replayed, '');
    console.log(`PASS real PostgreSQL replay: ${files.length} migrations, zero failures`);
  }
  await admin.query('SET search_path = public');
  process.env.DATABASE_URL = `postgresql://${userInfo().username}@localhost/postgres?host=${encodeURIComponent(home)}`;
  const { PrismaService } = source('prisma/prisma.service.ts');
  prisma = new PrismaService();
  prismaB = new PrismaService();
  modules = {
    ...source('approver-grants/approver-grants.service.ts'),
    ...source('approver-grants/named-approver.service.ts'),
    ...source('approver-grants/approver-grants-clock.helper.ts'),
    ...source('approver-grants/approver-grants-ending.helper.ts'),
  };
});

after(async () => {
  await prisma?.$disconnect();
  await prismaB?.$disconnect();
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
  for (const column of rows) {
    if (Object.hasOwn(row, column.column_name)) continue;
    assert.ok(synthetic[column.data_type], `missing fixture value for ${table}.${column.column_name}`);
    row[column.column_name] = synthetic[column.data_type]();
  }
  const fields = Object.keys(row);
  await admin.query(`INSERT INTO public."${table}" (${fields.map((f) => `"${f}"`).join(',')}) VALUES (${fields.map((_, i) => `$${i + 1}`).join(',')})`, fields.map((field) => row[field]));
}

const databaseTime = async () => (await admin.query('SELECT clock_timestamp() AS now')).rows[0].now;

/** A school, its administrator and one named nominee, written by the real service. */
async function fixture(lifetimeMs = 86_400_000) {
  const tenant = randomUUID(), school = randomUUID(), issuer = randomUUID(), person = randomUUID(), other = randomUUID();
  await admin.query('SET session_replication_role = replica');
  try {
    await fill('tenants', { id: tenant, slug: `synthetic-${tenant}`, type: 'school', country_code: 'KE' });
    await fill('organizations', { id: school, tenant_id: tenant, type: 'school', is_active: true });
    await fill('schools', { tenant_id: tenant, organization_id: school, name: 'Synthetic school' });
    for (const id of [issuer, person, other]) {
      await admin.query('INSERT INTO auth.users(id) VALUES ($1)', [id]);
      await fill('profiles', { id, tenant_id: tenant, status: 'active', email: `${id}@example.test` });
      await fill('users', { id, tenant_id: tenant, email: `${id}@example.test` });
      await fill('user_roles', { user_id: id, tenant_id: tenant, organization_id: school, role: 'teacher' });
    }
  } finally {
    await admin.query('SET session_replication_role = origin');
  }
  await admin.query(`INSERT INTO public.access_grants
    (tenant_id,organization_id,scope_kind,principal_id,role,operations,effective_from,status,granted_by,intent_id,request_digest,grant_key)
    VALUES ($1,$2,'SCHOOL',$3,'school_administrator',ARRAY['BP-GRANT-ISSUE-001'],clock_timestamp() - interval '1 minute','ACTIVE',$4,$5,'fixture-digest',$6)`,
    [tenant, school, issuer, other, randomUUID(), `fixture-${tenant}`]);
  const now = await databaseTime();
  // Far enough ahead that a cold, loaded machine still issues before it.
  const from = new Date(now.getTime() + 4_000);
  const family = 'university.research_panels';
  const service = new modules.ApproverGrantsService(prisma);
  const actor = { tenantId: tenant, principalId: issuer, mfaVerified: true, impersonated: false };
  const grant = await service.issue(actor, { organizationId: school, family, personId: person, intentId: randomUUID(),
    effectiveFrom: from, effectiveTo: new Date(from.getTime() + lifetimeMs), reason: 'Synthetic appointment' });
  while ((await databaseTime()) <= from) await sleep(50);
  const check = new modules.NamedApproverService(prismaB, { user: { tenant_id: tenant } });
  return { tenant, school, issuer, person, family, grant, check, service, actor };
}

const waiters = async () => (await admin.query(
  "SELECT count(*)::int n FROM pg_locks WHERE locktype = 'advisory' AND NOT granted")).rows[0].n;

/** Holds the school lock on one connection while the check, on another, waits for it. */
async function whileCheckWaits(f, during) {
  let release, locked;
  const gate = new Promise((resolve) => { release = resolve; });
  const holding = new Promise((resolve) => { locked = resolve; });
  const writer = prisma.$transaction(async (tx) => {
    await modules.lockApproverSchool(tx, f.tenant, f.school);
    locked();
    await gate;
    await during.write?.(tx);
  }, { timeout: 30_000 });
  await holding;
  const checking = prismaB.$transaction(
    (tx) => f.check.isNamedApprover(f.school, f.family, f.person, tx), { timeout: 30_000 });
  for (let i = 0; (await waiters()) !== 1; i++) {
    assert.ok(i < 200, 'the check never waited on the school lock');
    await sleep(25);
  }
  await during.wait?.();
  release();
  await writer;
  return checking;
}

test('a revocation that commits while the check waits on the lock is seen', async () => {
  const f = await fixture();
  assert.equal(await f.check.isNamedApprover(f.school, f.family, f.person), true);
  const answer = await whileCheckWaits(f, {
    write: async (tx) => {
      await sleep(50); // the ending is timed after the check began waiting
      await modules.appendNominationEnding(tx, { tenantId: f.tenant, actorId: f.issuer, grant: f.grant,
        intentId: randomUUID(), digest: 'digest-race', reason: 'Ended during the wait',
        now: await modules.databaseNow(tx) });
    },
  });
  assert.equal(answer, false);
  console.log('PASS lock race: the check waited, the revocation committed, the check refused');
});

test('a window that ends while the check waits on the lock is refused', async () => {
  const f = await fixture(6_000);
  assert.equal(await f.check.isNamedApprover(f.school, f.family, f.person), true);
  const answer = await whileCheckWaits(f, {
    wait: async () => {
      while ((await databaseTime()) <= new Date(f.grant.effective_to.getTime() + 50)) await sleep(50);
    },
  });
  assert.equal(answer, false);
  console.log('PASS lock race: the window ended during the wait, the check refused');
});

test('control: with nothing ending, the waiting check still allows the named approver', async () => {
  const f = await fixture();
  assert.equal(await whileCheckWaits(f, {}), true);
  console.log('PASS control: waited on the lock and allowed');
});

test('a real client refuses a root client or a higher isolation level as the transaction', async () => {
  const f = await fixture();
  await assert.rejects(() => f.check.isNamedApprover(f.school, f.family, f.person, prismaB),
    (error) => error.response?.code === 'APPROVER_TRANSACTION_INVALID');
  for (const isolationLevel of ['RepeatableRead', 'Serializable']) {
    await assert.rejects(() => prismaB.$transaction(
      (tx) => f.check.isNamedApprover(f.school, f.family, f.person, tx), { isolationLevel }),
      (error) => error.response?.code === 'APPROVER_ISOLATION_UNSUPPORTED');
  }
  assert.equal(await prismaB.$transaction((tx) => f.check.isNamedApprover(f.school, f.family, f.person, tx)), true);
  console.log('PASS real client: root refused, repeatable read and serializable refused, read committed allowed');
});

test('the ending API appends through a real client and leaves the row unchanged', async () => {
  const f = await fixture();
  const row = async () => (await admin.query('SELECT * FROM public.access_grants WHERE id=$1', [f.grant.id])).rows[0];
  const before = await row();
  const end = () => prisma.$transaction((tx) => modules.endNominations(tx, {
    tenantId: f.tenant, personId: f.person, actorId: f.issuer, reason: 'gdpr_erasure',
    intent: (grant) => ({ intentId: randomUUID(), digest: `digest-${grant.id}` }) }));
  assert.deepEqual(await end(), { ended: [f.grant.id] });
  assert.deepEqual(await end(), { ended: [] });
  assert.deepEqual(await row(), before);
  assert.equal(await f.check.isNamedApprover(f.school, f.family, f.person), false);
  console.log('PASS real client ending: appended once, row unchanged, second run no-op');
});
