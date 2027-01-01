// P8-60, P8-65, P8-73 (INV-AUTHZ-554): the versions two operators publish over HTTP are the
// versions a new school signs up against. One built application, its real global
// and route guards, over the replayed migration chain. Stood in for: the
// identity provider (HTTP, issuing tokens signed with the test secret), the
// practice boot policy and the search client. The operators hold a platform
// grant and are named for the price duties by a signed operator roster. The
// purpose step-up is stood in for (platform-pricing proves the real one).
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import test from 'node:test';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { sign as signBytes } from 'node:crypto';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { replayChain } from '../../../../scripts/lib/pglite-whole-chain-replay.mjs';
import { bootApplication } from './booted-app.mjs';

const require = createRequire(new URL('../../../../backend/package.json', import.meta.url));
require('ts-node').register({ transpileOnly: true,
  project: fileURLToPath(new URL('../../../../backend/tsconfig.json', import.meta.url)) });
const load = (path) => require(fileURLToPath(new URL(`../../../../backend/src/${path}`, import.meta.url)));
const { bootFixture, practiceEnvironment, origin } = load('signup-integration/signup-integration.spec-helper.ts');
const { SIGNUP_PERSON_BFF_RUNTIME } = load('signup-integration/signup-person-bff.runtime.ts');
const request = require('supertest');
const { OPERATOR_ROSTER_SCHEMA } = load('auth/role-grants/authority-operator-roster.helper.ts');
const { OPERATOR_ROSTER_FILE_ENV } = load('auth/role-grants/operator-roster.source.ts');
const { signingPayload } = load('release-authority/release-authority-canonical.helper.ts');
const { testSigner } = load('release-authority/testing/release-authority.fixtures.ts');

/** The owner-signed roster that names who may draft and approve prices. */
function installRoster(t, owner, boot, people) {
  const issued_at = new Date(Date.now() - 60_000).toISOString();
  const expires_at = new Date(Date.now() + 3_600_000).toISOString();
  const body = { schema: OPERATOR_ROSTER_SCHEMA, target: boot.target, sequence: 1, issued_at, expires_at,
    entries: people.map((person_id) => ({ person_id, capabilities: ['saas.catalog.manage', 'saas.catalog.approve'],
      effective_from: issued_at, expires_at, revoked: false })) };
  const signature = signBytes(null, signingPayload(OPERATOR_ROSTER_SCHEMA, body), owner.privateKey).toString('base64');
  const dir = mkdtempSync(join(tmpdir(), 'signup-roster-'));
  const path = join(dir, 'roster.json');
  writeFileSync(path, JSON.stringify({ body, signatures: [{ key_id: 'practice-owner', algorithm: 'ed25519', signature }] }), { mode: 0o600 });
  process.env[OPERATOR_ROSTER_FILE_ENV] = path;
  t.after(() => { delete process.env[OPERATOR_ROSTER_FILE_ENV]; rmSync(dir, { recursive: true, force: true }); });
}
const { sign } = require('jsonwebtoken');

const PROVIDER = 'https://provider.test';
const jwtSecret = 'x'.repeat(40);
const password = ['Test', 'only', '0001', '!'].join('-');
const tracked = (name) => readFileSync(new URL('../' + name, import.meta.url), 'utf8');

const token = (subject, session = randomUUID()) => sign(
  { sub: subject, role: 'authenticated', session_id: session }, jwtSecret,
  { algorithm: 'HS256', audience: 'authenticated', issuer: `${PROVIDER}/auth/v1`, expiresIn: 600 });

/** NAME: value pairs of the practice overlay's one environment block. */
function overlaySettings() {
  const rows = tracked('docker-compose.signup-practice.yml').split('\n')
    .map((line) => /^      ([A-Z][A-Z0-9_]*):(.*)$/.exec(line)).filter(Boolean);
  return Object.fromEntries(rows.map((row) => [row[1], row[2].trim().replace(/^"(.*)"$/, '$1')]));
}

/** A GoTrue-shaped double: users live in auth.users. */
function providerDouble(pg) {
  const real = globalThis.fetch;
  const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
  const user = async (id) => (await pg.query('SELECT id,email,email_confirmed_at FROM auth.users WHERE id=$1', [id])).rows[0];
  globalThis.fetch = async (input, init = {}) => {
    if (typeof input !== 'string' || !input.startsWith(PROVIDER)) return real(input, init);
    const url = new URL(input);
    const body = init.body ? JSON.parse(init.body) : {};
    if (url.pathname === '/auth/v1/admin/users') {
      await pg.query('INSERT INTO auth.users(id,email) VALUES ($1,$2)', [body.id, body.email]);
      return json({ id: body.id, email: body.email });
    }
    if (url.pathname.startsWith('/auth/v1/admin/users/')) {
      const id = url.pathname.split('/').pop();
      if (init.method === 'PUT') await pg.query('UPDATE auth.users SET email_confirmed_at=clock_timestamp() WHERE id=$1', [id]);
      const row = await user(id);
      return row ? json({ id: row.id, email: row.email, email_confirmed_at: row.email_confirmed_at }) : json({}, 404);
    }
    if (url.pathname === '/auth/v1/token') {
      const row = (await pg.query('SELECT id FROM auth.users WHERE email=$1 AND email_confirmed_at IS NOT NULL', [body.email])).rows[0];
      if (!row || body.password !== password) return json({}, 400);
      return json({ token_type: 'bearer', access_token: token(row.id), refresh_token: `test-refresh-${randomUUID()}` });
    }
    return json({}, url.pathname === '/auth/v1/logout' ? 200 : 404);
  };
  return () => { globalThis.fetch = real; };
}

/** An operator: a tenant-less account (unless given one) with a platform grant only. */
async function operator(pg, tenant = null) {
  const subject = randomUUID();
  const session = randomUUID();
  const email = `${subject}@example.test`;
  await pg.query('INSERT INTO auth.users(id,email,email_confirmed_at) VALUES ($1,$2,now())', [subject, email]);
  await pg.query(`INSERT INTO public.profiles(id,status,tenant_id) VALUES ($1,'active',$2)
    ON CONFLICT (id) DO UPDATE SET status='active', tenant_id=EXCLUDED.tenant_id`, [subject, tenant]);
  await pg.query(`INSERT INTO public.access_grants(scope_kind,principal_id,operations,effective_from,status,granted_by,
      intent_id,request_digest,grant_key,role)
    VALUES ('PLATFORM',$1,ARRAY['platform.tenant.provision'],now() - interval '1 day','ACTIVE',$5,$2,$3,$4,'platform_operator')`,
    [subject, randomUUID(), 'a'.repeat(64), randomUUID().replaceAll('-', '').padEnd(64, '0'), randomUUID()]);
  const factor = randomUUID();
  await pg.query(`INSERT INTO auth.mfa_factors(id,user_id,factor_type,status) VALUES ($1,$2,'totp','verified')`, [factor, subject]);
  const { rows: [elevated] } = await pg.query('SELECT public.auth_mfa_elevate($1,$2,$3) AS ok', [subject, session, factor]);
  assert.equal(elevated.ok, true);
  return { subject, bearer: `Bearer ${token(subject, session)}` };
}

test('what two operators publish over HTTP is what a new school signs up against', { timeout: 240_000 }, async (t) => {
  const replay = await replayChain(new URL('../../../../supabase/migrations', import.meta.url).pathname);
  const pg = replay.db;
  t.after(() => pg.close());
  assert.deepEqual(replay.failures, []);
  t.after(providerDouble(pg));
  const key = (byte) => Buffer.alloc(32, byte).toString('base64url');
  const env = { ...practiceEnvironment(), ...overlaySettings(),
    SELF_SIGNUP_HASH_KEY: key(3), BFF_HANDLE_KEY_PRACTICE: key(1), BFF_ENCRYPTION_KEY_PRACTICE: key(2),
    BFF_SUBJECT_REFERENCE_KEY: key(4), AUTH_CEREMONY_HASH_KEY: key(5),
    BRIGHTPATH_RELEASE_PRACTICE_STACK: practiceEnvironment().BRIGHTPATH_RELEASE_PRACTICE_STACK,
    BFF_PORTAL_ORIGIN: origin, SUPABASE_URL: PROVIDER, SUPABASE_SERVICE_ROLE_KEY: 'test-token-1',
    SUPABASE_ANON_KEY: 'test-token-2', NODE_ENV: 'test', AUTH_JWKS_VALIDATION: 'dual',
    SUPABASE_JWT_SECRET: jwtSecret, ENCRYPTION_KEY: 'x'.repeat(40),
    EVENT_FEED_CURSOR_SECRET: 'x'.repeat(40),
    FRONTEND_URL: 'http://localhost:8080', CRON_SECRET: 'c'.repeat(48),
    THROTTLE_SHORT: '1000', THROTTLE_MEDIUM: '1000', THROTTLE_LONG: '1000' };
  await pg.exec(tracked('signup-safeguard-policy.sql'));
  const owner = testSigner('practice-owner');
  const practiceBoot = bootFixture(owner);
  const steppedUp = new Set();
  const stepUp = { hasFreshElevation: async (actor) => steppedUp.has(actor) };
  const booted = await bootApplication(pg, { boot: practiceBoot, env, stepUp });
  t.after(() => booted.close());
  const http = () => request(booted.app.getHttpServer());
  const data = (reply) => reply.body.data ?? reply.body;
  const { mailbox } = booted.app.get(SIGNUP_PERSON_BFF_RUNTIME, { strict: false });

  const headers = { Origin: origin, 'Sec-Fetch-Site': 'same-origin', 'Sec-Fetch-Mode': 'cors', 'Sec-Fetch-Dest': 'empty' };
  const signup = '/api/v1/practice/signup';
  async function confirmed(email) {
    const boot = await http().post(`${signup}/bootstrap`).set(headers).send({}).expect(200);
    const browser = { ...headers, Cookie: boot.headers['set-cookie'][0].split(';')[0], 'X-BP-CSRF': boot.headers['x-bp-csrf'] };
    await http().post(`${signup}/register`).set(browser).send({ email, password }).expect(200);
    const code = mailbox.take(email).text.match(/\d{6}/)[0];
    const reply = await http().post(`${signup}/confirm`).set(browser).send({ code }).expect(200);
    assert.deepEqual(data(reply).price, { status: 'unpublished' });
    return browser;
  }
  const open = (browser, intent, name = 'Synthetic school') => http().post(`${signup}/school`).set(browser).set('Idempotency-Key', intent)
    .send({ name, country_code: 'KE', institution_type: 'PRIMARY', topology: 'standalone',
      expected_student_count: 80, password });

  const founder = await confirmed('founder@example.test');
  const early = await open(founder, 'idem-1');
  assert.deepEqual([early.status, early.body.error?.code], [503, 'SCHOOL_TRIAL_OFFER_UNAVAILABLE'], JSON.stringify(early.body));

  const [drafter, approver, grantOnly] = [await operator(pg), await operator(pg), await operator(pg)];
  installRoster(t, owner, practiceBoot, [drafter.subject, approver.subject]);
  steppedUp.add(drafter.subject).add(approver.subject).add(grantOnly.subject);
  const base = '/api/v1/platform/pricing/versions';
  const price = (currency, unit) => ({ currency, period: 'term', unit_minor: unit, minimum_minor: '100',
    prepaid: true, all_modules: true, setup_fee_minor: '0', sms_pricing: 'at_cost' });
  const effective = new Date(Date.now() + 10_000);
  const published = {};
  for (const [kind, payload] of [
    ['price_list', { prices: { KENYA: price('KES', '12345'), AFRICA: price('USD', '91'), WORLD: price('USD', '210') } }],
    ['region_map', { countries: { KE: 'KENYA' } }],
    ['trial_terms', { terms: { length_days: 21, sms_allowance: 5 } }],
  ]) {
    const drafted = await http().post(base).set('Authorization', drafter.bearer)
      .send({ kind, effective_at: effective.toISOString(), intent_id: `draft-${kind}`, ...payload });
    assert.equal(drafted.status, 201, JSON.stringify(drafted.body));
    const approve = (who) => http().post(`${base}/${data(drafted).id}/approve`)
      .set('Authorization', who.bearer).send({ intent_id: `approve-${kind}-${who.subject.slice(0, 8)}` });
    // Publishing takes two different operators.
    assert.equal((await approve(drafter)).status, 409);
    const approved = await approve(approver);
    assert.equal(approved.status, 201, JSON.stringify(approved.body));
    published[kind] = data(approved).version_id;
  }
  await new Promise((done) => setTimeout(done, Math.max(0, effective.getTime() - Date.now()) + 500));

  // P8-61: the person sees those versions' price before the school exists.
  const shown = data(await http().get(`${signup}/resume`).set(founder).expect(200)).price;
  assert.deepEqual([shown.status, shown.trial_days, shown.price_list_version_id, shown.regions.KENYA.unit_minor],
    ['published', 21, published.price_list, '12345']);

  const reply = await open(founder, 'idem-1');
  assert.equal(reply.status, 200, JSON.stringify(reply.body));
  const { rows: [school] } = await pg.query(`SELECT founder_subject, result FROM school_signup_commits
    WHERE verified_email='founder@example.test'`);
  const { rows: offers } = await pg.query(`SELECT trial_days, terms_ref FROM commercial_offers WHERE tenant_id=$1`,
    [school.result.tenantId]);
  assert.deepEqual(offers, [{ trial_days: 21,
    terms_ref: `trial-terms:${published.trial_terms};price-list:${published.price_list}` }]);

  // Without a fresh step-up a rostered, granted operator writes nothing.
  steppedUp.delete(drafter.subject);
  const stale = await http().post(base).set('Authorization', drafter.bearer)
    .send({ kind: 'region_map', effective_at: new Date(Date.now() + 60_000).toISOString(), intent_id: 'draft-stale', countries: { KE: 'KENYA' } });
  assert.deepEqual([stale.status, stale.body.error?.code], [403, 'LIFECYCLE.STEP_UP.REQUIRED'], JSON.stringify(stale.body));
  steppedUp.add(drafter.subject);

  // P8-65 / P8-73: two schools sign up at the same time, from the same empty
  // database. Each person's mail, session, price and rows stay their own.
  async function registered(email) {
    const boot = await http().post(`${signup}/bootstrap`).set(headers).send({}).expect(200);
    const browser = { ...headers, Cookie: boot.headers['set-cookie'][0].split(';')[0], 'X-BP-CSRF': boot.headers['x-bp-csrf'] };
    await http().post(`${signup}/register`).set(browser).send({ email, password }).expect(200);
    return browser;
  }
  const emails = ['north@example.test', 'south@example.test'];
  const [north, south] = await Promise.all(emails.map(registered));
  const [northCode, southCode] = emails.map((email) => {
    const message = mailbox.take(email);
    assert.equal(message.to, email);
    assert.equal(mailbox.take(email), null, 'one registration sends one message');
    return message.text.match(/\d{6}/)[0];
  });
  if (northCode !== southCode) {
    const crossed = await http().post(`${signup}/confirm`).set(south).send({ code: northCode });
    assert.ok(crossed.status >= 400, `another person's code answered ${crossed.status}`);
  }
  await Promise.all([[north, northCode], [south, southCode]].map(([browser, code]) =>
    http().post(`${signup}/confirm`).set(browser).send({ code }).expect(200)));
  // Each live browser session resumes without the other person's mail address.
  for (const [own, otherEmail] of [[north, emails[1]], [south, emails[0]]]) {
    const read = await http().get(`${signup}/resume`).set(own);
    assert.equal(read.status, 200);
    assert.ok(!JSON.stringify(read.body).includes(otherEmail));
  }
  const opened = await Promise.all([open(north, 'idem-north', 'North school'), open(south, 'idem-south', 'South school')]);
  for (const one of opened) assert.equal(one.status, 200, JSON.stringify(one.body));
  const { rows: commits } = await pg.query(`SELECT verified_email, founder_subject, result FROM school_signup_commits
    WHERE verified_email = ANY($1::text[]) ORDER BY verified_email`, [emails]);
  assert.equal(commits.length, 2);
  const [first, second] = commits;
  assert.notEqual(first.founder_subject, second.founder_subject);
  for (const key of ['tenantId', 'schoolId']) assert.notEqual(first.result[key], second.result[key]);
  for (const [own, other, email] of [[first, second, emails[0]], [second, first, emails[1]]]) {
    assert.equal(own.verified_email, email);
    const tenant = own.result.tenantId;
    const count = async (sql, values) => (await pg.query(sql, values)).rows[0].n;
    // One priced offer and one trial record each, on the published terms.
    const { rows: priced } = await pg.query('SELECT trial_days, terms_ref FROM commercial_offers WHERE tenant_id=$1', [tenant]);
    assert.deepEqual(priced, [{ trial_days: 21, terms_ref: `trial-terms:${published.trial_terms};price-list:${published.price_list}` }]);
    assert.equal(await count('SELECT count(*)::int n FROM school_trial_lifecycle WHERE tenant_id=$1', [tenant]), 1);
    assert.equal(await count('SELECT count(*)::int n FROM access_grants WHERE tenant_id=$1 AND principal_id=$2', [tenant, other.founder_subject]), 0);
    assert.ok(await count('SELECT count(*)::int n FROM access_grants WHERE tenant_id=$1 AND principal_id=$2', [tenant, own.founder_subject]) > 0);
  }

  // Nobody else reaches the publication routes.
  // A grant with no roster duty admits no write.
  const unnamed = await http().post(base).set('Authorization', grantOnly.bearer)
    .send({ kind: 'region_map', effective_at: new Date(Date.now() + 60_000).toISOString(), intent_id: 'draft-unnamed', countries: { KE: 'KENYA' } });
  assert.equal(unnamed.status, 403, JSON.stringify(unnamed.body));
  const list = (who, extra = {}) => http().get(`${base}?kind=price_list`)
    .set({ ...(who ? { Authorization: who } : {}), ...extra });
  assert.equal((await list(drafter.bearer)).status, 200);
  assert.equal((await list(null)).status, 401);
  // No operator grant: the founder of the new school, an account with a school.
  assert.equal((await list(`Bearer ${token(school.founder_subject)}`)).status, 403);
  // An operator grant on an account that has a school admits nothing.
  const tenanted = await operator(pg, school.result.tenantId);
  assert.equal((await list(tenanted.bearer)).status, 403);
  // A support session is refused outright (INV-AUTHZ-351).
  const support = await list(drafter.bearer, { 'x-impersonation-token': `impersonation_${randomUUID()}` });
  assert.ok([401, 403].includes(support.status), `support session answered ${support.status}`);
  assert.ok(!support.body.data);
  assert.equal((await pg.query('SELECT count(*)::int n FROM user_roles WHERE user_id = ANY($1::uuid[])',
    [[drafter.subject, approver.subject]])).rows[0].n, 0);
});
