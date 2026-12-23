// Verifier findings on 97bfc55314. Every V test states the behaviour the spec
// requires and FAILS on that commit. The control passes; G1 also passes and is
// the missing test for a guard that no collected spec kills. Real PostgreSQL, the
// whole migration chain, the real PrismaService and services: the in-memory
// fake and the PGlite transport do not treat an `undefined` filter as Prisma
// does. Socket-only throwaway cluster, no Docker. Needs initdb and pg_ctl on
// PATH and a non-root user (initdb refuses root). Run:
//   TMPDIR=<short folder> node --test docs/evidence/approver-grants-findings.verifier.test.mjs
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

const home = process.env.APPROVER_PG_HOME ?? mkdtempSync(join(tmpdir(), 'agv-'));
const data = join(home, 'data');
const replayed = join(home, 'replayed');
const FAMILY = 'university.research_panels';
let admin, prisma;
let started = false;

before(async () => {
  if (!existsSync(replayed)) execFileSync('initdb', ['-D', data, '-A', 'trust', '--no-sync'], { stdio: 'ignore' });
  execFileSync('pg_ctl', ['-D', data, '-l', join(home, 'log'), '-w', '-o', `-c listen_addresses='' -c fsync=off -k ${home}`, 'start'], { stdio: 'ignore' });
  started = true;
  admin = new Client({ host: home, user: userInfo().username, database: 'postgres' });
  await admin.connect();
  if (!existsSync(replayed)) {
    const { failures } = await replayChain(join(root, 'supabase/migrations'), {
      database: { exec: (sql) => admin.query(sql) },
    });
    assert.deepEqual(failures, []);
    writeFileSync(replayed, '');
  }
  await admin.query('SET search_path = public');
  process.env.DATABASE_URL = `postgresql://${userInfo().username}@localhost/postgres?host=${encodeURIComponent(home)}`;
  const { PrismaService } = source('prisma/prisma.service.ts');
  prisma = new PrismaService();
});

after(async () => {
  await prisma?.$disconnect();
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
const grantRow = (f, over) => {
  const row = { tenant_id: f.tenant, organization_id: f.school, scope_kind: 'SCHOOL', principal_id: f.person,
    operations: ['BP-GRANT-ISSUE-001'], status: 'ACTIVE', granted_by: f.admin, intent_id: randomUUID(),
    request_digest: 'd', grant_key: `k-${randomUUID()}`, ...over };
  const fields = Object.keys(row);
  return admin.query(`INSERT INTO public.access_grants (${fields.join(',')},effective_from)
    VALUES (${fields.map((_, i) => `$${i + 1}`).join(',')},clock_timestamp() - interval '1 minute') RETURNING id`,
    fields.map((name) => row[name]));
};
const clock = async (ms) => new Date((await admin.query('SELECT clock_timestamp() AS t')).rows[0].t.getTime() + ms);

/** One tenant, `schools` leaf schools, an administrator of each, two members. */
async function fixture(schools = 1) {
  const tenant = randomUUID(), admin_ = randomUUID(), person = randomUUID(), other = randomUUID();
  const orgs = Array.from({ length: schools }, () => randomUUID());
  await admin.query('SET session_replication_role = replica');
  try {
    await fill('tenants', { id: tenant, slug: `s-${tenant}`, type: 'school', country_code: 'KE' });
    for (const id of orgs) {
      await fill('organizations', { id, tenant_id: tenant, type: 'school', is_active: true });
      await fill('schools', { tenant_id: tenant, organization_id: id, name: 'S' });
    }
    for (const id of [admin_, person, other]) {
      await admin.query('INSERT INTO auth.users(id) VALUES ($1)', [id]);
      await fill('profiles', { id, tenant_id: tenant, status: 'active', email: `${id}@example.test` });
      await fill('users', { id, tenant_id: tenant, email: `${id}@example.test` });
      for (const [index, organization_id] of orgs.entries())
        await fill('user_roles', { user_id: id, tenant_id: tenant, organization_id, role: `teacher${index}` });
    }
  } finally { await admin.query('SET session_replication_role = origin'); }
  const f = { tenant, orgs, school: orgs[0], admin: admin_, person, other };
  for (const school of orgs)
    await grantRow(f, { organization_id: school, principal_id: admin_, role: 'school_administrator', granted_by: other });
  const { ApproverGrantsService } = source('approver-grants/approver-grants.service.ts');
  const { NamedApproverService } = source('approver-grants/named-approver.service.ts');
  f.service = new ApproverGrantsService(prisma);
  f.check = new NamedApproverService(prisma, { user: { tenant_id: tenant } });
  f.actor = { tenantId: tenant, principalId: admin_, mfaVerified: true, impersonated: false };
  f.body = async (over = {}) => ({ organizationId: f.school, family: FAMILY, personId: person,
    intentId: randomUUID(), effectiveFrom: await clock(1500), effectiveTo: await clock(86_400_000),
    reason: 'verifier', ...over });
  f.withdraw = (grantId, over = {}) => f.service.revoke(f.actor, { organizationId: f.school, family: FAMILY,
    grantId, intentId: randomUUID(), reason: 'ended', ...over });
  return f;
}
const windowOpens = () => sleep(1800);

test('control: a nomination admits at its own school and not at a sibling', async () => {
  const f = await fixture(2);
  await f.service.issue(f.actor, await f.body({ organizationId: f.orgs[1] }));
  await windowOpens();
  assert.equal(await f.check.isNamedApprover(f.orgs[1], FAMILY, f.person), true);
  assert.equal(await f.check.isNamedApprover(f.orgs[0], FAMILY, f.person), false);
});

test('V1 an undefined school never admits (FR-026)', async () => {
  const f = await fixture(2);
  await f.service.issue(f.actor, await f.body({ organizationId: f.orgs[1] }));
  await windowOpens();
  const answer = await f.check.isNamedApprover(undefined, FAMILY, f.person).catch(() => false);
  assert.equal(answer, false);
});

async function exitAfter(prepare) {
  const { runExitFence } = source('auth/principal-exit-fence.helper.ts');
  const f = await fixture();
  const role = (await grantRow(f, { role: 'teacher' })).rows[0].id;
  await prepare(f);
  const fence = { id: randomUUID(), tenant_id: f.tenant, organization_id: f.school, principal_id: f.person,
    created_by: f.admin, effective_at: await clock(-1000) };
  await admin.query('SET session_replication_role = replica');
  try {
    await fill('access_exit_fences', { ...fence, intent_id: randomUUID(), request_digest: 'd', status: 'SCHEDULED' });
    for (const kind of ['GRANTS', 'SESSIONS'])
      await fill('access_exit_work_items', { fence_id: fence.id, tenant_id: f.tenant, organization_id: f.school, kind, state: 'PENDING' });
  } finally { await admin.query('SET session_replication_role = origin'); }
  const { items } = await runExitFence(prisma, fence, new Date());
  const live = await admin.query(`SELECT 1 FROM public.access_grants WHERE id=$1 AND status='ACTIVE'
    AND (effective_to IS NULL OR effective_to > clock_timestamp())`, [role]);
  return { items, roleGrantStillLive: live.rowCount === 1 };
}

test('V2 the exit fence ends the other grants of a person with a WITHDRAWN nomination (FR-025)', async () => {
  const result = await exitAfter(async (f) => {
    const grant = await f.service.issue(f.actor, await f.body());
    await windowOpens(); // the window has begun, as for any nomination in use
    await f.withdraw(grant.id);
  });
  assert.deepEqual(result, { items: { GRANTS: 'DONE', SESSIONS: 'DONE' }, roleGrantStillLive: false });
});

test('V3 data erasure completes for a person with a live nomination (FR-025)', async () => {
  const { endErasedTenantGrants } = source('gdpr/gdpr-canonical-membership.helper.ts');
  const f = await fixture();
  await f.service.issue(f.actor, await f.body());
  await prisma.$transaction((tx) => endErasedTenantGrants(tx, f.person, f.tenant, new Date(), f.admin));
});

test('V4 one nomination per person, whatever the letter case of the id (FR-024)', async () => {
  const f = await fixture();
  const first = await f.service.issue(f.actor, await f.body());
  await f.service.issue(f.actor, await f.body({ personId: f.person.toUpperCase() })).catch(() => null);
  await windowOpens();
  await f.withdraw(first.id);
  assert.equal(await f.check.isNamedApprover(f.school, FAMILY, f.person), false,
    'withdrawn, yet still an approver through the second nomination');
});

test('V5 a forbidden duty held at tenant scope is refused (FR-024)', async () => {
  const f = await fixture();
  await grantRow(f, { scope_kind: 'TENANT', organization_id: null, operations: ['BP-PROBE-DUTY'] });
  await admin.query(`INSERT INTO public.access_duty_conflicts (tenant_id,operation_a,operation_b,created_by)
    VALUES ($1,'BP-PROBE-DUTY',$2,$3)`, [f.tenant, `school.named_approver.${FAMILY}`, f.admin]);
  await assert.rejects(async () => f.service.issue(f.actor, await f.body()));
});

test('V6 a withdrawal without a grant id withdraws nothing (FR-025)', async () => {
  const f = await fixture();
  await f.service.issue(f.actor, await f.body());
  await assert.rejects(() => f.withdraw(undefined));
});

test('V7 withdrawn nominations do not stop later checks of the family (FR-027)', { timeout: 120_000 }, async () => {
  const f = await fixture();
  for (let i = 0; i < 201; i += 1) {
    const grant = await f.service.issue(f.actor, await f.body({ effectiveFrom: await clock(200) }));
    await f.withdraw(grant.id);
  }
  await sleep(400);
  assert.equal(await f.check.decision(f.school, FAMILY, f.other), 'APPROVER_NOT_NAMED_YET');
});

test('V2b fenceGrants itself completes past a withdrawn nomination (FR-025)', async () => {
  const { fenceGrants } = source('auth/principal-exit-fence.helper.ts');
  const { createPrismaGrantStore } = source('auth/principal-grant.store.ts');
  const f = await fixture();
  const grant = await f.service.issue(f.actor, await f.body());
  await windowOpens();
  await f.withdraw(grant.id);
  const fence = { id: randomUUID(), tenant_id: f.tenant, organization_id: f.school, principal_id: f.person, created_by: f.admin };
  await prisma.$transaction(async (tx) => fenceGrants(createPrismaGrantStore(tx), fence, await clock(0)));
});

test('V8 a retried intent returns the first result after the nominee has left (FR-024)', async () => {
  const f = await fixture();
  const body = await f.body();
  const first = await f.service.issue(f.actor, body);
  await admin.query('DELETE FROM public.user_roles WHERE user_id = $1', [f.person]);
  assert.equal((await f.service.issue(f.actor, body)).id, first.id);
});

test('V9 an intent id reused at another school is an intent conflict (FR-024)', async () => {
  const f = await fixture(2);
  const body = await f.body();
  await f.service.issue(f.actor, body);
  await assert.rejects(
    () => f.service.issue(f.actor, { ...body, organizationId: f.orgs[1] }),
    (error) => error.getResponse?.().code === 'APPROVER_INTENT_CONFLICT',
  );
});

test('G1 nobody is named at an archived school (passes; fails without assertLeafSchool)', async () => {
  const f = await fixture();
  await admin.query('UPDATE public.organizations SET archived_at = now(), is_active = false WHERE id = $1', [f.school]);
  await assert.rejects(async () => f.service.issue(f.actor, await f.body()),
    (error) => error.getResponse?.().code === 'ACCESS.GRANT.NOT_FOUND');
});
