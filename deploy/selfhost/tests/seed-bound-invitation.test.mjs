import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join, relative, resolve } from 'node:path';
import test from 'node:test';
import vm from 'node:vm';
import { firstSchoolOnboarding, invitationElevationBinding } from '../seed/first-school-onboarding.mjs';

const require = createRequire(resolve('backend/package.json'));
require('ts-node').register({ project: resolve('backend/tsconfig.json'), transpileOnly: true });
const { consumeInvitationElevation } = require(resolve('backend/src/auth/web-credentials/invitation-elevation.helper.ts'));
const { BffRequestIntakeGuard } = require(resolve('backend/src/auth/bff-request-intake.guard.ts'));
const seed = readFileSync(new URL('../seed/e2e-principals.mjs', import.meta.url), 'utf8');
const origin = 'https://portal.example.invalid';
const tenantId = 'tenant-1';
const operation = 'identity.platform_administrator.invitation_issue';
const clone = value => JSON.parse(JSON.stringify(value));

// Invoke the actual server verifier, capturing its own derivation at the spend
// boundary. Real intake stamps the request; no replacement digest implementation.
async function serverBinding(body, tenant = tenantId) {
  const request = { params: { tenantId: tenant }, body };
  const principal = { userId: 'operator-1', sub: 'operator-1', role: 'authenticated', tenant_id: null };
  const policy = { sessionHandle: () => 'test-handle-1', assertRequest: () => {} };
  await new BffRequestIntakeGuard(policy, { authenticate: async () => principal }).canActivate({
    switchToHttp: () => ({ getRequest: () => request, getResponse: () => ({ set: () => {} }) }),
  });
  let received;
  await consumeInvitationElevation({
    context: { policy, store: { load: async () => ({ binding: {
      userId: principal.userId, tenantId: null, sessionId: 'session-1', generation: 1,
    } }) }, crypto: { digestHandle: () => 'digest-1' } },
    purposeElevation: { consumeInvitation: async (_context, binding) => { received = binding; return true; } },
  }, request);
  return { idempotency_key: received.idempotencyKey, evidence_digest: received.evidenceDigest };
}

function section(start, end) {
  const from = seed.indexOf(start), to = seed.indexOf(end, from);
  assert.ok(from >= 0 && to > from, 'actual seed function/run boundaries exist');
  return seed.slice(from, to);
}

async function runSeed({ elevationStatus = 200, invitationStatus = 201 } = {}) {
  const calls = [], steps = [];
  let next = 0;
  const operator = { factorRef: 'factor-1', key: 'test-key-1', lastStep: 1, write: () => ({ 'x-bp-csrf': 'test-csrf-1' }),
    request: async (method, path, options) => {
      calls.push({ method, path, ...clone(options) });
      if (path.endsWith('/elevate')) return { status: elevationStatus };
      assert.ok(path.endsWith('/administrator-invitations'));
      return { status: invitationStatus, json: { data: { id: `invitation-${calls.length}`, link_shown: true,
        setup_link: `${origin}/accept#t=${'a'.repeat(64)}&purpose=setup` } } };
    },
  };
  const sandbox = {
    operator, operatorPassword: 'test-password-1', admin: {}, container: 'unused-test-container',
    STEPUP_EMAIL: 'stepup@example.invalid', GRADE_APPROVER_EMAIL: 'approver@example.invalid',
    ORIGIN: origin, TENANT_ID: tenantId, SCHOOL_ID: 'school-1', sameOrigin: { Origin: origin },
    firstSchoolOnboarding, enrolTotp: async () => 'test-secret-1', log: () => {}, liveAdminGrants: () => 1,
    randomBytes: () => Buffer.from('fixture'), randomUUID: () => `intent-${++next}`,
    nextStep: async previous => { steps.push(previous + 1); return previous + 1; },
    totp: (_value, step) => String(step).padStart(6, '0'),
    expectStatus: (response, expected) => assert.equal(response.status, expected, 'seed ceremony must succeed'),
    fail: message => { throw new Error(message); },
    request: async () => ({ status: 200, json: { message: 'Your password is set. Sign in with your new password.' } }),
    signIn: async () => ({ cookie: 'test-cookie-1', csrf: 'test-csrf-1', request: async () => ({ status: 200,
      json: { principal: { userId: 'admin-1', tenantId }, csrfToken: 'test-csrf-1' } }) }),
  };
  // Exercise the actual seed orchestration as well as both functions, without
  // executing its credential-file/SQL/bootstrap code (same seam as rotation tests).
  const source = section('async function elevate(', '// ---- school role grants') +
    section('async function inviteAdministrator(', '// ---- run') +
    `(async () => { ${section('const operatorSecret = await enrolTotp(', '// 4. The remaining factors')} })()`;
  try { await vm.runInNewContext(source, sandbox); } catch (error) { return { calls, steps, error }; }
  return { calls, steps };
}

test('seed sends two distinct fresh operation-bound step-ups with exact server-derived wire bodies, never an unbound grant', async () => {
  const result = await runSeed();
  assert.ifError(result.error);
  assert.deepEqual(result.calls.map(call => call.path.split('/').pop()), [
    'elevate', 'administrator-invitations', 'elevate', 'administrator-invitations',
  ]);
  assert.deepEqual(result.steps, [2, 3]);
  for (const index of [0, 2]) {
    const proof = result.calls[index], invitation = result.calls[index + 1];
    assert.equal(proof.method, 'POST');
    assert.equal(proof.path, '/api/v1/auth/web-session/elevate');
    assert.equal(invitation.path, `/api/v1/platform/tenants/${tenantId}/administrator-invitations`);
    assert.deepEqual(proof.body, { purpose: 'PLATFORM_ROLE_GRANT', password: 'test-password-1',
      factor_ref: 'factor-1', code: String(index / 2 + 2).padStart(6, '0'), bound_operation: operation,
      ...await serverBinding(invitation.body) });
    assert.deepEqual(Object.keys(invitation.body).sort(), ['contact_email', 'intent_id', 'leaf_school_id']);
  }
  assert.equal(result.calls[1].body.contact_email, 'stepup@example.invalid');
  assert.equal(result.calls[3].body.contact_email, 'approver@example.invalid');
  assert.notEqual(result.calls[0].body.idempotency_key, result.calls[2].body.idempotency_key);
  assert.notEqual(result.calls[0].body.evidence_digest, result.calls[2].body.evidence_digest);
});

test('fixed sample bindings equal the server verifier for exact intent, tenant, school and unnormalized email', async () => {
  const body = { contact_email: 'Admin+Seed@school.example', leaf_school_id: 'school-2', intent_id: 'intent-001' };
  assert.deepEqual(invitationElevationBinding(tenantId, body), await serverBinding(body));
  for (const change of [{ intent_id: 'intent-002' }, { leaf_school_id: 'school-3' }, { contact_email: 'other@example.invalid' }]) {
    const changed = { ...body, ...change };
    assert.deepEqual(invitationElevationBinding(tenantId, changed), await serverBinding(changed));
    assert.notEqual(invitationElevationBinding(tenantId, body).evidence_digest, invitationElevationBinding(tenantId, changed).evidence_digest);
  }
  assert.deepEqual(invitationElevationBinding('tenant-2', body), await serverBinding(body, 'tenant-2'));
  assert.notEqual(invitationElevationBinding(tenantId, body).evidence_digest, invitationElevationBinding('tenant-2', body).evidence_digest);
});

test('refused step-up stops the seed before invitation and setup', async () => {
  const result = await runSeed({ elevationStatus: 403 });
  assert.match(result.error?.message ?? '', /seed ceremony must succeed/);
  assert.deepEqual(result.calls.map(call => call.path.split('/').pop()), ['elevate']);
});

test('refused invitation preserves the onboarding refusal and does not invite the second administrator', async () => {
  const result = await runSeed({ invitationStatus: 403 });
  assert.match(result.error?.message ?? '', /First-school onboarding did not complete/);
  assert.deepEqual(result.calls.map(call => call.path.split('/').pop()), ['elevate', 'administrator-invitations']);
});

// INV-SEC-268 class check: every file under deploy/** or apps/portal/e2e/** that
// SENDS a request to administrator-invitations (a request/fetch/post call or curl
// whose target names the route) must build its step-up through the shared binding
// (invitationElevationBinding) or the shared driver (firstSchoolOnboarding).
// No allowlist: a stub that only receives the call is not a sender.
const SENDS_INVITATION = [
  /\b(?:request|fetch|post)\s*\(\s*(?:['"]POST['"]\s*,\s*)?[`'"][^`'"]*\/administrator-invitations/,
  /\bcurl\b[^\n]*\/administrator-invitations/,
];
const USES_SHARED_BINDING = /\b(?:invitationElevationBinding|firstSchoolOnboarding)\b/;
const sendsInvitation = text => SENDS_INVITATION.some(pattern => pattern.test(text));
const unboundSender = text => sendsInvitation(text) && !USES_SHARED_BINDING.test(text);

function filesUnder(dir) {
  const out = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === 'node_modules' || entry.name === '.git') continue;
    const path = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...filesUnder(path));
    else if (entry.isFile()) out.push(path);
  }
  return out;
}

test('class check: detector flags a planted unbound sender in each transport form and stays quiet on bound senders and receive-only stubs', () => {
  const planted = [
    "await operator.request('POST', `/api/v1/platform/tenants/${t}/administrator-invitations`, { body });",
    "await operator.request(\n    'POST',\n    `/api/v1/platform/tenants/${t}/administrator-invitations`,\n  { body });",
    "await fetch(`${base}/api/v1/platform/tenants/${t}/administrator-invitations`, { method: 'POST' });",
    "await page.request.post(`/api/v1/platform/tenants/${t}/administrator-invitations`, { data });",
    'curl -X POST "$BASE/api/v1/platform/tenants/$T/administrator-invitations" -d @body.json',
  ];
  for (const text of planted) assert.equal(unboundSender(text), true, `not flagged: ${text}`);
  for (const text of planted) {
    assert.equal(unboundSender(`import { invitationElevationBinding } from './x.mjs';\n${text}`), false);
  }
  const receiveOnly = "request: async (method, path) => { assert.equal(method, 'POST');\n" +
    "  assert.equal(path, '/api/v1/platform/tenants/t/administrator-invitations'); }";
  assert.equal(unboundSender(receiveOnly), false);
});

test('class check: every deploy/** and apps/portal/e2e/** sender of administrator-invitations uses the shared operation-bound step-up', () => {
  const senders = [], unbound = [];
  for (const root of ['deploy', 'apps/portal/e2e']) {
    for (const file of filesUnder(resolve(root))) {
      const text = readFileSync(file, 'utf8');
      if (!sendsInvitation(text)) continue;
      const name = relative(resolve('.'), file);
      senders.push(name);
      if (!USES_SHARED_BINDING.test(text)) unbound.push(name);
    }
  }
  // Non-vacuous: the shared driver itself and the staging BFF proof are senders.
  assert.ok(senders.includes('deploy/selfhost/seed/first-school-onboarding.mjs'), `senders found: ${senders.join(', ')}`);
  assert.ok(senders.includes('deploy/selfhost/staging-proofs/bff-invitation.test.mjs'), `senders found: ${senders.join(', ')}`);
  assert.deepEqual(unbound, [], `files post to administrator-invitations without invitationElevationBinding/firstSchoolOnboarding: ${unbound.join(', ')}`);
});

// Feature 01 PPS-2 and PPS-5: the drafter never signs, and both writes carry an intent key.
test('seed drafts the synthetic policy with one administrator and signs it with the second, each with its own intent key', async () => {
  const calls = [];
  let intent = 0;
  let signed = false;
  const version = { id: 'policy-1', version: 1, signed_at: null, superseded_at: null };
  const holder = (name) => ({
    write: () => ({ 'x-bp-csrf': `csrf-${name}` }),
    request: async (method, path, options) => {
      calls.push({ name, method, path, headers: clone(options.headers) });
      signed = path.endsWith('/sign');
      return { status: 201, json: { data: signed ? { ...version, signed_at: '2026-12-30T00:00:00Z' } : version } };
    },
  });
  const sandbox = {
    drafter: holder('stepup'), signer: holder('approver'), container: 'unused-test-container',
    syntheticPolicyOptedIn: () => true, signedPolicyExists: () => signed, log: () => {},
    SYNTHETIC_POLICY: {}, SYNTHETIC_POLICY_LABEL: 'synthetic', randomUUID: () => `intent-${++intent}`,
    expectStatus: (response, expected) => assert.equal(response.status, expected),
    fail: (message) => { throw new Error(message); },
  };
  await vm.runInNewContext(
    `${section('async function signSyntheticPolicy(', '// ---- steps 6-8')}
     signSyntheticPolicy(drafter, async () => signer, container)`,
    sandbox,
  );
  assert.deepEqual(calls.map((call) => [call.name, call.path.split('/').pop(), call.headers['Idempotency-Key']]), [
    ['stepup', 'drafts', 'intent-1'],
    ['approver', 'sign', 'intent-2'],
  ]);
  assert.equal(calls[1].headers['x-bp-csrf'], 'csrf-approver');
});
