import assert from 'node:assert/strict';
import test from 'node:test';
import { randomUUID } from 'node:crypto';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { readFileSync } from 'node:fs';
import { replayChain, expectedColumns, actualColumns, compare } from '../../../../scripts/lib/pglite-whole-chain-replay.mjs';
import { harness } from '../simulators/test-helper.mjs';
import { prismaFake } from './prisma.fake.mjs';

const require = createRequire(new URL('../../../../backend/package.json', import.meta.url));
require('ts-node').register({ transpileOnly: true,
  project: fileURLToPath(new URL('../../../../backend/tsconfig.json', import.meta.url)) });
const load = (path) => require(fileURLToPath(new URL(`../../../../backend/src/${path}`, import.meta.url)));
const { SelfSignupService } = load('auth/self-signup/signup.service.ts');
const { SignupStore } = load('auth/self-signup/signup.store.ts');
const { SignupCrypto } = load('auth/self-signup/signup-crypto.helper.ts');
const { SchoolSignupService } = load('school-signup/school-signup.service.ts');
const { schoolSignupTrial } = load('school-signup/school-signup-trial.helper.ts');
const { SchoolSignupPracticeGuard } = load('school-signup/school-signup-practice.guard.ts');
const { prismaSchoolSignupStore, providerSignupIdentity } = load('domain-persistence/tenant-provisioning-self-store.helper.ts');
const { TrialLifecycleService } = load('tenancy-lifecycle/trial-lifecycle.service.ts');
const { TrialLifecycleAccess } = load('tenancy-lifecycle/trial-lifecycle-access.helper.ts');
const { UnconfiguredSchoolPayment } = load('tenancy-lifecycle/trial-lifecycle.port.ts');
const { PlatformPricingService } = load('platform-pricing/platform-pricing.service.ts');
const { PostgresPricingAdapter } = load('platform-pricing/postgres-pricing.adapter.ts');
const { SelfSignupModule } = load('auth/self-signup/signup.module.ts');
const { PolicySignupFounderIssuer } = load('school-signup/school-signup-policy-issuer.helper.ts');
const { BffSessionCrypto } = load('auth/bff-session-crypto.helper.ts');
const { BffHttpPolicy } = load('auth/bff-http-policy.helper.ts');
const { BffSessionStore } = load('auth/bff-session.store.ts');
const { SignupPreSchoolStore } = load('signup-integration/signup-pre-school.store.ts');
const { SignupPersonBffService } = load('signup-integration/signup-person-bff.service.ts');
const { SignupPersonBffController } = load('signup-integration/signup-person-bff.controller.ts');
const { SIGNUP_PERSON_BFF_RUNTIME } = load('signup-integration/signup-person-bff.runtime.ts');
const { SignupSchoolHandoff } = load('signup-integration/signup-school-handoff.helper.ts');
const { signupVerifiedOwner } = load('signup-integration/signup-trial-opening.helper.ts');
const { Test } = require('@nestjs/testing');
const { ValidationPipe } = require('@nestjs/common');
const { HttpExceptionFilter } = load('common/filters/http-exception.filter.ts');
const request = require('supertest');

test('release runtime refuses both person registration composition and the joined trial before effects', async () => {
  assert.throws(() => SelfSignupModule.forPractice({ environment: () => ({ NODE_ENV: 'production' }) }), /RELEASE.OPERATION.DISABLED/);
  let lookedUp = false;
  const runtime = new SchoolSignupPracticeGuard(() => ({ kind: 'RELEASE', candidateEnabled: true }));
  const port = schoolSignupTrial(() => { lookedUp = true; throw new Error('UNREACHABLE'); }, runtime, { now: () => new Date() });
  await assert.rejects(port.open({}, {}), /SCHOOL_SIGNUP_NOT_ADMITTED/);
  assert.equal(lookedUp, false);
});

// This test deliberately supplies fake identity, approved-offer and payment
// authorities. The founder issuer is real and policy-backed. It proves the joins, not the other missing authorities,
// a served BFF session, release admission, or a real provider payment.
test('joined signup, persisted atomic school trial, simulator readback, expiry and isolated reopening', { timeout: 180_000 }, async (t) => {
  const replay = await replayChain(new URL('../../../../supabase/migrations', import.meta.url).pathname);
  const pg = replay.db;
  t.after(() => pg.close());
  assert.deepEqual(replay.failures, []);
  console.log(`SIGNUP_JOIN_CHAIN migrations=${replay.files.length} failures=0`);
  const expected = expectedColumns(readFileSync(new URL('../../../../backend/prisma/schema.prisma', import.meta.url), 'utf8'));
  const parity = compare({ models: expected.models.filter((model) => ['school_signup_policy_versions', 'school_signup_founder_authorizations', 'signup_pre_school_sessions'].includes(model.table)) }, await actualColumns(pg));
  assert.deepEqual(parity.mismatches, []);
  console.log('SIGNUP_SCHEMA_PARITY models=3 mismatches=0');
  const mail = await harness(t, 'email');
  const stripe = await harness(t, 'stripe');
  let at = new Date('2026-12-22T12:00:00Z');
  const clock = { now: () => at };
  const runtime = { assertPractice() {} };
  const database = { transaction: (work) => pg.transaction((tx) => work({
    query: async (sql) => (await tx.query(sql.text, sql.values)).rows,
  })) };
  const store = new SignupStore(database, 'practice-v1');
  const person = new SelfSignupService({
    store, crypto: new SignupCrypto(Buffer.alloc(32, 7)), floorMs: 0,
    environment: () => ({ NODE_ENV: 'test' }),
    provider: {
      create: async ({ id, email }) => { await pg.query('INSERT INTO auth.users(id,email) VALUES ($1,$2)', [id, email]); },
      read: async (id) => (await pg.query('SELECT id,email,email_confirmed_at IS NOT NULL AS confirmed FROM auth.users WHERE id=$1', [id])).rows[0] ?? null,
      confirm: async (id) => { await pg.query('UPDATE auth.users SET email_confirmed_at=clock_timestamp() WHERE id=$1', [id]); },
    },
    mail: { send: async (source, code) => {
      const result = await mail.initiate({ to: [source.email], text: code });
      assert.equal(result.status, 200);
    } },
  });
  const prisma = prismaFake(pg);
  const bffCrypto = new BffSessionCrypto('v1', [{ id: 'v1', handleKey: Buffer.alloc(32, 1), encryptionKey: Buffer.alloc(32, 2) }]);
  const sessions = new SignupPreSchoolStore({ $queryRaw: prisma.tx.$queryRaw }, bffCrypto, 'practice-v1', 86400);
  const policy = new BffHttpPolicy('https://practice.test', 86400, bffCrypto);
  const personBff = new SignupPersonBffService(sessions, person, store);
  const bffRuntime = { service: personBff, bff: { policy }, admission: runtime, openSchool: null };
  const module = await Test.createTestingModule({ controllers: [SignupPersonBffController], providers: [
    { provide: SIGNUP_PERSON_BFF_RUNTIME, useValue: bffRuntime },
  ] }).compile();
  const app = module.createNestApplication();
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
  app.useGlobalFilters(new HttpExceptionFilter());
  await app.init();
  t.after(() => app.close());
  const headers = { Origin: 'https://practice.test', 'Sec-Fetch-Site': 'same-origin', 'Sec-Fetch-Mode': 'cors', 'Sec-Fetch-Dest': 'empty' };
  const founders = [];
  for (const email of ['founder-a@example.test', 'founder-b@example.test']) {
    const boot = await request(app.getHttpServer()).post('/practice/signup/bootstrap').set(headers).send({}).expect(200);
    const cookie = boot.headers['set-cookie'][0].split(';')[0];
    const preSchoolHandle = cookie.split('=')[1];
    const browser = { ...headers, Cookie: cookie, 'X-BP-CSRF': boot.headers['x-bp-csrf'] };
    await request(app.getHttpServer()).post('/practice/signup/register').set(browser)
      .send({ email, password: ['Test', 'only', '0001', '!'].join('-') }).expect(200, { stage: 'confirm_email' });
    const event = (await mail.events()).at(-1);
    await mail.dispatch([event.id]);
    const capture = (await mail.captures()).at(-1);
    assert.equal(capture.message.to[0], email);
    await request(app.getHttpServer()).post('/practice/signup/confirm').set(browser)
      .send({ code: capture.message.text }).expect(200, { stage: 'school_details' });
    const row = await store.readEmail(email);
    assert.equal(row.state, 'confirmed');
    founders.push({ ...row, preSchoolHandle, browser });
    await pg.query('INSERT INTO profiles(id,email,full_name) VALUES ($1,$2,$3) ON CONFLICT(id) DO NOTHING', [row.subject_id, email, 'Synthetic founder']);
  }
  const grantor = randomUUID();
  await pg.query('INSERT INTO auth.users(id,email,email_confirmed_at) VALUES ($1,$2,now())', [grantor, 'grantor@example.test']);
  const prices = new PlatformPricingService(new PostgresPricingAdapter(pg), {
    school: async () => { throw new Error('TEST_AUTHORITY_NOT_BOUND'); },
    assertPublisher: async () => { throw new Error('TEST_AUTHORITY_NOT_BOUND'); },
  }, () => at);
  const versions = await prices.publicPrices();
  assert.equal(versions.trial_terms.terms.length_days, 30);
  const expectedQuote = await prices.quote('KE', '80');
  assert.equal(expectedQuote.amount_minor, '800000');
  // The authority fake pins these immutable terms before the school transaction.
  // Never re-enter the root PGlite connection while its transaction is held.
  const activeQuote = await prices.quote('KE', '0');
  const policies = new Map();
  const opening = (connection) => ({
    verifiedOwner: signupVerifiedOwner(connection),
    policy: async (scope) => {
      // Explicit test-only commercial approver. No runtime policy is published here.
      const offerId = randomUUID();
      const quote = activeQuote;
      const amount = (BigInt(quote.amount_minor) / 100n).toString();
      await connection.$queryRaw`INSERT INTO public.commercial_offers
        (id,offer_key,version,plan_code,tenant_id,country_code,currency,price_amount,billing_period,tax_code,tax_rate,entitlements,trial_days,trial_conversion,terms_ref,state,authored_by,approved_by,approved_at,valid_from,valid_to,intent_id,request_digest)
        VALUES (${offerId}::uuid,${offerId},1,'practice',${scope.tenantId}::uuid,'KE','KES',${amount}::numeric,'month','UNSPECIFIED',0,'{}',${versions.trial_terms.terms.length_days},'none','test-terms','approved',${founders[0].subject_id}::uuid,${grantor}::uuid,${at},${at},${new Date(at.getTime() + 366 * 86_400_000)},${offerId},'offer-1')`;
      const policy = { version: versions.trial_terms.id, offerId, offerVersion: 1, graceDays: 14,
        smsAllowance: versions.trial_terms.terms.sms_allowance, trialReminderDays: [7, 3, 1], renewalReminderDays: [] };
      policies.set(scope.tenantId, { policy, quote, amount });
      return policy;
    },
  });
  const school = new SchoolSignupService(
    prismaSchoolSignupStore(prisma, new PolicySignupFounderIssuer()),
    providerSignupIdentity, schoolSignupTrial(opening, runtime, clock),
    new SchoolSignupPracticeGuard(() => ({ kind: 'PRACTICE', candidateEnabled: true })),
  );
  const input = { name: 'Synthetic school', country_code: 'KE', institution_type: 'PRIMARY', topology: 'standalone', expected_student_count: 80 };
  const opened = [];
  const credentials = new Map();
  const handoff = new SignupSchoolHandoff({ $queryRaw: prisma.tx.$queryRaw, $transaction: prisma.$transaction }, sessions, bffCrypto, {
    password: async (email, password, principal) => {
      const index = founders.findIndex((founder) => founder.email === email);
      assert.equal(password, ['Test', 'only', '0001', '!'].join('-'));
      assert.equal(principal.userId, founders[index].subject_id);
      const accessToken = `test-access-${index + 1}`;
      credentials.set(accessToken, principal.userId);
      return { accessToken, refreshToken: `test-refresh-${index + 1}` };
    },
    revoke: async (accessToken) => { credentials.delete(accessToken); },
  },{ validateProviderAccessToken: async (access) => ({ userId: credentials.get(access), tenant_id: null }) },
  schoolSignupTrial(opening, runtime, clock), runtime, { idleMs: 600_000, absoluteMs: 600_000 },
  async () => true);
  // AC1/AC4: both founders open their school over HTTP with the real handoff, overlapping.
  bffRuntime.openSchool = handoff;
  const realIssue = PolicySignupFounderIssuer.prototype.issue;
  let secondIssueRefused = 0;
  PolicySignupFounderIssuer.prototype.issue = async function issueTwice(tx, scope, subject) {
    const grant = await realIssue.call(this, tx, scope, subject);
    // AC2: the same creating transaction cannot obtain a second grant.
    await assert.rejects(realIssue.call(this, tx, scope, subject), /SCHOOL_SIGNUP_POLICY_ISSUER_REFUSED/);
    secondIssueRefused += 1;
    return grant;
  };
  let replies;
  try {
    replies = await Promise.all(founders.map((founder) => request(app.getHttpServer())
      .post('/practice/signup/school').set(founder.browser).set('Idempotency-Key', 'idem-0001')
      .send({ ...input, name: founder.email, password: ['Test', 'only', '0001', '!'].join('-') }).expect(200)));
  } finally { PolicySignupFounderIssuer.prototype.issue = realIssue; }
  assert.equal(secondIssueRefused, 2);
  const handles = [];
  for (const [index, reply] of replies.entries()) {
    assert.deepEqual(Object.keys(reply.body).sort(), ['stage', 'trialEndsAt']);
    const handle = reply.headers['set-cookie'][0].split(';')[0].split('=')[1];
    assert.equal(reply.headers['x-bp-csrf'], policy.csrfToken(handle));
    const commit = (await pg.query('SELECT result FROM school_signup_commits WHERE founder_subject=$1',
      [founders[index].subject_id])).rows[0];
    assert.equal(reply.body.trialEndsAt, commit.result.trialEndsAt);
    handles.push({ handle, result: commit.result });
  }
  console.log('SIGNUP_HTTP_SCHOOL register_confirm_school=served schools=2 reply_fields=stage,trialEndsAt second_grant=refused');
  const normalSessions = new BffSessionStore({ $queryRaw: prisma.tx.$queryRaw }, bffCrypto);
  for (const [index, normal] of handles.entries()) {
    const founder = founders[index];
    opened.push(normal.result);
    const retained = await normalSessions.load(normal.handle);
    assert.equal(retained.binding.userId, founder.subject_id);
    assert.equal(retained.binding.tenantId, normal.result.tenantId);
    assert.equal(retained.binding.scope, 'tenant');
    // AC3: neither custody is accepted where the other belongs.
    await assert.rejects(sessions.read(founder.preSchoolHandle), /SIGNUP_CUSTODY_UNAVAILABLE/);
    await assert.rejects(sessions.read(normal.handle), /SIGNUP_CUSTODY_UNAVAILABLE/);
    await assert.rejects(normalSessions.load(founder.preSchoolHandle));
  }
  console.log('SIGNUP_CUSTODY_SEPARATION school_store=refuses_pre_school pre_school_store=refuses_school');
  for (const [index, result] of opened.entries()) {
    const other = opened[1 - index];
    const own = await signupVerifiedOwner(prisma.tx)({ tenantId: result.tenantId, schoolId: result.schoolId });
    assert.equal(own.subjectId, founders[index].subject_id);
    assert.equal(await signupVerifiedOwner(prisma.tx)({ tenantId: result.tenantId, schoolId: other.schoolId }), null);
    assert.equal(await signupVerifiedOwner(prisma.tx)({ tenantId: other.tenantId, schoolId: result.schoolId }), null);
    const rows = await pg.query(`SELECT count(*)::int AS n FROM access_grants WHERE tenant_id=$1 AND principal_id<>$2`,
      [result.tenantId, founders[index].subject_id]);
    assert.equal(rows.rows[0].n, 0);
  }
  console.log('SIGNUP_CONCURRENT_ISOLATION schools=2 cross_tenant_owner=refused foreign_grants=0');
  console.log('SIGNUP_BFF_HANDOFF served_persons=2 csrf=bound challenges=server_held old_custody=consumed normal_sessions=2');
  assert.notEqual(opened[0].tenantId, opened[1].tenantId);
  assert.notEqual(opened[0].schoolId, opened[1].schoolId);
  const issued = await pg.query(`SELECT a.policy_version,g.mfa_condition,g.granted_by=p.id AS policy_issued
    FROM school_signup_founder_authorizations a JOIN access_grants g ON g.id=a.grant_id
    JOIN school_signup_policy_versions p ON p.version=a.policy_version ORDER BY a.school_id`);
  assert.deepEqual(issued.rows, Array.from({ length: 2 }, () => ({ policy_version: 1, mfa_condition: 'REQUIRED', policy_issued: true })));
  await assert.rejects(prisma.$transaction((tx) => new PolicySignupFounderIssuer().issue(tx, opened[0], founders[0].subject_id)), /SCHOOL_SIGNUP_POLICY_ISSUER_REFUSED/);
  console.log('SIGNUP_POLICY_ISSUER grants=2 policy_version=1 mfa=required existing_school=refused');
  assert.equal(Date.parse(opened[0].trialEndsAt) - Date.parse(opened[0].trialStartsAt), 30 * 86_400_000);
  assert.deepEqual(await school.create(founders[0].subject_id, 'idem-0001', { ...input, name: founders[0].email }), opened[0]);
  await assert.rejects(school.create(founders[0].subject_id, 'idem-0002', input), /SCHOOL_SIGNUP_OPERATOR_DECISION_REQUIRED/);
  await assert.rejects(school.create(founders[0].subject_id, 'idem-0003', { ...input, name: founders[0].email }),
    /SCHOOL_SIGNUP_DUPLICATE_SCHOOL/);
  console.log('SIGNUP_REFUSALS duplicate_school=own_code second_school=decision_required');
  const sql = { query: async (statement) => (await pg.query(statement.text, statement.values)).rows };
  const trialDatabase = { ...sql, transaction: (work) => pg.transaction((tx) => work({
    query: async (statement) => (await tx.query(statement.text, statement.values)).rows,
  })) };
  const absent = new TrialLifecycleService(trialDatabase, opening(prisma.tx), new UnconfiguredSchoolPayment(), runtime, clock);
  const access = new TrialLifecycleAccess(absent, clock);
  for (const result of opened) assert.equal((await absent.read(result)).access.mode, 'trial');
  await assert.rejects(absent.read({ tenantId: opened[0].tenantId, schoolId: opened[1].schoolId }), /TRIAL_SCOPE_UNAVAILABLE/);
  // AC6: the write guard and the per-request snapshot agree around the boundary.
  const endsAt = Date.parse(opened[0].trialEndsAt);
  const retainedRows = async () => (await pg.query(`SELECT (SELECT count(*)::int FROM schools) AS schools,
    (SELECT count(*)::int FROM access_grants) AS grants, (SELECT count(*)::int FROM tenant_trials) AS trials`)).rows;
  const beforeExpiry = await retainedRows();
  for (const [offset, mode] of [[-1, 'trial'], [0, 'read_only'], [1, 'read_only']]) {
    at = new Date(endsAt + offset);
    const request = {};
    const snapshot = await access.forRequest(request, opened[0]);
    assert.equal(snapshot.mode, mode);
    assert.equal(snapshot.mayExport, true);
    if (mode === 'trial') await access.requireWrite(request, opened[0]);
    else await assert.rejects(access.requireWrite(request, opened[0]), /School is read-only/);
  }
  // A snapshot taken before the end never authorizes a write after it.
  at = new Date(endsAt - 1);
  const held = {};
  assert.equal((await access.forRequest(held, opened[0])).mode, 'trial');
  at = new Date(endsAt);
  await assert.rejects(access.requireWrite(held, opened[0]), /School is read-only/);
  assert.deepEqual(await retainedRows(), beforeExpiry);
  console.log('SIGNUP_TRIAL_BOUNDARY minus_1ms=trial end=read_only plus_1ms=read_only guard=snapshot deleted=0');
  at = new Date(opened[0].trialEndsAt);
  assert.equal((await absent.read(opened[0])).access.mode, 'read_only');
  await assert.rejects(access.requireWrite({}, opened[0]), /School is read-only/);
  assert.equal((await absent.read(opened[0])).access.mayExport, true);
  await assert.rejects(absent.payment(opened[0], 'payment-1'), /TRIAL_PAYMENT_UNVERIFIED/);
  const terms = policies.get(opened[0].tenantId);
  const initiated = await stripe.initiate({ amount: Number(terms.quote.amount_minor), currency: 'kes', 'metadata[quote]': 'quote-1' }, { 'Idempotency-Key': 'idem-0003' });
  assert.equal(initiated.status, 200);
  assert.equal(initiated.body.status, 'processing');
  const event = (await stripe.events())[0];
  const effectId = randomUUID();
  const quoteId = randomUUID();
  // Explicit payment fake: independently reads simulator state, never a browser redirect.
  const verified = new TrialLifecycleService(trialDatabase, opening(prisma.tx), { verify: async (scope, paymentRef) => {
    assert.equal(scope.tenantId, opened[0].tenantId);
    assert.equal(scope.schoolId, opened[0].schoolId);
    assert.equal(paymentRef, initiated.body.id);
    const state = (await stripe.call(`/v1/payment_intents/${paymentRef}`)).body;
    if (state.status !== 'succeeded' || state.amount_received !== Number(terms.quote.amount_minor) || state.currency !== 'kes') return null;
    const end = new Date(at); end.setUTCMonth(end.getUTCMonth() + 1);
    return { ...scope, effectId, quoteId, paymentRef, provider: 'stripe-practice', merchantRef: 'merchant-1',
      offerId: terms.policy.offerId, offerVersion: 1, amount: terms.amount, currency: 'KES', periodDurationMs: end.getTime() - at.getTime() };
  } }, runtime, clock);
  await assert.rejects(verified.payment(opened[0], initiated.body.id), /TRIAL_PAYMENT_UNVERIFIED/);
  await stripe.dispatch([event.id]);
  assert.equal(stripe.received[0].body.data.object.id, initiated.body.id);
  assert.equal(await verified.payment(opened[0], initiated.body.id), 'applied');
  assert.equal(await verified.payment(opened[0], initiated.body.id), 'replayed');
  assert.equal((await absent.read(opened[0])).access.mode, 'paid');
  assert.equal((await absent.read(opened[1])).access.mode, 'read_only');
  await access.requireWrite({}, opened[0]);
  const receipts = await pg.query('SELECT tenant_id,school_id FROM school_trial_payments');
  assert.deepEqual(receipts.rows, [{ tenant_id: opened[0].tenantId, school_id: opened[0].schoolId }]);
  const rollbackAccepted = await person.register({ email: 'rollback@example.test', method: 'email_password', password: ['Test', 'only', '0001', '!'].join('-') }, '192.0.2.2');
  const rollbackEvent = (await mail.events()).at(-1);
  await mail.dispatch([rollbackEvent.id]);
  await person.confirm(rollbackAccepted.challenge_id, (await mail.captures()).at(-1).message.text, '192.0.2.2');
  const rollbackFounder = (await store.readEmail('rollback@example.test')).subject_id;
  founders.push({ subject_id: rollbackFounder, email: 'rollback@example.test' });
  await pg.query('INSERT INTO profiles(id,email,full_name) VALUES ($1,$2,$3) ON CONFLICT(id) DO NOTHING', [rollbackFounder, 'rollback@example.test', 'Synthetic rollback founder']);
  const rollbackPre = await sessions.create();
  const claiming = await sessions.claimRegistration(rollbackPre.handle);
  await sessions.registered(claiming, rollbackAccepted.challenge_id);
  await sessions.confirmed(await sessions.read(rollbackPre.handle), rollbackFounder);
  const counts = async () => (await pg.query(`SELECT
    (SELECT count(*)::int FROM schools) AS schools,
    (SELECT count(*)::int FROM tenants) AS tenants,
    (SELECT count(*)::int FROM tenant_trials) AS trials,
    (SELECT count(*)::int FROM access_grants) AS grants,
    (SELECT count(*)::int FROM bff_sessions) AS sessions`)).rows;
  const before = await counts();
  const originalQuery = prisma.tx.$queryRaw;
  let accountReads = 0;
  prisma.tx.$queryRaw = async (...args) => {
    const result = await originalQuery(...args);
    if (args[0].text?.includes('FROM public.school_trial_lifecycle a JOIN') && ++accountReads === 3) return [];
    return result;
  };
  try {
    await assert.rejects(handoff.open(rollbackPre.handle, ['Test', 'only', '0001', '!'].join('-'), 'idem-0004', input), /TRIAL_OPENING_UNAVAILABLE/);
  } finally { prisma.tx.$queryRaw = originalQuery; }
  assert.equal(accountReads, 3);
  assert.deepEqual(await counts(), before);
  assert.equal((await pg.query('SELECT tenant_id FROM profiles WHERE id=$1', [rollbackFounder])).rows[0].tenant_id, null);
  assert.equal((await sessions.read(rollbackPre.handle)).stage, 'school_details');
  console.log('SIGNUP_HANDOFF_ROLLBACK pre_custody=restored normal_sessions=unchanged school=unchanged trial=unchanged');
  console.log('SIGNUP_JOIN_ROLLBACK school=unchanged tenant=unchanged trial=unchanged grant=unchanged founder=unbound');
  console.log('SIGNUP_JOIN_PASS confirmed=2 schools=2 trial_days=30 expiry=read_only unverified=refused payment=reopened duplicate=replayed second_trial=refused foreign_scope=refused other_founder=unchanged');
});
