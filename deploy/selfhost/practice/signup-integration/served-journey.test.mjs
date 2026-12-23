// The served practice runtime as SignupIntegrationModule composes it: published
// trial offers, mounted safeguards, the real handoff and the real guards, over
// the replayed migration chain. Doubles: the identity provider (HTTP) and its
// token verification, and the principal that BFF intake would resolve.
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import test from 'node:test';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { readFileSync } from 'node:fs';
import { replayChain } from '../../../../scripts/lib/pglite-whole-chain-replay.mjs';
import { prismaFake } from './prisma.fake.mjs';

const require = createRequire(new URL('../../../../backend/package.json', import.meta.url));
require('ts-node').register({ transpileOnly: true,
  project: fileURLToPath(new URL('../../../../backend/tsconfig.json', import.meta.url)) });
const load = (path) => require(fileURLToPath(new URL(`../../../../backend/src/${path}`, import.meta.url)));
const { createSignupPersonBffRuntime, SIGNUP_PERSON_BFF_RUNTIME } = load('signup-integration/signup-person-bff.runtime.ts');
const { SignupPersonBffController } = load('signup-integration/signup-person-bff.controller.ts');
const { signupTrialOffers } = load('signup-integration/signup-published-trial-offer.helper.ts');
const { bootFixture, practiceEnvironment, origin } = load('signup-integration/signup-integration.spec-helper.ts');
const { signupVerifiedOwner } = load('signup-integration/signup-trial-opening.helper.ts');
const { SchoolSignupService } = load('school-signup/school-signup.service.ts');
const { schoolSignupTrial } = load('school-signup/school-signup-trial.helper.ts');
const { PolicySignupFounderIssuer } = load('school-signup/school-signup-policy-issuer.helper.ts');
const { prismaSchoolSignupStore, providerSignupIdentity } = load('domain-persistence/tenant-provisioning-self-store.helper.ts');
const { SchoolStanding } = load('school-standing/school-standing.service.ts');
const { SchoolReadOnlyGuard } = load('school-standing/school-read-only.guard.ts');
const { SchoolStandingController } = load('school-standing/school-standing.controller.ts');
const { SCHOOL_STANDING } = load('school-standing/school-standing.service.ts');
const { AllowWhileReadOnly } = load('school-standing/school-standing.decorator.ts');
const { SubscriptionGuard } = load('common/guards/subscription.guard.ts');
const { SkipSubscription } = load('common/decorators/skip-subscription.decorator.ts');
const { PrismaService } = load('prisma/prisma.service.ts');
const { CacheService } = load('cache/cache.service.ts');
const { SupabaseGuard } = load('auth/supabase.guard.ts');
const { Controller, Get, Post } = require('@nestjs/common');
const { APP_GUARD } = require('@nestjs/core');
const { MfaPolicyGuard } = load('auth/mfa-policy.guard.ts');
const { ALLOW_WITHOUT_MFA_KEY } = load('auth/allow-without-mfa.decorator.ts');
const { WebSessionMfaCeremonyController } = load('auth/web-ceremonies/mfa-ceremony.controller.ts');
const { attachSnapshot } = load('auth-ceremonies/authorization-snapshot.helper.ts');
const { BffSessionCrypto } = load('auth/bff-session-crypto.helper.ts');
const { BffHttpPolicy } = load('auth/bff-http-policy.helper.ts');
const { HttpExceptionFilter } = load('common/filters/http-exception.filter.ts');
const { Test } = require('@nestjs/testing');
const { ValidationPipe } = require('@nestjs/common');
const request = require('supertest');

const password = ['Test', 'only', '0001', '!'].join('-');
// Explicit test-only published terms. The price list owns publication; sign-up
// reads it through SignupTrialTermsSource, whose default binding refuses.
const publication = { id: randomUUID(), priceListId: randomUUID(), effectiveAt: new Date('2026-12-22T00:00:00Z') };
const publishedTerms = {
  read: async () => publication.effectiveAt > new Date() ? null : {
    terms_id: publication.id, version: 1, length_days: 30, sms_allowance: 5,
    effective_at: publication.effectiveAt, publication_id: publication.id,
    recorded_at: publication.effectiveAt, price_list_id: publication.priceListId,
  },
};
const publishedSignupTrialOffers = signupTrialOffers(publishedTerms);
const PROVIDER = 'https://provider.test';
const tracked = (name) => readFileSync(new URL('../' + name, import.meta.url), 'utf8');

/** NAME: value pairs of the practice overlay's one environment block. */
function overlaySettings() {
  const rows = tracked('docker-compose.signup-practice.yml').split('\n')
    .map((line) => /^      ([A-Z][A-Z0-9_]*):(.*)$/.exec(line)).filter(Boolean);
  return Object.fromEntries(rows.map((row) => [row[1], row[2].trim().replace(/^"(.*)"$/, '$1')]));
}

/** Every setting the served sign-up runtime reads that a stack must supply. */
const SIGNUP_SETTINGS = ['NODE_ENV', 'BRIGHTPATH_RELEASE_PRACTICE_STACK', 'SELF_SIGNUP_ENABLED',
  'SELF_SIGNUP_HASH_KEY', 'SELF_SIGNUP_POLICY_VERSION', 'SIGNUP_SAFEGUARD_POLICY_VERSION',
  'BFF_WEB_SESSION_ENABLED', 'BFF_PORTAL_ORIGIN', 'BFF_SESSION_ACTIVE_KEY_ID', 'BFF_SESSION_KEYS',
  'BFF_IDLE_TIMEOUT_SECONDS', 'BFF_ABSOLUTE_TIMEOUT_SECONDS', 'BFF_HANDLE_KEY_PRACTICE',
  'BFF_ENCRYPTION_KEY_PRACTICE',
  // The founder's sign-in and enrolment (INV-AUTHZ-562): 503 and 404 without these.
  'BFF_CEREMONIES_ENABLED', 'BFF_SUBJECT_REFERENCE_KEY', 'AUTH_CEREMONY_HASH_KEY'];
const SECRET_SETTINGS = ['SELF_SIGNUP_HASH_KEY', 'BFF_HANDLE_KEY_PRACTICE', 'BFF_ENCRYPTION_KEY_PRACTICE',
  'BFF_SUBJECT_REFERENCE_KEY', 'AUTH_CEREMONY_HASH_KEY'];

/** A GoTrue-shaped double: users live in auth.users, access tokens can be revoked. */
function providerDouble(pg) {
  const tokens = new Map();
  const calls = { password: 0, logout: 0 };
  const real = globalThis.fetch;
  const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
  const user = async (id) => (await pg().query('SELECT id,email,email_confirmed_at FROM auth.users WHERE id=$1', [id])).rows[0];
  const fake = async (input, init = {}) => {
    if (typeof input !== 'string' || !input.startsWith(PROVIDER)) return real(input, init);
    const url = new URL(input);
    const body = init.body ? JSON.parse(init.body) : {};
    const bearer = new Headers(init.headers).get('authorization')?.slice(7);
    if (url.pathname === '/auth/v1/admin/users') {
      await pg().query('INSERT INTO auth.users(id,email) VALUES ($1,$2)', [body.id, body.email]);
      return json({ id: body.id, email: body.email });
    }
    if (url.pathname.startsWith('/auth/v1/admin/users/')) {
      const id = url.pathname.split('/').pop();
      if (init.method === 'PUT') await pg().query('UPDATE auth.users SET email_confirmed_at=clock_timestamp() WHERE id=$1', [id]);
      const row = await user(id);
      return row ? json({ id: row.id, email: row.email, email_confirmed_at: row.email_confirmed_at }) : json({}, 404);
    }
    if (url.pathname === '/auth/v1/token') {
      calls.password += 1;
      const row = (await pg().query('SELECT id FROM auth.users WHERE email=$1 AND email_confirmed_at IS NOT NULL', [body.email])).rows[0];
      if (!row || body.password !== password) return json({}, 400);
      const access = `test-access-${calls.password}`;
      tokens.set(access, row.id);
      return json({ token_type: 'bearer', access_token: access, refresh_token: `test-refresh-${calls.password}` });
    }
    if (url.pathname === '/auth/v1/logout') {
      calls.logout += 1;
      return tokens.delete(bearer) ? json({}) : json({}, 401);
    }
    return json({}, 404);
  };
  globalThis.fetch = fake;
  return { tokens, calls, restore: () => { globalThis.fetch = real; } };
}

/** The real read-only and subscription guards in AppModule's order, over probe
 * routes. The principal stands for what BFF intake would have resolved. */
async function standingProbeApp(prisma, standing, principals) {
  class ProbePrincipalGuard {
    canActivate(context) {
      const probe = context.switchToHttp().getRequest();
      const tenant = principals.get(probe.headers['x-probe-principal']);
      if (tenant) probe.user = { tenant_id: tenant };
      return true;
    }
  }
  class ProbeController {
    read() { return { ok: true }; }
    write() { return { ok: true }; }
    billing() { return { ok: true }; }
    export() { return { ok: true }; }
  }
  const mark = (name, ...decorators) => {
    for (const decorate of decorators) decorate(ProbeController.prototype, name,
      Object.getOwnPropertyDescriptor(ProbeController.prototype, name));
  };
  Controller('probe')(ProbeController);
  mark('read', Get('records'));
  mark('write', Post('records'));
  mark('billing', Post('billing'), SkipSubscription());
  mark('export', Post('exports'), AllowWhileReadOnly());
  const module = await Test.createTestingModule({
    controllers: [ProbeController, SchoolStandingController],
    providers: [
      { provide: PrismaService, useValue: prisma },
      { provide: CacheService, useValue: { isAvailable: () => false } },
      { provide: SCHOOL_STANDING, useValue: standing },
      { provide: APP_GUARD, useClass: ProbePrincipalGuard },
      { provide: APP_GUARD, useClass: SchoolReadOnlyGuard },
      { provide: APP_GUARD, useClass: SubscriptionGuard },
    ],
  }).overrideGuard(SupabaseGuard).useValue({ canActivate: () => true }).compile();
  const app = module.createNestApplication();
  app.useGlobalFilters(new HttpExceptionFilter());
  await app.init();
  return app;
}

test('served practice runtime opens, guards and safeguards a self sign-up school', { timeout: 240_000 }, async (t) => {
  const replay = await replayChain(new URL('../../../../supabase/migrations', import.meta.url).pathname);
  const pg = replay.db;
  t.after(() => pg.close());
  assert.deepEqual(replay.failures, []);
  const prisma = prismaFake(pg);
  const db = { $queryRaw: prisma.tx.$queryRaw, $transaction: prisma.$transaction };
  const provider = providerDouble(() => pg);
  t.after(provider.restore);
  const key = (byte) => Buffer.alloc(32, byte).toString('base64url');
  const overlay = overlaySettings();
  assert.deepEqual(SIGNUP_SETTINGS.filter((name) => !(name in overlay)), []);
  // The overlay supplies the names and the public values; the test fills each placeholder.
  const filled = { SELF_SIGNUP_HASH_KEY: key(3), BFF_HANDLE_KEY_PRACTICE: key(1),
    BFF_ENCRYPTION_KEY_PRACTICE: key(2), BRIGHTPATH_RELEASE_PRACTICE_STACK: practiceEnvironment().BRIGHTPATH_RELEASE_PRACTICE_STACK,
    BFF_PORTAL_ORIGIN: origin };
  const env = { ...practiceEnvironment(), ...overlay, ...filled,
    SUPABASE_URL: PROVIDER, SUPABASE_SERVICE_ROLE_KEY: 'test-token-1', SUPABASE_ANON_KEY: 'test-token-2' };
  const bffCrypto = new BffSessionCrypto('practice', [{ id: 'practice', handleKey: Buffer.alloc(32, 1), encryptionKey: Buffer.alloc(32, 2) }]);
  const policy = new BffHttpPolicy(origin, 86400, bffCrypto);
  const strategy = { validateProviderAccessToken: async (access) => {
    assert.ok(provider.tokens.has(access));
    return { userId: provider.tokens.get(access), tenant_id: null };
  } };
  const runtime = createSignupPersonBffRuntime(db, bootFixture(), { policy }, () => env,
    { strategy, offers: publishedSignupTrialOffers, terms: publishedTerms });
  assert.ok(runtime?.openSchool);
  const module = await Test.createTestingModule({ controllers: [SignupPersonBffController],
    providers: [{ provide: SIGNUP_PERSON_BFF_RUNTIME, useValue: runtime }] }).compile();
  const app = module.createNestApplication();
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
  app.useGlobalFilters(new HttpExceptionFilter());
  await app.init();
  t.after(() => app.close());
  const headers = { Origin: origin, 'Sec-Fetch-Site': 'same-origin', 'Sec-Fetch-Mode': 'cors', 'Sec-Fetch-Dest': 'empty' };
  const http = () => request(app.getHttpServer());
  async function custody() {
    const boot = await http().post('/practice/signup/bootstrap').set(headers).send({}).expect(200);
    return { ...headers, Cookie: boot.headers['set-cookie'][0].split(';')[0], 'X-BP-CSRF': boot.headers['x-bp-csrf'] };
  }
  async function confirmed(email) {
    const browser = await custody();
    await http().post('/practice/signup/register').set(browser).send({ email, password }).expect(200, { stage: 'confirm_email' });
    const code = runtime.mailbox.take(email).text.match(/\d{6}/)[0];
    await http().post('/practice/signup/confirm').set(browser).send({ code }).expect(200, { stage: 'school_details' });
    return browser;
  }
  const input = { name: 'Synthetic school', country_code: 'KE', institution_type: 'PRIMARY', topology: 'standalone', expected_student_count: 80 };
  const open = (browser, intent, over = {}) => http().post('/practice/signup/school').set(browser)
    .set('Idempotency-Key', intent).send({ ...input, ...over, password });
  const counts = async () => (await pg.query(`SELECT (SELECT count(*)::int FROM schools) schools,
    (SELECT count(*)::int FROM tenants) tenants, (SELECT count(*)::int FROM tenant_trials) trials,
    (SELECT count(*)::int FROM commercial_offers) offers, (SELECT count(*)::int FROM access_grants) grants,
    (SELECT count(*)::int FROM bff_sessions) sessions`)).rows[0];
  const commit = async (email) => (await pg.query(
    'SELECT result, founder_subject, decision_id FROM school_signup_commits WHERE verified_email=$1 ORDER BY created_at', [email])).rows;

  await t.test('AC4 the overlay names every setting and holds no secret', () => {
    for (const name of SECRET_SETTINGS)
      assert.match(overlay[name], new RegExp('^\\$\\{' + name + ':\\?[^}]+\\}$'), name);
    assert.equal(overlay.BRIGHTPATH_RELEASE_PRACTICE_STACK, '');
    assert.equal(overlay.NODE_ENV, 'development');
  });

  await t.test('AC4 registration refuses until the tracked seed publishes the policy', async () => {
    const browser = await custody();
    const early = await http().post('/practice/signup/register').set(browser)
      .send({ email: 'early@example.test', password });
    assert.equal(early.body.error?.code, 'SIGNUP_POLICY_UNAVAILABLE', JSON.stringify(early.body));
    await pg.exec(tracked('signup-safeguard-policy.sql'));
    await pg.exec(tracked('signup-safeguard-policy.sql')); // applying it twice is harmless
    const { rows } = await pg.query('SELECT version FROM public.signup_safeguard_policies');
    assert.deepEqual(rows, [{ version: overlay.SIGNUP_SAFEGUARD_POLICY_VERSION }]);
    await http().post('/practice/signup/register').set(browser)
      .send({ email: 'early@example.test', password }).expect(200, { stage: 'confirm_email' });
    runtime.mailbox.take('early@example.test');
  });

  const opened = {};
  await t.test('AC1 a school opens with an offer issued by the published terms', async () => {
    const browser = await confirmed('founder-a@example.test');
    const reply = await open(browser, 'idem-a-1');
    assert.equal(reply.status, 200, JSON.stringify(reply.body));
    const [row] = await commit('founder-a@example.test');
    opened.a = row;
    assert.equal(reply.body.trialEndsAt, row.result.trialEndsAt);
    assert.equal(Date.parse(row.result.trialEndsAt) - Date.parse(row.result.trialStartsAt), 30 * 86_400_000);
    const { rows } = await pg.query(`SELECT o.price_amount, o.entitlements, o.entitlement_ends_at,
        o.authored_by = a.id AS by_policy, o.approved_by = $2::uuid AS by_publication, o.authored_by <> o.approved_by AS two
      FROM commercial_offers o, school_signup_policy_versions a
      WHERE o.tenant_id=$1`, [row.result.tenantId, publication.id]);
    assert.deepEqual(rows, [{ price_amount: null, entitlements: {}, entitlement_ends_at: null,
      by_policy: true, by_publication: true, two: true }]);
  });

  await t.test('AC1 with no effective published terms the route refuses before the provider', async () => {
    const browser = await confirmed('founder-u@example.test');
    const before = await counts();
    const passwords = provider.calls.password;
    const move = (at) => { publication.effectiveAt = new Date(at); };
    move('2099-01-01T00:00:00Z');
    try {
      const reply = await open(browser, 'idem-u-1').expect(503);
      assert.equal(reply.body.error.code, 'SCHOOL_TRIAL_OFFER_UNAVAILABLE');
    } finally { move('2026-12-22T00:00:00Z'); }
    assert.equal(provider.calls.password, passwords);
    assert.deepEqual(await counts(), before);
  });

  await t.test('AC6 a rolled-back school creation leaves no usable provider session', async () => {
    const browser = await confirmed('founder-r@example.test');
    const before = await counts();
    const passwords = provider.calls.password;
    await pg.query(`CREATE FUNCTION test_refuse_trial() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'test refusal'; END $$`);
    await pg.query('CREATE TRIGGER test_refuse_trial BEFORE INSERT ON school_trial_lifecycle FOR EACH ROW EXECUTE FUNCTION test_refuse_trial()');
    try {
      const reply = await open(browser, 'idem-r-1').expect(503);
      assert.equal(reply.body.error.code, 'SIGNUP_UNAVAILABLE');
    } finally { await pg.query('DROP TRIGGER test_refuse_trial ON school_trial_lifecycle'); }
    assert.equal(provider.calls.password, passwords + 1);
    const issued = `test-access-${provider.calls.password}`;
    assert.equal(provider.tokens.has(issued), false);
    const retry = await fetch(`${PROVIDER}/auth/v1/logout?scope=local`, { method: 'POST', headers: { authorization: `Bearer ${issued}` } });
    assert.equal(retry.status, 401);
    assert.deepEqual(await counts(), before);
    // The same confirmed custody can still open the school.
    await open(browser, 'idem-r-1', { name: 'Retried school' }).expect(200);
  });

  await t.test('AC2 a different founder with the same name opens flagged', async () => {
    const browser = await confirmed('founder-b@example.test');
    await open(browser, 'idem-b-1').expect(200);
    [opened.b] = await commit('founder-b@example.test');
    assert.equal(opened.a.result.duplicateReviewRequired, false);
    assert.equal(opened.b.result.duplicateReviewRequired, true);
  });

  await t.test('AC2 the same founder and name refuses; a recorded operator decision overrides', async () => {
    const school = new SchoolSignupService(prismaSchoolSignupStore(prisma, new PolicySignupFounderIssuer()),
      providerSignupIdentity,
      schoolSignupTrial((connection) => ({ verifiedOwner: signupVerifiedOwner(connection),
        policy: publishedSignupTrialOffers(connection) }), runtime.admission, { now: () => new Date() }),
      runtime.admission);
    const founder = opened.a.founder_subject;
    const before = await counts();
    await assert.rejects(school.create(founder, 'idem-a-2', input), /SCHOOL_SIGNUP_DUPLICATE_SCHOOL/);
    assert.deepEqual(await counts(), before);
    const operator = opened.b.founder_subject;
    await pg.query(`INSERT INTO school_signup_operator_decisions
      (founder_subject,verified_email,idempotency_key,recorded_by,reason,expires_at)
      VALUES ($1,'founder-a@example.test','idem-a-3',$2,'synthetic exception',now()+interval '1 day')`, [founder, operator]);
    const second = await school.create(founder, 'idem-a-3', input);
    assert.notEqual(second.tenantId, opened.a.result.tenantId);
    assert.equal((await counts()).trials, before.trials + 1);
    await assert.rejects(school.create(founder, 'idem-a-4', input), /SCHOOL_SIGNUP_DUPLICATE_SCHOOL/);
  });

  await t.test('AC3 AC4 guards and standing read on the opened schools', async () => {
    let at = new Date();
    const standing = new SchoolStanding(db, runtime.admission, { now: () => at });
    const principals = new Map([['a', opened.a.result.tenantId], ['b', opened.b.result.tenantId]]);
    const probe = await standingProbeApp({ $queryRaw: db.$queryRaw, tenant_subscription: {
      findUnique: async ({ where }) => (await pg.query('SELECT status,current_period_end FROM tenant_subscription WHERE tenant_id=$1', [where.tenant_id])).rows[0] ?? null,
    } }, standing, principals);
    t.after(() => probe.close());
    const call = (verb, path, who = 'a') => request(probe.getHttpServer())[verb](path).set('x-probe-principal', who);
    const first = await call('get', '/practice/school-standing').expect(200);
    assert.deepEqual(first.body, { state: 'trial', daysLeft: 30, trialEndsAt: opened.a.result.trialEndsAt, mayWrite: true });
    const other = await call('get', `/practice/school-standing?tenant_id=${opened.a.result.tenantId}`, 'b').expect(200);
    assert.equal(other.body.trialEndsAt, opened.b.result.trialEndsAt);
    at = new Date(Date.parse(opened.a.result.trialEndsAt) - 1);
    await call('post', '/probe/records').expect(201);
    at = new Date(opened.a.result.trialEndsAt);
    for (const path of ['/probe/records', '/probe/billing']) {
      const refused = await call('post', path).expect(402);
      assert.equal(refused.body.error.code, 'SUBSCRIPTION.INACTIVE');
    }
    await call('get', '/probe/records').expect(200);
    await call('post', '/probe/exports').expect(201);
    assert.equal((await call('get', '/practice/school-standing').expect(200)).body.state, 'read_only');
  });

  await t.test('INV-AUTHZ-562 the founder reaches the standing read only through a second factor', async () => {
    const { founder_subject: founder, result } = opened.a;
    const { rows: grants } = await pg.query(`SELECT role FROM access_grants
      WHERE principal_id=$1 AND tenant_id=$2 AND role='school_administrator'`, [founder, result.tenantId]);
    assert.equal(grants.length, 1);
    // Stands for the provider: whether this session holds a verified factor.
    let proven = false;
    class FounderPrincipalGuard {
      canActivate(context) {
        const probe = context.switchToHttp().getRequest();
        probe.user = { sub: founder, tenant_id: result.tenantId };
        attachSnapshot(probe, { kind: 'request', subjectId: founder, principalTenantId: result.tenantId,
          roleRows: [], mfa: { requireMfa: false, sessionProven: proven, hasVerifiedFactor: proven,
            factor: proven ? { id: 'factor', version: 1, verifiedAtMs: Date.now() } : null,
            grantRequiresMfa: grants.length > 0 } });
        return true;
      }
    }
    const module = await Test.createTestingModule({
      controllers: [SchoolStandingController],
      providers: [
        { provide: PrismaService, useValue: { $queryRaw: db.$queryRaw } },
        { provide: SCHOOL_STANDING, useValue: new SchoolStanding(db, runtime.admission) },
        { provide: APP_GUARD, useClass: FounderPrincipalGuard },
        { provide: APP_GUARD, useClass: SchoolReadOnlyGuard },
        { provide: APP_GUARD, useClass: MfaPolicyGuard },
      ],
    }).overrideGuard(SupabaseGuard).useValue({ canActivate: () => true }).compile();
    const gated = module.createNestApplication();
    gated.useGlobalFilters(new HttpExceptionFilter());
    await gated.init();
    t.after(() => gated.close());
    const read = () => request(gated.getHttpServer()).get('/practice/school-standing');
    const refused = await read().expect(403);
    assert.equal(refused.body.error.code, 'MFA_REQUIRED');
    // The enrolment the portal leads to stays reachable; the standing read gets no exemption.
    for (const name of ['enroll', 'verify'])
      assert.equal(Reflect.getMetadata(ALLOW_WITHOUT_MFA_KEY, WebSessionMfaCeremonyController.prototype[name])
        ?? Reflect.getMetadata(ALLOW_WITHOUT_MFA_KEY, WebSessionMfaCeremonyController), true, name);
    assert.equal(Reflect.getMetadata(ALLOW_WITHOUT_MFA_KEY, SchoolStandingController), undefined);
    assert.equal(Reflect.getMetadata(ALLOW_WITHOUT_MFA_KEY, SchoolStandingController.prototype.read), undefined);
    proven = true;
    assert.equal((await read().expect(200)).body.state, 'trial');
  });

  await t.test('AC5 budgets, resume, reaper, trial claim and second-trial decision', async () => {
    const claims = await pg.query(`SELECT count(*)::int n FROM public.signup_safeguard_trial_claims`);
    assert.equal(claims.rows[0].n, 3); // founder a, r and b through the served route
    const browser = await custody();
    await http().post('/practice/signup/register').set(browser).send({ email: 'left@example.test', password }).expect(200);
    runtime.mailbox.take('left@example.test');
    const asked = { email: 'left@example.test', address: '192.0.2.9', deviceHandle: 'device-9' };
    assert.deepEqual(await runtime.safeguards.requestContinuation(asked), { accepted: true });
    const token = runtime.mailbox.take('left@example.test').text;
    const saved = await runtime.safeguards.continuations.consume(token);
    assert.equal(saved.step, 'confirm_email');
    await assert.rejects(runtime.safeguards.continuations.consume(token), /SIGNUP_CONTINUATION_INVALID/);
    await pg.query(`UPDATE public.signup_safeguard_registrations SET expires_at=now()-interval '1 second' WHERE id=$1`, [saved.registrationId]);
    const planned = await runtime.safeguards.reaper.reap({ limit: 10, dryRun: true });
    assert.deepEqual(planned.map((row) => row.registrationId), [saved.registrationId]);
    assert.equal((await runtime.safeguards.reaper.reap({ limit: 10, dryRun: false })).length, 1);
    await assert.rejects(runtime.safeguards.trials.allowSecondTrial({ id: saved.registrationId,
      registrationId: saved.registrationId, actorId: opened.a.founder_subject, reason: 'synthetic' }), /SIGNUP_/);
    assert.equal((await pg.query('SELECT count(*)::int n FROM public.signup_safeguard_trial_decisions')).rows[0].n, 0);
    // Mailbox budget: register and continuation spent 2 of 3 above.
    const refused = [];
    for (let i = 0; i < 3; i += 1) {
      const next = await custody();
      refused.push(await http().post('/practice/signup/register').set(next).send({ email: 'left@example.test', password }));
      runtime.mailbox.take('left@example.test');
    }
    assert.deepEqual(refused.map((reply) => reply.status), [200, 429, 429]);
    assert.equal(refused[2].body.error.code, 'SELF_SIGNUP_TRY_LATER');
  });
});
