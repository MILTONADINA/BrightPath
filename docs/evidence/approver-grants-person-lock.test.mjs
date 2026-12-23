// Two real connections: another writer holds the per-person duty lock and
// commits a forbidden duty while a naming, or a check inside a write, waits
// (feature-30 FR-037). Real PostgreSQL, the whole migration chain, the real
// PrismaService and services. Socket-only throwaway cluster, no Docker. Needs
// initdb and pg_ctl on PATH and a non-root user. Run:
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
const DUTY = 'BP-PROBE-DUTY';
const connect = async () => {
  const client = new Client({ host: home, user: userInfo().username, database: 'postgres' });
  await client.connect();
  return client;
};
let admin, writer, prisma;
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
  writer = await connect();
  process.env.DATABASE_URL = `postgresql://${userInfo().username}@localhost/postgres?host=${encodeURIComponent(home)}`;
  const { PrismaService } = source('prisma/prisma.service.ts');
  prisma = new PrismaService();
});

after(async () => {
  await prisma?.$disconnect();
  await writer?.end();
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
const insertGrant = (client, row) => {
  const fields = Object.keys(row);
  return client.query(`INSERT INTO public.access_grants (${fields.join(',')},effective_from)
    VALUES (${fields.map((_, i) => `$${i + 1}`).join(',')},clock_timestamp() - interval '1 minute')`,
    fields.map((name) => row[name]));
};

/** One tenant and school, its administrator, one member, and a forbidden pair. */
async function fixture() {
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
  const base = { tenant_id: tenant, status: 'ACTIVE', intent_id: randomUUID(), request_digest: 'd' };
  await insertGrant(admin, { ...base, organization_id: school, scope_kind: 'SCHOOL', principal_id: boss,
    role: 'school_administrator', operations: ['BP-GRANT-ISSUE-001'], granted_by: other, grant_key: `k-${tenant}` });
  await admin.query('INSERT INTO public.access_duty_conflicts (tenant_id,operation_a,operation_b,created_by) VALUES ($1,$2,$3,$4)',
    [tenant, DUTY, `school.named_approver.${FAMILY}`, boss]);
  const { ApproverGrantsService } = source('approver-grants/approver-grants.service.ts');
  const { NamedApproverService } = source('approver-grants/named-approver.service.ts');
  return {
    tenant, school, person,
    service: new ApproverGrantsService(prisma),
    check: new NamedApproverService(prisma, { user: { tenant_id: tenant } }),
    actor: { tenantId: tenant, principalId: boss, mfaVerified: true, impersonated: false },
    body: { organizationId: school, family: FAMILY, personId: person, intentId: randomUUID(),
      effectiveTo: new Date(Date.now() + 86_400_000), reason: 'lock proof' },
    /** The other writer: a tenant-wide grant of the forbidden duty. */
    other: { tenant_id: tenant, scope_kind: 'TENANT', organization_id: null, principal_id: person,
      operations: [DUTY], status: 'ACTIVE', granted_by: boss, intent_id: randomUUID(), request_digest: 'd',
      grant_key: `other-${tenant}` },
  };
}

/** Holds the person lock on the second connection, as another writer would. */
async function holdPersonLock(f) {
  await writer.query('BEGIN');
  await writer.query('SELECT pg_advisory_xact_lock(hashtextextended($1, 0))', [`access-duty:${f.tenant}:${f.person}`]);
}
/** True once some backend waits for an advisory lock; false after 3 seconds. */
async function someoneWaits() {
  for (let attempt = 0; attempt < 60; attempt++) {
    const { rows } = await admin.query("SELECT count(*)::int n FROM pg_locks WHERE locktype = 'advisory' AND NOT granted");
    if (rows[0].n > 0) return true;
    await sleep(50);
  }
  return false;
}

test('a naming waits for the other writer and then sees its duty', async () => {
  const f = await fixture();
  await holdPersonLock(f);
  const naming = f.service.issue(f.actor, f.body).then(() => 'named', (error) => error.code ?? error.response?.code);
  let waited;
  try {
    waited = await someoneWaits();
    await insertGrant(writer, f.other);
  } finally { await writer.query('COMMIT'); }
  assert.equal(waited, true, 'the naming did not wait for the person lock');
  assert.equal(await naming, 'ACCESS.GRANT.DUTY_CONFLICT');
  const { rows } = await admin.query('SELECT count(*)::int n FROM public.access_grants WHERE tenant_id=$1 AND principal_id=$2 AND role IS NULL AND organization_id IS NOT NULL', [f.tenant, f.person]);
  assert.equal(rows[0].n, 0);
});

test('a check inside a write waits for the other writer and then refuses', async () => {
  const f = await fixture();
  await f.service.issue(f.actor, f.body);
  assert.equal(await f.check.isNamedApprover(f.school, FAMILY, f.person), true);
  await holdPersonLock(f);
  const answer = prisma.$transaction((tx) => f.check.isNamedApprover(f.school, FAMILY, f.person, tx));
  let waited;
  try {
    waited = await someoneWaits();
    await insertGrant(writer, f.other);
  } finally { await writer.query('COMMIT'); }
  assert.equal(waited, true, 'the check did not wait for the person lock');
  assert.equal(await answer, false);
});
