// Route binding of the two-school port: the whole AppModule (real global and
// route guards, real PrismaService) over the replayed migration chain in an
// in-process PostgreSQL. No Docker, no served stack, no live database.
// Stand-ins, all named: the identity provider (HTTP double issuing signed
// tokens), the practice mail capture, the provider second factor (written by the
// product's own auth_mfa_elevate function), the practice boot policy and the
// search client. What has no route or no bound provider throws NOT_BOUND.
import { stackClock } from './stack.clock.mjs';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { replayChain } from '../../../../scripts/lib/pglite-whole-chain-replay.mjs';
import { bootApplication } from '../signup-integration/booted-app.mjs';

const require = createRequire(new URL('../../../../backend/package.json', import.meta.url));
require('ts-node').register({ transpileOnly: true,
  project: fileURLToPath(new URL('../../../../backend/tsconfig.json', import.meta.url)) });
const load = (path) => require(fileURLToPath(new URL(`../../../../backend/src/${path}`, import.meta.url)));
const request = require('supertest');
const { sign } = require('jsonwebtoken');

const PROVIDER = 'https://provider.test';
const ORIGIN_HEADERS = { 'Sec-Fetch-Site': 'same-origin', 'Sec-Fetch-Mode': 'cors', 'Sec-Fetch-Dest': 'empty' };
const JWT_SECRET = 'test-only-user-jwt-secret-of-32-characters';

export const notBound = (operation, reason) => {
  throw Object.assign(new Error(`NOT_BOUND:${operation}: ${reason}`), { notBound: operation });
};

const tracked = (name) => readFileSync(new URL(`../${name}`, import.meta.url), 'utf8');

/** A GoTrue-shaped double whose access tokens the application really verifies. */
function providerDouble(pg) {
  const real = globalThis.fetch;
  const sessions = new Map();
  const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
  const user = async (id) => (await pg.query('SELECT id,email,email_confirmed_at FROM auth.users WHERE id=$1', [id])).rows[0];
  const issue = (subject) => {
    const session = randomUUID();
    sessions.set(subject, session);
    const now = Math.floor(stackClock.read() / 1000);
    return sign({ sub: subject, role: 'authenticated', session_id: session, iat: now, exp: now + 3600 }, JWT_SECRET,
      { algorithm: 'HS256', audience: 'authenticated', issuer: `${PROVIDER}/auth/v1` });
  };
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
      return row ? json({ token_type: 'bearer', access_token: issue(row.id), refresh_token: randomUUID() }) : json({}, 400);
    }
    if (url.pathname === '/auth/v1/logout') return json({});
    return json({}, 404);
  };
  return { issue, sessions, restore: () => { globalThis.fetch = real; } };
}

/** NAME: value pairs of the practice overlay's one environment block. */
function overlaySettings() {
  const rows = tracked('docker-compose.signup-practice.yml').split('\n')
    .map((line) => /^ {6}([A-Z][A-Z0-9_]*):(.*)$/.exec(line)).filter(Boolean);
  return Object.fromEntries(rows.map((row) => [row[1], row[2].trim().replace(/^"(.*)"$/, '$1')]));
}

/** One operator drafts, another approves: the product's own database functions. */
async function publishTerms(pg) {
  const [drafter, approver] = [randomUUID(), randomUUID()];
  const seeded = async (table) => (await pg.query(`SELECT payload FROM public.${table} WHERE version = 1`)).rows[0].payload;
  const publications = [['price_list', await seeded('platform_price_list_versions')],
    ['region_map', await seeded('platform_region_map_versions')], ['trial_terms', { length_days: 30, sms_allowance: 7 }]];
  for (const [kind, payload] of publications) {
    const drafted = (await pg.query('SELECT public.platform_price_draft($1,$2,$3::jsonb,$4,$5) AS document',
      [kind, new Date(stackClock.read() + 1000), JSON.stringify(payload), drafter, randomUUID()])).rows[0].document;
    assert.equal(drafted.ok, true, JSON.stringify(drafted));
    const approved = (await pg.query('SELECT public.platform_price_approve($1,$2,$3) AS document',
      [drafted.document.id, approver, randomUUID()])).rows[0].document;
    assert.equal(approved.ok, true, JSON.stringify(approved));
    stackClock.set(stackClock.read() + 2000);
  }
}

export async function openRouteStack() {
  const replay = await replayChain(fileURLToPath(new URL('../../../../supabase/migrations', import.meta.url)));
  assert.deepEqual(replay.failures, []);
  const pg = replay.db;
  const provider = providerDouble(pg);
  const { bootFixture, practiceEnvironment, origin } = load('signup-integration/signup-integration.spec-helper.ts');
  const { SIGNUP_PERSON_BFF_RUNTIME } = load('signup-integration/signup-person-bff.runtime.ts');
  const key = (byte) => Buffer.alloc(32, byte).toString('base64url');
  const env = { ...practiceEnvironment(), ...overlaySettings(),
    SELF_SIGNUP_HASH_KEY: key(3), BFF_HANDLE_KEY_PRACTICE: key(1), BFF_ENCRYPTION_KEY_PRACTICE: key(2),
    BFF_SUBJECT_REFERENCE_KEY: key(4), AUTH_CEREMONY_HASH_KEY: key(5),
    BRIGHTPATH_RELEASE_PRACTICE_STACK: practiceEnvironment().BRIGHTPATH_RELEASE_PRACTICE_STACK,
    BFF_PORTAL_ORIGIN: origin, NODE_ENV: 'test', AUTH_JWKS_VALIDATION: 'dual', SUPABASE_JWT_SECRET: JWT_SECRET,
    SUPABASE_URL: PROVIDER, SUPABASE_SERVICE_ROLE_KEY: 'test-token-1', SUPABASE_ANON_KEY: 'test-token-2',
    ENCRYPTION_KEY: 'test-only-encryption-key-32-characters', EVENT_FEED_CURSOR_SECRET: 'test-only-cursor-secret-32-characters',
    FRONTEND_URL: 'http://localhost:8080', CRON_SECRET: 'c'.repeat(48),
    THROTTLE_SHORT: '1000', THROTTLE_MEDIUM: '1000', THROTTLE_LONG: '1000',
    PG_POOL_IDLE_TIMEOUT_MS: '600000', PG_POOL_ACQUIRE_TIMEOUT_MS: '30000' };
  await pg.exec(tracked('signup-safeguard-policy.sql'));
  await publishTerms(pg);
  const booted = await bootApplication(pg, { boot: bootFixture(), env, maxConnections: 10 });
  const mailbox = booted.app.get(SIGNUP_PERSON_BFF_RUNTIME, { strict: false }).mailbox;
  const server = () => request(booted.app.getHttpServer());
  const transcript = [];

  /** A route call whose refusals the caller reads; never an ignored failure. */
  const send = async (verb, path, { headers = {}, body, expect } = {}) => {
    let call = server()[verb](`/api/v1${path}`).set(headers);
    if (body !== undefined) call = call.send(body);
    const reply = await call;
    transcript.push(`${verb.toUpperCase()} ${path.split('?')[0]} ${reply.status}`);
    if (expect) assert.ok(expect.includes(reply.status), `${verb} ${path} answered ${reply.status} ${JSON.stringify(reply.body)}`);
    return reply;
  };
  const data = (reply) => reply.body.data ?? reply.body;

  /** A fresh signed provider token with a verified second factor, as headers. */
  const bearer = async (session) => {
    const token = provider.issue(session.subject);
    const factor = session.factor ?? (session.factor = randomUUID());
    await pg.query(`INSERT INTO auth.mfa_factors(id,user_id,factor_type,status) VALUES ($1,$2,'totp','verified')
      ON CONFLICT (id) DO NOTHING`, [factor, session.subject]);
    const { rows: [elevated] } = await pg.query('SELECT public.auth_mfa_elevate($1,$2,$3) AS ok',
      [session.subject, provider.sessions.get(session.subject), factor]);
    assert.equal(elevated.ok, true, 'SECOND_FACTOR_REFUSED');
    return { Authorization: `Bearer ${token}` };
  };

  const standing = async (session) => data(await send('get', '/practice/school-standing',
    { headers: await bearer(session), expect: [200] }));

  /** A write the founder's grant admits and the school's standing governs. An
   * empty body writes nothing: the read-only guard answers 402, or validation 400. */
  const writeGuard = async (session) => {
    const probe = await send('post', '/academic/cohorts', { headers: await bearer(session), body: {}, expect: [400, 402] });
    return readOnly(probe) ? 'read-only' : 'writable';
  };

  const readOnly = (reply) => reply.status === 402 && reply.body.error?.code === 'SUBSCRIPTION.INACTIVE';

  /** The product's own chain to a class: academic year, then its calendar. A
   * signed-up school holds no institution level and no route the founder is
   * admitted to sets one, so the calendar is refused and no class can exist. */
  const classWrite = async (session) => {
    const year = new Date(stackClock.read()).getUTCFullYear() + 1;
    const made = data(await send('post', '/academic/calendar-years', { headers: await bearer(session), expect: [201],
      body: { intent_id: randomUUID(), name: `Year ${year}`, start_date: `${year}-01-05`, end_date: `${year}-12-01` } }));
    const draft = await send('post', '/academic/calendars', { headers: await bearer(session), expect: [409],
      body: { intent_id: randomUUID(), academic_year_id: made.id,
        terms: [{ term_no: 1, label: 'Term 1', starts_on: `${year}-01-05`, ends_on: `${year}-04-01` }] } });
    notBound('writeRecord', `${draft.body.error.code}: a signed-up school has no institution level`);
  };

  const ports = {
    async describe() {
      const { rows: [row] } = await pg.query(`SELECT (SELECT count(*)::int FROM schools) + (SELECT count(*)::int FROM tenants) AS n`);
      // No provider simulator is wired to the application: the list is empty.
      return { runtime: env.BRIGHTPATH_RELEASE_PRACTICE_STACK ? 'practice' : 'unknown',
        database: row.n === 0 ? 'empty' : 'nonempty', clock: 'stack-test-clock', providers: [] };
    },
    async clockRead() { return stackClock.read(); },
    async clockSet({ instant }) { stackClock.set(instant); },
    async register({ email, password: secret }) {
      const boot = await send('post', '/practice/signup/bootstrap', { headers: { Origin: origin, ...ORIGIN_HEADERS }, body: {}, expect: [200] });
      const headers = { Origin: origin, ...ORIGIN_HEADERS, Cookie: boot.headers['set-cookie'][0].split(';')[0],
        'X-BP-CSRF': boot.headers['x-bp-csrf'] };
      await send('post', '/practice/signup/register', { headers, body: { email, password: secret }, expect: [200] });
      return { headers, email, password: secret };
    },
    async receiveConfirmation({ registration }) {
      const mail = mailbox.take(registration.email);
      return { code: mail.text.match(/\d{6}/)[0] };
    },
    async confirm({ registration, proof }) {
      await send('post', '/practice/signup/confirm', { headers: registration.headers, body: { code: proof.code }, expect: [200] });
      return { session: { headers: registration.headers, email: registration.email, password: registration.password } };
    },
    async openSchool({ intent, name, country, institutionType }, session) {
      await send('post', '/practice/signup/school', { headers: { ...session.headers, 'Idempotency-Key': intent }, expect: [200],
        body: { name, country_code: country, institution_type: institutionType.toUpperCase(), topology: 'standalone',
          expected_student_count: 80, password: session.password } });
      // No route names the founder's tenant or trial start; read the commit row the route wrote.
      const { rows: [commit] } = await pg.query('SELECT founder_subject, result FROM school_signup_commits WHERE verified_email=$1',
        [session.email]);
      Object.assign(session, { subject: commit.founder_subject, tenantId: commit.result.tenantId });
      const offer = data(await send('get', '/practice/school-offer', { headers: await bearer(session), expect: [200] }));
      session.schoolId = offer.school_ref;
      return { tenantId: session.tenantId, schoolId: session.schoolId,
        trialStart: Date.parse(commit.result.trialStartsAt), trialEnd: Date.parse(commit.result.trialEndsAt),
        policyVersion: offer.trial_terms_ref };
    },
    async snapshot(_body, session) {
      const view = await standing(session);
      const access = { trial: 'trial', read_only: 'read-only' }[view.state] ?? view.state;
      const guard = await writeGuard(session);
      return { tenantId: session.tenantId, schoolId: session.schoolId, access,
        guardAccess: guard === 'read-only' ? 'read-only' : 'trial',
        // Standing is recomputed for every request and never shared (SchoolStanding).
        cacheUntil: stackClock.read(), trialEnd: Date.parse(view.trialEndsAt),
        daysLeft: view.daysLeft, paidStart: null, paidEnd: null, graceEnd: null };
    },
    async writeRecord({ kind }, session) {
      if ((await writeGuard(session)) === 'read-only') return { refused: 'READ_ONLY' };
      if (kind === 'class') return classWrite(session);
      notBound('writeRecord', `no ${kind ?? 'attendance'} can be written before a class exists`);
    },
    async readRecord() { notBound('readRecord', 'no class, learner or attendance record can be written yet'); },
    async patchRecord() { notBound('patchRecord', 'no class, learner or attendance record can be written yet'); },
    async listRecords() { notBound('listRecords', 'no class, learner or attendance record can be written yet'); },
    async exportRecords() { notBound('exportRecords', 'no export route serves cohorts and no export grant source exists (OWNER-EXPORT-001)'); },
    async quote() { notBound('quote', 'no school quote route; the signup accepted-quote port is the refusing default'); },
    async checkout() { notBound('checkout', 'no school subscription checkout; the signup payment port is SIGNUP_PAYMENT_UNBOUND'); },
    async providerCallback() { notBound('providerCallback', 'no provider binding settles a school trial payment'); },
    async requestSecondTrial() { notBound('requestSecondTrial', 'no route asks for a second trial; the service refusal is covered by signup-integration'); },
  };

  return {
    app: booted.app, pg, transcript, send, bearer, data,
    stack: {
      simulators: {},
      async call(operation, { session, body }) {
        const port = ports[operation];
        if (!port) throw new Error(`UNKNOWN_PORT:${operation}`);
        return port(body, session);
      },
    },
    async close() {
      await booted.close();
      provider.restore();
      await pg.close();
    },
  };
}
