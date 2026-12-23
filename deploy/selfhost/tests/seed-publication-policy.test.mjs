// PPS-2 / PPS-5 (BP-ASSESSMENT-POLICY-001): the opt-in synthetic policy of seed/e2e-principals.mjs is drafted
// by one principal and signed by another, each call with its own UUID Idempotency-Key. The seed's own
// functions, resume block and final call run here against a transport stub that refuses what the server
// refuses; no database, credential file or network is used.
//
//   node --test deploy/selfhost/tests/seed-publication-policy.test.mjs
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
import { webSessionClient } from '../seed/web-session-client.mjs';

const seed = readFileSync(new URL('../seed/e2e-principals.mjs', import.meta.url), 'utf8');
const AUTH = '/api/v1/auth/web-session';
const POLICY = '/api/v1/academic-publication/policy';
const DRAFTER = 'synthetic.stepup@example.org';
const SIGNER = 'synthetic.grade-approver@example.org';
const ORIGIN = { Origin: 'https://local.example.test' };
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const POLICY_BODY = {
  moderation_required: false,
  appeal_enabled: false,
  appeal_window_days: null,
  appeal_evidence_minimum: null,
  bulk_attendance_enabled: false,
  bulk_grade_draft_enabled: false,
};

function section(start, end) {
  const from = seed.indexOf(start);
  const to = end === undefined ? seed.length : seed.indexOf(end, from);
  assert.ok(from >= 0 && to > from, `seed boundaries exist: ${start}`);
  return seed.slice(from, to);
}

/** The server as far as these calls see it. `principalOf` lets two accounts be one person. */
function server({ principalOf = (email) => email } = {}) {
  const calls = [];
  const state = { drafter: null, signed: false };
  const id = randomUUID();
  const transport = async (method, path, { headers = {}, body } = {}) => {
    const email = (headers.Cookie ?? '').replace('__Host-bp_session=', '');
    calls.push({ method, path, headers: { ...headers }, body: body && JSON.parse(JSON.stringify(body)), email });
    const reply = (status, data, extra = {}) => ({ status, headers: {}, json: { data }, ...extra });
    if (path === `${AUTH}/login`)
      return reply(200, { csrfToken: `csrf:${body.email}` },
        { headers: { 'set-cookie': [`__Host-bp_session=${body.email}; Path=/`] } });
    if (path === `${AUTH}/mfa/factors`) return reply(200, [{ factor_ref: `factor:${email}` }]);
    if (path === `${AUTH}/mfa/challenge`) return reply(200, { status: 'VERIFIED' });
    assert.ok(path.startsWith(`${POLICY}/drafts`), `unexpected request ${method} ${path}`);
    if (!UUID.test(headers['Idempotency-Key'] ?? ''))
      return { status: 400, headers: {}, json: { error: { code: 'IDEMPOTENCY_KEY_REQUIRED' } } };
    if (path === `${POLICY}/drafts`) {
      state.drafter = principalOf(email);
      return reply(201, { id, version: 1, signed_at: null, superseded_at: null });
    }
    assert.equal(path, `${POLICY}/drafts/${id}/sign`);
    if (principalOf(email) === state.drafter)
      return { status: 403, headers: {}, json: { error: { code: 'ACADEMIC.POLICY.SELF_SIGN_FORBIDDEN' } } };
    state.signed = true;
    return reply(201, { id, version: 1, signed_at: '2026-12-23T00:00:00.000Z', superseded_at: null });
  };
  const policyCalls = () => calls.filter((c) => c.path.startsWith(POLICY));
  return { transport, calls, policyCalls, state, id };
}

/** The seed's own functions with the database, the clock and process exit replaced. */
function sandbox(stub, extra = {}) {
  const context = {
    webSessionClient, request: stub.transport, sameOrigin: ORIGIN, COOKIE: '__Host-bp_session',
    TENANT_ID: 'tenant-1', SCHOOL_ID: 'school-1', GRADE_APPROVER_EMAIL: SIGNER, STEPUP_EMAIL: DRAFTER,
    process: { env: { E2E_SIGN_SYNTHETIC_ASSESSMENT_POLICY: 'true' } },
    psql: () => (stub.state.signed ? '1' : '0'),
    log: () => {},
    fail: (message) => { throw new Error(message); },
    expectStatus: (res, status, what) => {
      if (res.status !== status) throw new Error(`${what} answered ${res.status} ${res.json?.error?.code ?? ''}`);
    },
    randomUUID, base32: (text) => Buffer.from(text), currentStep: () => 1,
    nextStep: async (after) => after + 1, totp: () => '123456',
    ...extra,
  };
  vm.createContext(context);
  vm.runInContext(
    section('async function signIn(', '/** Enrols, activates and challenges') +
      section('async function reproveSession(', 'async function inviteAdministrator('),
    context,
  );
  return context;
}

const signInAs = (context, email) => context.signIn(email, `password-of-${email}`);

test('PPS-2/PPS-5 the policy is drafted by one principal and signed by another, with exactly these requests', async () => {
  const stub = server();
  const context = sandbox(stub);
  const drafter = await signInAs(context, DRAFTER);
  const signer = await signInAs(context, SIGNER);
  await context.signSyntheticPolicy(drafter, async () => signer, 'db');

  const [draft, sign, ...rest] = stub.policyCalls();
  assert.equal(rest.length, 0);
  const keys = [draft.headers['Idempotency-Key'], sign.headers['Idempotency-Key']];
  for (const key of keys) assert.match(key, UUID);
  assert.notEqual(keys[0], keys[1]);
  const proof = (email, key) => ({
    ...ORIGIN, Cookie: `__Host-bp_session=${email}`, 'x-bp-csrf': `csrf:${email}`, 'Idempotency-Key': key,
  });
  assert.deepEqual([draft.method, draft.path, draft.headers, draft.body],
    ['POST', `${POLICY}/drafts`, proof(DRAFTER, keys[0]), POLICY_BODY]);
  assert.deepEqual([sign.method, sign.path, sign.headers, sign.body],
    ['POST', `${POLICY}/drafts/${stub.id}/sign`, proof(SIGNER, keys[1]), {}]);
  assert.equal(stub.state.signed, true);
});

test('PPS-2 one principal doing both is refused before anything is drafted', async () => {
  for (const sameAccount of [false, true]) {
    const stub = server();
    const context = sandbox(stub);
    const drafter = await signInAs(context, DRAFTER);
    const signer = sameAccount ? drafter : await signInAs(context, DRAFTER);
    await assert.rejects(context.signSyntheticPolicy(drafter, async () => signer, 'db'),
      /second principal/);
    assert.deepEqual(stub.policyCalls(), []);
  }
});

test('PPS-2 two accounts the server knows as one person: its refusal stops the seed', async () => {
  const stub = server({ principalOf: () => 'one-person' });
  const context = sandbox(stub);
  const drafter = await signInAs(context, DRAFTER);
  const signer = await signInAs(context, SIGNER);
  await assert.rejects(context.signSyntheticPolicy(drafter, async () => signer, 'db'),
    /sign answered 403 ACADEMIC\.POLICY\.SELF_SIGN_FORBIDDEN/);
  assert.equal(stub.state.signed, false);
});

async function runResume({ optedIn = true, creds = {} } = {}) {
  const stub = server();
  const EXIT = new Error('resume finished');
  const accounts = new Map(Object.entries({
    SYNTH_STEPUP_EMAIL: DRAFTER, SYNTH_STEPUP_PASSWORD: 'p1', SYNTH_STEPUP_TOTP_SECRET: 's1',
    SYNTH_ADMIN_TOTP_SECRET: 's2',
    SYNTH_GRADE_APPROVER_EMAIL: SIGNER, SYNTH_GRADE_APPROVER_PASSWORD: 'p3', SYNTH_GRADE_APPROVER_TOTP_SECRET: 's3',
    ...creds,
  }));
  const context = sandbox(stub, {
    creds: accounts, adminEmail: 'synthetic.admin@example.org', adminPassword: 'p2',
    preparerEmail: 'preparer', preparerPassword: 'p4', secretsSaved: false,
    process: {
      env: { BP_SEED_RESUME: 'grants', E2E_SIGN_SYNTHETIC_ASSESSMENT_POLICY: String(optedIn) },
      exit: () => { throw EXIT; },
    },
    dbContainer: () => 'db', liveAdminGrants: () => 1, grantTargetsPresent: () => true,
    seedPlatformGrantee: () => {}, writeFixtures: () => ['E2E_STATEMENT_ADMISSION_NUMBER'], FIXTURE_KEYS: [],
    readP7Sql: () => '', join: () => '', SELFHOST: '', issueSchoolGrants: async () => [],
    linkGuardianLegacyRecord: async () => true, establishP3Relationships: async () => [],
  });
  try {
    await vm.runInContext(`(async () => { ${section('const seededFactors =', '// 1. Preconditions')} })()`, context);
  } catch (error) {
    return { stub, error: error === EXIT ? undefined : error };
  }
  return { stub, error: new Error('the resume block did not exit') };
}

test('PPS-2 a resumed seed signs as the grade approver, and signs that account in only when it must', async () => {
  const { stub, error } = await runResume();
  assert.ifError(error);
  assert.deepEqual(stub.policyCalls().map((c) => c.email), [DRAFTER, SIGNER]);

  const off = await runResume({ optedIn: false, creds: { SYNTH_GRADE_APPROVER_PASSWORD: '' } });
  assert.ifError(off.error);
  assert.deepEqual(off.stub.policyCalls(), []);
  assert.equal(off.stub.calls.some((c) => c.body?.email === SIGNER), false);
});

test('a resumed opt-in seed without the second principal stops with nothing drafted', async () => {
  const { stub, error } = await runResume({ creds: { SYNTH_GRADE_APPROVER_PASSWORD: '' } });
  assert.match(error?.message ?? '', /second principal/);
  assert.deepEqual(stub.policyCalls(), []);
});

test('PPS-2 a full run hands the grade approver session to the policy step', async () => {
  const received = [];
  const context = {
    finishGrantsAndObligations: async (...args) => received.push(args),
    reproveSession: async (session) => { session.reproved = true; },
    stepup: { email: DRAFTER }, stepupPassword: 'p1', container: 'db', fixtureKeys: [], admin: {},
    approverSession: { email: SIGNER },
  };
  await vm.runInNewContext(`(async () => { ${section('// 6-9. Grants')} })()`, context);
  assert.equal(received.length, 1);
  const policySigner = received[0][5];
  assert.equal(typeof policySigner, 'function', 'the full run names a second signer');
  assert.equal(await policySigner(), context.approverSession);
  assert.equal(context.approverSession.reproved, true);
});
