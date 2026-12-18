import { test } from 'node:test';
import assert from 'node:assert/strict';
import { firstSchoolOnboarding, invitationSetupToken } from '../seed/first-school-onboarding.mjs';

const origin = 'https://portal.example.invalid';
const token = 'a'.repeat(64);
const link = `${origin}/accept#t=${token}&purpose=setup`;
const invitation = (body = {}) => ({ status: 201, json: { data: { id: 'invite-1', link_shown: true, setup_link: link, ...body } } });

function fixture() {
  const calls = [];
  const session = {
    cookie: 'test-cookie-1', csrf: 'test-csrf-1',
    request: async (method, path) => {
      calls.push([method, path]);
      return { status: 200, json: { data: { principal: { userId: 'subject-1', tenantId: 'tenant-1' }, csrfToken: 'test-csrf-1' } } };
    },
  };
  const args = {
    portalOrigin: origin, tenantId: 'tenant-1', schoolId: 'school-1', email: 'invitee@example.invalid',
    password: 'test-password-1', issueIntentId: 'issue-1', setupIntentId: 'setup-1',
    sameOrigin: { Origin: origin },
    elevate: async () => {},
    operator: { write: () => ({ Cookie: 'test-operator-cookie-1', 'x-bp-csrf': 'test-csrf-2' }),
      request: async (method, path, options) => { calls.push([method, path, options]); return invitation(); } },
    request: async (method, path, options) => {
      calls.push([method, path, options]);
      return { status: 200, json: { data: { message: 'Your password is set. Sign in with your new password.' } } };
    },
    signIn: async (email, password) => { calls.push(['signIn', email, password]); return session; },
  };
  return { args, calls, session };
}

test('INV-AUTHZ-170: real driver sequence is invite -> setup-complete -> fresh sign-in -> status, with no separate accept', async () => {
  const f = fixture();
  const result = await firstSchoolOnboarding(f.args);
  assert.equal(result.session, f.session);
  assert.equal(result.invitationId, 'invite-1');
  assert.deepEqual(f.calls.map((call) => call.slice(0, 2)), [
    ['POST', '/api/v1/platform/tenants/tenant-1/administrator-invitations'],
    ['POST', '/api/v1/auth/web-session/setup/complete'],
    ['signIn', f.args.email],
    ['GET', '/api/v1/auth/web-session/status'],
  ]);
  assert.equal(f.calls[1][2].body.token, token);
  assert.equal(f.calls[1][2].body.intent_id, 'setup-1');
  assert.equal(f.calls[0][2].body.intent_id, 'issue-1');
  assert.equal('token' in result, false);
});

test('replay/lost-link responses refuse instead of reading a mailbox, capture file or database', async () => {
  const f = fixture();
  f.args.operator.request = async () => invitation({ setup_link: undefined, link_shown: false });
  await assert.rejects(firstSchoolOnboarding(f.args), /First-school onboarding did not complete/);
  assert.deepEqual(f.calls, []);
});

test('one-time link validation refuses foreign origins, credentials, queries, purposes and ambiguous fragments without echoing the link', () => {
  for (const value of [
    'not-a-url', link.replace(origin, 'https://foreign.example.invalid'),
    link.replace('https://', 'http://'), link.replace('/accept#', '/elsewhere#'),
    link.replace('/accept#', '/accept?x=1#'), link.replace('setup', 'recovery'),
    `${link}&t=${token}`, `${link}&extra=1`, link.replace(`t=${token}`, 't=test-token-1'),
    link.replace('https://', 'https://user:test-password-1@'),
  ]) {
    assert.throws(() => invitationSetupToken(invitation({ setup_link: value }), origin), (error) => {
      assert.equal(error.message.includes(value), false);
      return /First-school onboarding/.test(error.message);
    });
  }
  assert.equal(invitationSetupToken(invitation(), origin), token);
});

test('disabled setup stops before sign-in and creates no purported success', async () => {
  const f = fixture();
  f.args.request = async () => ({ status: 404, json: { code: 'RELEASE.OPERATION.DISABLED' } });
  await assert.rejects(firstSchoolOnboarding(f.args), /First-school onboarding/);
  assert.equal(f.calls.some(([method]) => method === 'signIn'), false);
});

test('a status for a foreign tenant or missing CSRF cannot pass the driver', async () => {
  for (const body of [
    { principal: { userId: 'subject-1', tenantId: 'foreign' }, csrfToken: 'test-csrf-1' },
    { principal: { userId: 'subject-1', tenantId: 'tenant-1' } },
  ]) {
    const f = fixture();
    f.session.request = async () => ({ status: 200, json: { data: body } });
    await assert.rejects(firstSchoolOnboarding(f.args), /First-school onboarding/);
  }
});
