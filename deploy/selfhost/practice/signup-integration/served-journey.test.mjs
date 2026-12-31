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
import { bootApplication } from './booted-app.mjs';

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
const { grantSignupFounder } = load('school-signup/school-signup-grant.helper.ts');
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
const { sign } = require('jsonwebtoken');

const password = ['Test', 'only', '0001', '!'].join('-');
// The real wiring: sign-up's trial terms binding, resolved from the module, over
// the approved price list in the replayed database. No published-terms double.
const { SignupIntegrationModule } = load('signup-integration/signup-integration.module.ts');
const { SIGNUP_TRIAL_TERMS } = load('signup-integration/signup-trial-terms.port.ts');
const moduleProviders = Reflect.getMetadata('providers', SignupIntegrationModule);
const moduleControllers = Reflect.getMetadata('controllers', SignupIntegrationModule);

function boundTerms(db) {
  const binding = moduleProviders.find((provider) => provider.provide === SIGNUP_TRIAL_TERMS);
  if (binding.useValue) return binding.useValue;
  return binding.useFactory(...binding.inject.map((Dependency) => new Dependency(db)));
}

/** The product's own publication chain: one operator drafts, another approves. */
async function publisher(pg) {
  const [drafter, approver] = [randomUUID(), randomUUID()];
  const seeded = async (table) => (await pg.query(`SELECT payload FROM public.${table} WHERE version = 1`)).rows[0].payload;
  const publish = async (kind, payload) => {
    const effective = new Date(Date.now() + 1_000);
    const drafted = (await pg.query('SELECT public.platform_price_draft($1,$2,$3::jsonb,$4,$5) AS document',
      [kind, effective, JSON.stringify(payload), drafter, randomUUID()])).rows[0].document;
    assert.equal(drafted.ok, true, JSON.stringify(drafted));
    const approved = (await pg.query('SELECT public.platform_price_approve($1,$2,$3) AS document',
      [drafted.document.id, approver, randomUUID()])).rows[0].document;
    assert.equal(approved.ok, true, JSON.stringify(approved));
    await new Promise((done) => setTimeout(done, 1_500));
    return approved.document.version_id;
  };
  return { publish, prices: await seeded('platform_price_list_versions'),
    countries: await seeded('platform_region_map_versions') };
}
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
  const terms = boundTerms(db);
  const publishedSignupTrialOffers = signupTrialOffers(terms);
  const published = await publisher(pg);
  // TZ is left out so a known country with nothing published for it exists.
  const { TZ, ...mapped } = published.countries;
  const versions = {};
  const runtime = createSignupPersonBffRuntime(db, bootFixture(), { policy }, () => env,
    { strategy, offers: publishedSignupTrialOffers, terms });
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
  await t.test('F1 AC1 with no approved published version the route refuses before the provider', async () => {
    const browser = await confirmed('founder-u@example.test');
    const before = await counts();
    const passwords = provider.calls.password;
    // The seed rows exist but carry no approval: they are not published terms.
    assert.equal((await pg.query('SELECT count(*)::int n FROM platform_trial_term_versions')).rows[0].n, 1);
    const refuses = async (intent) => {
      const reply = await open(browser, intent).expect(503);
      assert.equal(reply.body.error.code, 'SCHOOL_TRIAL_OFFER_UNAVAILABLE');
    };
    await refuses('idem-u-1');
    // Two of the three kinds approved is still nothing published.
    versions.price_list = await published.publish('price_list', published.prices);
    versions.region_map = await published.publish('region_map', mapped);
    await refuses('idem-u-2');
    assert.equal(provider.calls.password, passwords);
    assert.deepEqual(await counts(), before);
    versions.trial_terms = await published.publish('trial_terms', { length_days: 30, sms_allowance: 7 });
  });

  await t.test('F1 AC2 a new school gets the terms of the published version', async () => {
    const browser = await confirmed('founder-a@example.test');
    const reply = await open(browser, 'idem-a-1');
    assert.equal(reply.status, 200, JSON.stringify(reply.body));
    const [row] = await commit('founder-a@example.test');
    opened.a = row;
    assert.equal(reply.body.trialEndsAt, row.result.trialEndsAt);
    assert.equal(Date.parse(row.result.trialEndsAt) - Date.parse(row.result.trialStartsAt), 30 * 86_400_000);
    const { rows: [publication] } = await pg.query(`SELECT id FROM platform_pricing_publications
      WHERE kind='trial_terms' AND version_id=$1`, [versions.trial_terms]);
    const { rows } = await pg.query(`SELECT o.price_amount, o.entitlements, o.entitlement_ends_at, o.trial_days, o.terms_ref,
        o.authored_by = a.id AS by_policy, o.approved_by = $2::uuid AS by_publication, o.authored_by <> o.approved_by AS two,
        (l.policy->>'smsAllowance')::int AS sms
      FROM commercial_offers o JOIN school_trial_lifecycle l ON l.tenant_id = o.tenant_id, school_signup_policy_versions a
      WHERE o.tenant_id=$1`, [row.result.tenantId, publication.id]);
    assert.deepEqual(rows, [{ price_amount: null, entitlements: {}, entitlement_ends_at: null, trial_days: 30,
      terms_ref: `trial-terms:${versions.trial_terms};price-list:${versions.price_list}`,
      by_policy: true, by_publication: true, two: true, sms: 7 }]);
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
    await open(browser, 'idem-b-1', { country_code: 'UG' }).expect(200);
    const same = await confirmed('founder-n@example.test');
    await open(same, 'idem-n-1').expect(200);
    [opened.b] = await commit('founder-b@example.test');
    assert.equal(opened.a.result.duplicateReviewRequired, false);
    assert.equal(opened.b.result.duplicateReviewRequired, false);
    assert.equal((await commit('founder-n@example.test'))[0].result.duplicateReviewRequired, true);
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

  await t.test('F1 AC3 the owner of record reads only their own school offer', async () => {
    let caller;
    let proven = true;
    // Stands for SupabaseGuard and BFF intake: it names the session and grants nothing.
    class SessionGuard {
      canActivate(context) {
        const probe = context.switchToHttp().getRequest();
        probe.user = { sub: caller.subject, id: caller.subject, tenant_id: caller.tenant, ...caller.support };
        attachSnapshot(probe, { kind: 'request', subjectId: caller.subject, principalTenantId: caller.tenant,
          roleRows: [], mfa: { requireMfa: false, sessionProven: proven, hasVerifiedFactor: proven,
            factor: proven ? { id: 'factor', version: 1, verifiedAtMs: Date.now() } : null,
            grantRequiresMfa: true } });
        return true;
      }
    }
    const module = await Test.createTestingModule({
      controllers: moduleControllers.filter((c) => c !== SignupPersonBffController),
      providers: [
        ...moduleProviders.filter((p) => ['ApprovedPriceReader', 'SignupSchoolOfferService'].includes(p.name)),
        { provide: PrismaService, useValue: db },
        { provide: CacheService, useValue: { isAvailable: () => false } },
        { provide: SCHOOL_STANDING, useValue: new SchoolStanding(db, runtime.admission) },
        { provide: APP_GUARD, useClass: SessionGuard },
        { provide: APP_GUARD, useClass: SchoolReadOnlyGuard },
        { provide: APP_GUARD, useClass: SubscriptionGuard },
        { provide: APP_GUARD, useClass: MfaPolicyGuard },
      ],
    }).overrideGuard(SupabaseGuard).useValue({ canActivate: () => true }).compile();
    const offers = module.createNestApplication();
    offers.useGlobalFilters(new HttpExceptionFilter());
    await offers.init();
    t.after(() => offers.close());
    const read = (query = '') => request(offers.getHttpServer()).get(`/practice/school-offer${query}`);
    const as = (row, tenant = row.result.tenantId) => { caller = { subject: row.founder_subject, tenant }; };
    const price = (region) => ({ region, currency: published.prices[region].currency, period: published.prices[region].period,
      unit_minor: published.prices[region].unit_minor, minimum_minor: published.prices[region].minimum_minor,
      price_list_version_id: versions.price_list, region_map_version_id: versions.region_map });
    const expected = (row, region) => ({ school_ref: row.result.schoolId, trial_days: 30,
      trial_terms_ref: `trial-terms:${versions.trial_terms};price-list:${versions.price_list}`, price: price(region) });

    as(opened.a);
    assert.deepEqual((await read().expect(200)).body, expected(opened.a, 'KENYA'));
    as(opened.b);
    assert.deepEqual((await read().expect(200)).body, expected(opened.b, 'AFRICA'));
    // No identifier is read from the request.
    const named = await read(`?school_id=${opened.a.result.schoolId}&tenant_id=${opened.a.result.tenantId}`).expect(200);
    assert.equal(named.body.school_ref, opened.b.result.schoolId);
    // Founder B's session pointed at school A, then a session that is nobody's owner.
    as(opened.b, opened.a.result.tenantId);
    assert.equal((await read().expect(403)).body.error.code, 'SCHOOL_OFFER_NOT_PERMITTED');
    caller = { subject: randomUUID(), tenant: opened.a.result.tenantId };
    assert.equal((await read().expect(403)).body.error.code, 'SCHOOL_OFFER_NOT_PERMITTED');
    // A support session over the founder's own school is refused (INV-AUTHZ-351).
    as(opened.a);
    caller.support = { actorSub: randomUUID(), impersonationSessionId: randomUUID() };
    const supported = await read().expect(403);
    assert.match(JSON.stringify(supported.body), /not available while impersonating/);
    // A session with no school yet is refused the same way.
    caller = { subject: opened.a.founder_subject, tenant: null };
    assert.equal((await read().expect(403)).body.error.code, 'SCHOOL_OFFER_NOT_PERMITTED');
    // The founder's grant requires a second factor here as on every route.
    as(opened.a);
    proven = false;
    assert.equal((await read().expect(403)).body.error.code, 'MFA_REQUIRED');
    // The admitted owner holds a grant and no role label.
    assert.equal((await pg.query('SELECT count(*)::int n FROM user_roles WHERE user_id=$1', [opened.a.founder_subject])).rows[0].n, 0);
  });

  // The founder, grant and authorization rows are the ones the served sign-up
  // route wrote above. Stood in for: the signed-in session (a token signed with
  // the test secret) and its provider second factor.
  await t.test('F1 AC3 booted application: the founder reads the school offer through every global guard', async () => {
    const jwtSecret = 'test-only-user-jwt-secret-of-32-characters';
    const booted = await bootApplication(pg, { boot: bootFixture(), env: { ...env,
      NODE_ENV: 'test', AUTH_JWKS_VALIDATION: 'dual', SUPABASE_JWT_SECRET: jwtSecret,
      ENCRYPTION_KEY: 'test-only-encryption-key-32-characters',
      EVENT_FEED_CURSOR_SECRET: 'test-only-cursor-secret-32-characters',
      FRONTEND_URL: 'http://localhost:8080', CRON_SECRET: 'c'.repeat(48) } });
    t.after(() => booted.close());
    // The global guards the booted application registers, by class name.
    const registered = (Reflect.getMetadata('providers', load('app.module.ts').AppModule) ?? [])
      .filter((p) => p.provide === APP_GUARD).map((p) => p.useClass.name);
    for (const name of ['ReleaseAdmissionGuard', 'ReleaseOperationGuard', 'BffIntakeGate',
      'CredentialChannelGuard', 'AuthorityFieldGuard', 'MustChangePasswordGuard',
      'AuthorityGenerationGuard', 'LifecycleBoundaryGuard'])
      assert.ok(registered.includes(name), `${name} is not registered`);
    const signedIn = (subject) => {
      const session = randomUUID();
      const token = sign({ sub: subject, role: 'authenticated', session_id: session }, jwtSecret,
        { algorithm: 'HS256', audience: 'authenticated', issuer: `${PROVIDER}/auth/v1`, expiresIn: 300 });
      return { subject, session, bearer: `Bearer ${token}` };
    };
    const secondFactor = async ({ subject, session }) => {
      const factor = randomUUID();
      await pg.query(`INSERT INTO auth.mfa_factors(id,user_id,factor_type,status)
        VALUES ($1,$2,'totp','verified')`, [factor, subject]);
      // The product's only writer of assurance (mfa-elevation.helper.ts).
      const { rows: [elevated] } = await pg.query('SELECT public.auth_mfa_elevate($1,$2,$3) AS ok',
        [subject, session, factor]);
      assert.equal(elevated.ok, true);
    };
    const read = (who, query = '') => {
      const call = request(booted.app.getHttpServer()).get(`/api/v1/practice/school-offer${query}`);
      return who ? call.set('Authorization', who.bearer) : call;
    };
    const answer = (reply) => [reply.status, reply.body.error?.code ?? reply.body];

    assert.equal((await read(null)).status, 401);
    const founder = signedIn(opened.a.founder_subject);
    assert.deepEqual(answer(await read(founder)), [403, 'MFA_REQUIRED']);
    await secondFactor(founder);
    const admitted = await read(founder);
    assert.equal(admitted.status, 200, JSON.stringify(admitted.body));
    const offer = admitted.body.data ?? admitted.body;
    assert.deepEqual([offer.school_ref, offer.trial_days, offer.price.region, offer.price.price_list_version_id],
      [opened.a.result.schoolId, 30, 'KENYA', versions.price_list]);
    // The School Plan menu entry asks for this id; the founder's stored grant holds it.
    const { rows: [grant] } = await pg.query(`SELECT 'BP-INVITATION-ISSUE-001' = ANY(operations) AS holds
      FROM access_grants WHERE principal_id = $1 AND status = 'ACTIVE'`, [founder.subject]);
    assert.equal(grant.holds, true);
    // Another school's founder reads their own school, whatever they name.
    const other = signedIn(opened.b.founder_subject);
    await secondFactor(other);
    const named = await read(other, `?school_id=${opened.a.result.schoolId}&tenant_id=${opened.a.result.tenantId}`);
    assert.equal(named.status, 200, JSON.stringify(named.body));
    assert.equal((named.body.data ?? named.body).school_ref, opened.b.result.schoolId);
    // A member of school A with no grant is nobody's owner of record.
    const member = signedIn(randomUUID());
    await pg.query('INSERT INTO auth.users(id,email,email_confirmed_at) VALUES ($1,$2,now())',
      [member.subject, 'member@example.test']);
    await pg.query(`INSERT INTO profiles(id,tenant_id,email) VALUES ($1,$2,'member@example.test')
      ON CONFLICT (id) DO UPDATE SET tenant_id=EXCLUDED.tenant_id`, [member.subject, opened.a.result.tenantId]);
    assert.deepEqual(answer(await read(member)), [403, 'SCHOOL_OFFER_NOT_PERMITTED']);
    assert.equal((await pg.query('SELECT count(*)::int n FROM user_roles WHERE user_id = ANY($1::uuid[])',
      [[founder.subject, other.subject, member.subject]])).rows[0].n, 0);
  });

  await t.test('AC5 budgets, resume, reaper, trial claim and second-trial decision', async () => {
    const claims = await pg.query(`SELECT count(*)::int n FROM public.signup_safeguard_trial_claims`);
    assert.equal(claims.rows[0].n, 4); // founder a, r, b and n through the served route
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

  /** A writer that skips the service: it binds the person to a school and writes
   * the founder grant, its authorization and the commit record itself. Only the
   * database can refuse it. The school is old (committed earlier) or new. */
  async function hostileFounderGrant(email, { newSchool = false, patch = {}, hold = false } = {}) {
    const subject = (await pg.query('SELECT subject_id FROM self_signup_registrations WHERE email=$1', [email])).rows[0].subject_id;
    const [tenantId, organizationId, schoolId, signupId] = [randomUUID(), randomUUID(), randomUUID(), randomUUID()];
    const school = async () => {
      await pg.query(`INSERT INTO tenants(id,name,type,slug,country_code,currency,status,subscription_status)
        VALUES ($1::uuid,'Synthetic existing school','school',$1::uuid::text,'KE','KES','pending','pending')`, [tenantId]);
      await pg.query(`INSERT INTO organizations(id,tenant_id,name,type) VALUES ($1,$2,'Synthetic leaf','school')`, [organizationId, tenantId]);
      await pg.query(`INSERT INTO schools(id,tenant_id,organization_id,name) VALUES ($1,$2,$3,'Synthetic existing school')`, [schoolId, tenantId, organizationId]);
    };
    if (!newSchool) { await pg.exec('BEGIN'); await school(); await pg.exec('COMMIT'); }
    await pg.query('INSERT INTO profiles(id,email,full_name) VALUES ($1,$2,$3) ON CONFLICT(id) DO NOTHING', [subject, email, 'Synthetic person']);
    const scope = { tenantId, organizationId, schoolId, signupId };
    await pg.exec('BEGIN');
    try {
      if (newSchool) await school();
      const policy = (await pg.query(`SELECT id,version FROM school_signup_policy_versions
        WHERE effective_from <= transaction_timestamp() ORDER BY effective_from DESC,version DESC LIMIT 1`)).rows[0];
      await pg.query('INSERT INTO school_signup_memberships(tenant_id,organization_id,founder_subject) VALUES ($1,$2,$3)', [tenantId, organizationId, subject]);
      const tx = { ...prisma.tx, access_grants: { ...prisma.tx.access_grants,
        create: ({ data, select }) => prisma.tx.access_grants.create({ data: { ...data, ...patch }, select }) } };
      const grantId = await grantSignupFounder(tx, scope, subject, policy.id, true);
      await pg.query(`INSERT INTO school_signup_founder_authorizations
        (tenant_id,school_id,organization_id,signup_id,founder_subject,policy_version,policy_id,grant_id)
        VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`, [tenantId, schoolId, organizationId, signupId, subject, policy.version, policy.id, grantId]);
      await pg.query(`INSERT INTO school_signup_commits(id,tenant_id,organization_id,school_id,founder_subject,verified_email,
          idempotency_key,request,policy_version,normalized_name,country_code,expected_student_count,result)
        VALUES ($1,$2,$3,$4,$5,$6,$7,'{}',$8,'synthetic existing school','KE',0,'{}')`,
        [signupId, tenantId, organizationId, schoolId, subject, email, `idem-${signupId}`, policy.version]);
      // Run the deferred checks now; the positive control keeps nothing.
      await pg.exec('SET CONSTRAINTS ALL IMMEDIATE');
      await pg.exec(hold ? 'ROLLBACK' : 'COMMIT');
    } catch (error) {
      await pg.exec('ROLLBACK');
      throw error;
    }
  }

  await t.test('BOOTSTRAP(1) a founder grant is issued only for the school created in the same transaction', async () => {
    await confirmed('hostile-a@example.test');
    // Control: the same writer, for a school created in this very transaction, is accepted.
    await hostileFounderGrant('hostile-a@example.test', { newSchool: true, hold: true });
    await assert.rejects(hostileFounderGrant('hostile-a@example.test'), /SCHOOL_SIGNUP_POLICY_ISSUER_REFUSED/);
    const subject = (await pg.query(`SELECT subject_id FROM self_signup_registrations WHERE email='hostile-a@example.test'`)).rows[0].subject_id;
    await assert.rejects(prisma.$transaction((tx) => new PolicySignupFounderIssuer().issue(tx,
      { ...opened.a.result, signupId: randomUUID() }, subject)), /SCHOOL_SIGNUP_POLICY_ISSUER_REFUSED/);
    assert.equal((await pg.query('SELECT count(*)::int n FROM access_grants WHERE principal_id=$1', [subject])).rows[0].n, 0);
  });

  await t.test('BOOTSTRAP(2) the policy version fixes role and scope; no request field chooses or widens them', async () => {
    await confirmed('hostile-b@example.test');
    const refused = /SCHOOL_SIGNUP_POLICY_ISSUER_REFUSED/;
    const make = (patch) => hostileFounderGrant('hostile-b@example.test', { newSchool: true, hold: true, patch });
    await make({});
    await assert.rejects(make({ operations: ['BP-GRANT-ISSUE-001', 'BP-SYNTHETIC-WIDER-001'] }), refused);
    await assert.rejects(make({ role: 'teacher' }), refused);
    await assert.rejects(make({ delegable: true }), refused);
    await assert.rejects(make({ mfa_condition: 'NONE' }), refused);
    await assert.rejects(make({ purposes: ['synthetic'] }), refused);
    const browser = await confirmed('founder-w@example.test');
    const before = await counts();
    for (const field of ['role', 'operations', 'scope_kind', 'policy_version', 'tenant_id', 'trial_days', 'sms_allowance', 'approved_by']) {
      const reply = await open(browser, `idem-w-${field}`, { [field]: 'injected' });
      assert.equal(reply.status, 400, field);
    }
    const school = new SchoolSignupService(prismaSchoolSignupStore(prisma, new PolicySignupFounderIssuer()),
      providerSignupIdentity, { open: async () => { throw new Error('UNREACHABLE'); } }, runtime.admission);
    await assert.rejects(school.create(opened.a.founder_subject, 'idem-w-9', { ...input, role: 'injected' }),
      /SCHOOL_SIGNUP_INPUT_INVALID/);
    assert.deepEqual(await counts(), before);
  });

  const tenantCountries = async () => (await pg.query(
    'SELECT id::text AS id, country_code FROM tenants ORDER BY id')).rows;

  await t.test('BOOTSTRAP(3a) no request field sets any value of the trial offer, and its author cannot approve it', async () => {
    const browser = await confirmed('founder-x@example.test');
    const before = await counts();
    for (const field of ['trial_days', 'sms_allowance', 'price_amount', 'approved_by', 'authored_by', 'valid_from', 'valid_to', 'terms_ref', 'currency']) {
      const reply = await open(browser, `idem-x-${field}`, { [field]: 'injected' });
      assert.equal(reply.status, 400, field);
    }
    assert.deepEqual(await counts(), before);
    await assert.rejects(pg.query(`INSERT INTO commercial_offers
      (id,offer_key,version,plan_code,tenant_id,country_code,currency,price_amount,billing_period,tax_code,tax_rate,entitlements,
       trial_days,trial_conversion,terms_ref,state,authored_by,approved_by,approved_at,valid_from,valid_to,intent_id,request_digest)
      SELECT gen_random_uuid(),'self-approved',version,plan_code,tenant_id,country_code,currency,price_amount,billing_period,tax_code,
        tax_rate,entitlements,trial_days,trial_conversion,terms_ref,state,authored_by,authored_by,approved_at,valid_from,valid_to,
        'self-approved',request_digest FROM commercial_offers LIMIT 1`), /commercial_offers_second_person/);
  });

  await t.test('BOOTSTRAP(3b) the country only selects published terms, gets no default, and no sign-up route changes it later', async () => {
    const browser = await confirmed('founder-y@example.test');
    const before = await counts();
    const passwords = provider.calls.password;
    // A known country with nothing published for it.
    const unpublished = await open(browser, 'idem-y-1', { country_code: 'TZ' }).expect(503);
    assert.equal(unpublished.body.error.code, 'SCHOOL_TRIAL_OFFER_UNAVAILABLE');
    assert.equal(provider.calls.password, passwords);
    // A country the platform does not know, even where terms would answer for it.
    // The newly published map also answers for TZ, which the change attempts below use.
    await published.publish('region_map', { ...published.countries, ZZ: 'WORLD' });
    const unknown = await open(browser, 'idem-y-2', { country_code: 'ZZ' });
    assert.notEqual(unknown.status, 200);
    assert.deepEqual(await counts(), before);
    await open(browser, 'idem-y-3', { name: 'Country school' }).expect(200);
    const stored = await tenantCountries();
    const [own] = await commit('founder-y@example.test');
    assert.equal(stored.find((row) => row.id === own.result.tenantId).country_code, 'KE');
    // Every sign-up route, with the spent custody and another country.
    const change = { country_code: 'TZ' };
    for (const path of ['bootstrap', 'register', 'confirm'])
      assert.notEqual((await http().post(`/practice/signup/${path}`).set(browser).send({ email: 'founder-y@example.test', password, code: '000000', ...change })).status, 200, path);
    await http().get('/practice/signup/resume?country_code=TZ').set(browser);
    assert.notEqual((await open(browser, 'idem-y-4', { name: 'Country school', ...change })).status, 200);
    assert.deepEqual(await tenantCountries(), stored);
  });

  await t.test('BOOTSTRAP(3c) grace and reminder days are the constants whatever the request says, and stay', async () => {
    const browser = await confirmed('founder-z@example.test');
    for (const field of ['grace_days', 'graceDays', 'trial_reminder_days', 'trialReminderDays']) {
      const reply = await open(browser, `idem-z-${field}`, { [field]: 99 });
      assert.equal(reply.status, 400, field);
    }
    const { rows } = await pg.query(`SELECT tenant_id, policy->'graceDays' AS grace, policy->'trialReminderDays' AS reminders
      FROM school_trial_lifecycle`);
    assert.ok(rows.length >= 2);
    for (const row of rows) assert.deepEqual([row.grace, row.reminders], [14, [7, 3, 1]]);
    await assert.rejects(pg.query(`UPDATE school_trial_lifecycle SET policy = jsonb_set(policy,'{graceDays}','99')
      WHERE tenant_id=$1`, [rows[0].tenant_id]), /TRIAL_POLICY_IMMUTABLE/);
  });

  await t.test('BOOTSTRAP(4) one identity cannot repeat the act for a second grant or trial without a decision', async () => {
    const school = new SchoolSignupService(prismaSchoolSignupStore(prisma, new PolicySignupFounderIssuer()),
      providerSignupIdentity,
      schoolSignupTrial((connection) => ({ verifiedOwner: signupVerifiedOwner(connection),
        policy: publishedSignupTrialOffers(connection) }), runtime.admission, { now: () => new Date() }),
      runtime.admission);
    const before = await counts();
    await assert.rejects(school.create(opened.b.founder_subject, 'idem-b-2', { ...input, name: 'Another school' }),
      /SCHOOL_SIGNUP_OPERATOR_DECISION_REQUIRED/);
    assert.deepEqual(await counts(), before);
  });
});
