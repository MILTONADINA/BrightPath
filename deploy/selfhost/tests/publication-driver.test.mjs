import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { practiceFromZero } from '../practice/from-zero.mjs';
import { publicationDriver } from '../practice/publication-driver.mjs';
import { operatorInputs, practiceHeaders, totp } from '../practice/rehearsal.mjs';
import * as rehearsal from '../practice/rehearsal.mjs';

// Readable intent ids: the lookup step-up binds the intent id itself as its key.
const id = (n) => `sha256:${String(n).padStart(64, '0')}`;
const READABLE = /^sha256:[0-9a-f]{64}$/;
const provisioned = { tenant_id: 'tenant-1', organization_ids: ['school-1'] };
const membership = JSON.stringify([{ school_id: 'school-1', tenant_id: 'tenant-1' }]);

function fixture(refuse = '', receipts = {}, defaults = false, cohortStatus = 201) {
  const events = [], states = new Map();
  let pending = null, next = 0;
  const documents = {
    'artifact-manifest.json': { body: {} },
    'baseline-profile.json': { body: { cohort: null } },
    'publication-profile.signed.json': { body: { cohort: null } },
    'school-profile.signed.json': { body: { scope: { kind: 'SCHOOL', tenant_id: 'tenant-1', leaf_school_id: 'school-1' }, cohort: { cohort_id: 'school-1', revision: 1 } } },
    'school-cohort-change.signed.json': { body: { target_key: 'target-1', cohort_id: 'school-1', expected_revision: 0, new_revision: 1,
      membership_digest: `sha256:${createHash('sha256').update(membership).digest('hex')}` } },
    'school-membership.json': membership,
    'publication-widen-stage.signed.json': { body: { intent_id: id('a1') } },
    'publication-widen-enable.signed.json': { body: { intent_id: id('a2') } },
    'school-widen.signed.json': { body: { intent_id: id('a3') } },
    ...receipts,
  };
  const operator = { write: () => ({}), request: async (method, path, { body } = {}) => {
    assert.ok(pending, 'every control act and readback needs fresh proof');
    events.push([method, path, body?.from, body?.to]);
    pending = null;
    if (body?.to === refuse) return { status: 403, json: { code: 'TEST_REFUSED' } };
    if (method === 'GET') return { status: refuse === 'READBACK' ? 503 : 200, json: { outcome: 'REPLAYED', state: states.get(path.split('/').pop()) } };
    if (path.endsWith('/cohorts/changes')) {
      // canonicalJson sorts object keys; exact backend replay-key formula.
      const change = JSON.parse(body.document).body;
      const expected = `sha256:${createHash('sha256').update(JSON.stringify({
        catalogue_operation_id: 'control-plane:release-authority.change-cohort',
        cohortId: change.cohort_id,
        documentDigest: `sha256:${createHash('sha256').update(body.document).digest('hex')}`,
        revision: change.new_revision,
        targetKey: change.target_key,
      })).digest('hex')}`;
      assert.equal(body.intent_id, expected);
    }
    // As the backend audits it: a profile admission is DISABLED, only an artifact admission is ADMITTED.
    states.set(body.intent_id, body.to ?? (path.endsWith('/manifests/admit-artifact') ? 'ADMITTED' : 'DISABLED'));
    return { status: path.endsWith('/cohorts/changes') ? cohortStatus : body.to ? 200 : 201, json: { outcome: body.to ? 'COMMITTED' : 'ADMITTED', state: body.to } };
  } };
  const driver = publicationDriver({ operator, actor: 'actor-1', document: name => typeof documents[name] === 'string' ? documents[name] : JSON.stringify(documents[name]),
    ...(defaults ? {} : { intent: () => id(++next) }),
    bind: async (kind, body) => kind === 'manifest-identity' ? { target_key: 'target-1', manifest_digest: 'digest-1' } : { idempotency_key: body.intent_id, evidence_digest: 'evidence-1' },
    elevate: async (purpose, operation, binding) => {
      assert.equal(pending, null);
      assert.equal(purpose, 'PLATFORM_RELEASE_CONTROL');
      assert.ok(operation.startsWith('control-plane:release-authority.'));
      pending = binding;
    },
  });
  return { driver, events };
}

test('INV-SEC-265 driver promotes PUBLICATION, terminalizes old baseline and leaves SCHOOL STAGED with fresh proofs and served readbacks', async () => {
  const f = fixture();
  await f.driver.publication();
  await f.driver.cohort(provisioned);
  assert.deepEqual(f.events.filter(e => e[0] === 'POST').map(e => e.slice(2)), [
    [undefined, undefined], ['DISABLED', 'STAGED'], ['ENABLED', 'REVOKED'], ['STAGED', 'ENABLED'],
    [undefined, undefined], [undefined, undefined], ['DISABLED', 'STAGED'],
  ]);
  assert.equal(f.events.filter(e => e[0] === 'GET').length, 7);
  assert.ok(f.events.every(e => e[1].startsWith('/api/v1/release-authority/')));
});

test('INV-SEC-265 admission readback expects the audited state: a profile reads back DISABLED, an artifact ADMITTED', async () => {
  const f = fixture();
  await f.driver.admitArtifact();
  assert.deepEqual(f.events.map(e => e.slice(0, 2)), [
    ['POST', '/api/v1/release-authority/manifests/admit-artifact'], ['GET', `/api/v1/release-authority/intents/${id(1)}`],
  ]);
  const profile = fixture();
  await profile.driver.publication();
  assert.equal(profile.events[1][1], `/api/v1/release-authority/intents/${id(1)}`);
});

test('INV-SEC-265 driver stops on a served transition refusal without attempting dependent cohort/provisioning', async () => {
  const f = fixture('ENABLED');
  await assert.rejects(f.driver.publication(), /PRACTICE_SERVED_REFUSAL status=403 code=TEST_REFUSED/);
  assert.equal(f.events.at(-1)[3], 'ENABLED');
  assert.equal(f.events.filter(e => e[1].endsWith('/admit-profile')).length, 1);
});

test('INV-SEC-265 recovery uses the distinct served route and a separately elevated durable readback', async () => {
  const f = fixture();
  await assert.rejects(f.driver.recover({ actor_ref: 'actor-1' }), /PRACTICE_RECOVERY_RECEIPTS_REQUIRED/);
  assert.equal(f.events.length, 0);
  await f.driver.recover({ actor_ref: 'actor-1', intent_id: id('b1'), owner_receipt: 'receipt-1', anti_rollback_receipt: 'receipt-2', from: 'DISABLED', to: 'STAGED' });
  assert.equal(f.events[0][1], '/api/v1/release-authority/manifests/recover');
  assert.equal(f.events[1][1], `/api/v1/release-authority/intents/${id('b1')}`);
});

test('INV-SEC-265 every intent the driver mints or reads from a receipt is readable: a lookup step-up binds it as its sha256 key', async () => {
  const f = fixture('', {}, true);
  await f.driver.publication();
  await f.driver.cohort(provisioned);
  const reads = f.events.filter(e => e[0] === 'GET').map(e => e[1].split('/').pop());
  assert.equal(reads.length, 7);
  assert.ok(reads.every(r => READABLE.test(r)), reads.join(','));
});

test('INV-SEC-265 an unreadable intent stops before any control act, so no effect is committed that could not be read back', async () => {
  const f = fixture('', { 'publication-widen-stage.signed.json': { body: { intent_id: 'practice-publication-stage-1' } } });
  await assert.rejects(f.driver.publication(), /PRACTICE_INTENT_NOT_READABLE/);
  assert.deepEqual(f.events.map(e => e[1]), ['/api/v1/release-authority/manifests/admit-profile', `/api/v1/release-authority/intents/${id(1)}`]);
  const r = fixture();
  await assert.rejects(r.driver.recover({ actor_ref: 'actor-1', intent_id: 'recovery-1', owner_receipt: 'receipt-1', anti_rollback_receipt: 'receipt-2', from: 'DISABLED', to: 'STAGED' }), /PRACTICE_INTENT_NOT_READABLE/);
  assert.equal(r.events.length, 0);
});

test('INV-SEC-265 provisioning readback replays only the same semantic input under two fresh lifecycle proofs', async () => {
  const requests = [], proofs = [];
  const body = { intent_id: 'provision-1', institution_name: 'Practice School' };
  const driver = publicationDriver({ actor: 'actor-1', bind: async (kind, input) => { assert.equal(kind, 'provision'); assert.equal(input, body); return { idempotency_key: 'idem-0001' }; },
    elevate: async (...args) => { proofs.push(args); },
    operator: { write: () => ({}), request: async (method, path, options) => {
      requests.push([method, path, options.body]);
      return { status: 201, json: { tenant_id: 'tenant-1', organization_ids: ['school-1'] } };
    } },
  });
  assert.deepEqual(await driver.provision(body), { tenant_id: 'tenant-1', organization_ids: ['school-1'] });
  assert.equal(proofs.length, 2);
  assert.ok(proofs.every(p => p[0] === 'PLATFORM_TENANT_LIFECYCLE' && p[1] === 'control-plane:platform.tenant.provision'));
  assert.equal(requests.length, 2);
  assert.equal(requests[0][2], requests[1][2]);
});

test('INV-SEC-265 onboarding binds operator role-grant step-up to the invitation before issuing it', async () => {
  const events = [];
  const options = {
    tenantId: 'tenant-1', schoolId: 'school-1', email: 'admin@school.example',
    issueIntentId: 'invite-1', setupIntentId: 'setup-1', password: 'test-password-1',
    portalOrigin: 'https://portal.example',
    request: async () => ({ status: 200, json: { message: 'Your password is set. Sign in with your new password.' } }),
    signIn: async () => ({ cookie: 'test-cookie-1', csrf: 'test-csrf-1', request: async () => ({
      status: 200, json: { csrfToken: 'test-csrf-1', principal: { userId: 'admin-1', tenantId: 'tenant-1' } },
    }) }),
  };
  const driver = publicationDriver({
    elevate: async (purpose, operation, binding) => {
      assert.equal(purpose, 'PLATFORM_ROLE_GRANT');
      assert.equal(operation, 'identity.platform_administrator.invitation_issue');
      assert.match(binding.idempotency_key, READABLE);
      assert.match(binding.evidence_digest, READABLE);
      events.push('bound-elevate');
    },
    operator: { write: () => ({}), request: async (method, path, { body }) => {
      assert.deepEqual(events, ['bound-elevate']);
      assert.equal(method, 'POST');
      assert.equal(path, '/api/v1/platform/tenants/tenant-1/administrator-invitations');
      assert.deepEqual(body, { intent_id: 'invite-1', leaf_school_id: 'school-1', contact_email: 'admin@school.example' });
      events.push('invitation');
      return { status: 201, json: { id: 'invitation-1', link_shown: true,
        setup_link: `https://portal.example/accept#t=${'0'.repeat(64)}&purpose=setup` } };
    } },
  });
  assert.equal((await driver.onboarding(options)).invitationId, 'invitation-1');
  assert.deepEqual(events, ['bound-elevate', 'invitation']);
});

test('INV-SEC-265 the practice client sends its session cookie on reads, and none before sign-in', () => {
  const origin = new URL('https://bp-job.localhost:8443');
  const read = practiceHeaders(origin, '__Host-bp_session=s-1', {});
  assert.equal(read.Cookie, '__Host-bp_session=s-1');
  assert.equal(read['X-BP-CSRF'], undefined);
  assert.equal(read.Origin, 'https://bp-job.localhost:8443');
  assert.equal('Cookie' in practiceHeaders(origin, '', {}), false);
  assert.equal(practiceHeaders(origin, '__Host-bp_session=s-1', { 'X-BP-CSRF': 'c-1' })['X-BP-CSRF'], 'c-1');
});

test('INV-SEC-265 driver requires injected operator inputs rather than reading prohibited captures', () => {
  assert.throws(() => operatorInputs({}), /PRACTICE_OPERATOR_INPUTS_MISSING names=EMAIL,PASSWORD,SUBJECT,FACTOR_REF,TOTP_KEY private_file_reads=refused/);
  const env = Object.fromEntries(['EMAIL', 'PASSWORD', 'SUBJECT', 'FACTOR_REF', 'TOTP_KEY'].map(name => [`BP_PRACTICE_OPERATOR_${name}`, 'test-1']));
  assert.equal(operatorInputs(env).PASSWORD, 'test-1');
  assert.throws(() => totp('test-key-1', 0), /PRACTICE_TOTP_ENCODING_INVALID/);
  assert.match(totp('AAAA', 0), /^\d{6}$/);
});

test('INV-SEC-265 scope mismatch is refused before any request', async () => {
  const f = fixture();
  await assert.rejects(f.driver.cohort({ ...provisioned, organization_ids: ['school-2'] }), /PRACTICE_PROVISION_SCOPE_MISMATCH/);
  assert.equal(f.events.length, 0);
});

test('INV-SEC-265 different school cohort membership is refused before any request', async () => {
  const f = fixture('', { 'school-membership.json': JSON.stringify([{ tenant_id: 'tenant-1', school_id: 'school-2' }]) });
  await assert.rejects(f.driver.cohort(provisioned), /PRACTICE_COHORT_SCOPE_MISMATCH/);
  assert.equal(f.events.length, 0);
});

test('INV-SEC-265 readback failure stops before the next act', async () => {
  const f = fixture('READBACK');
  await assert.rejects(f.driver.cohort(provisioned), /PRACTICE_SERVED_REFUSAL status=503/);
  assert.deepEqual(f.events.map(e => e[0]), ['POST', 'GET']);
});

test('INV-SEC-265 receipt intent reuse stops before the repeated transition', async () => {
  const f = fixture('', { 'school-widen.signed.json': { body: { intent_id: id('a1') } } });
  await f.driver.publication();
  await assert.rejects(f.driver.cohort(provisioned), /PRACTICE_INTENT_REUSED/);
  assert.equal(f.events.at(-1)[0], 'GET');
  assert.equal(f.events.filter(e => e[3] === 'STAGED').length, 1);
});

test('INV-SEC-265 from-zero order signs after provision and invites after cohort staging', async () => {
  const events = [];
  const stages = Object.fromEntries(['preflight', 'publication', 'provision', 'school', 'cohort', 'onboarding', 'smoke'].map(name =>
    [name, async value => { events.push(name); if (['school', 'cohort', 'onboarding'].includes(name)) assert.equal(value, provisioned); return provisioned; }]));
  await practiceFromZero(stages);
  assert.deepEqual(events, ['preflight', 'publication', 'provision', 'school', 'cohort', 'onboarding', 'smoke']);
  await assert.rejects(practiceFromZero({ ...stages, smoke: undefined }), /^Error: FIRST_SCHOOL_SMOKE_MISSING$/);
});

test('cohort accepts only documented 201 success and preserves deterministic intent across replays', async () => {
  const first = fixture(), replay = fixture();
  await first.driver.cohort(provisioned);
  await replay.driver.cohort(provisioned);
  assert.equal(first.events[3][1], replay.events[3][1]);
  for (const status of [200, 202, 204, 400, 403, 409, 503]) {
    const f = fixture('', {}, false, status);
    await assert.rejects(f.driver.cohort(provisioned), new RegExp(`PRACTICE_SERVED_REFUSAL status=${status}`));
    assert.equal(f.events.at(-1)[1], '/api/v1/release-authority/cohorts/changes');
  }
});

test('rehearsal smoke hands origin and the provisioned tenant/leaf in argv, credentials only as in-memory JSON stdin', () => {
  const calls = [];
  const session = { email: 'admin@school.example', password: 'test-password-1' };
  const pass = { status: 0, stdout: 'STEP14 verdict PASS scope=administrator-aal2-tenant-school-read-school-write-readback gaps=0' };
  const options = { origin: 'https://bp-job.localhost:8443', caFile: '/run/certs/leaf.crt', schemaVariantId: 'variant-1',
    provisioned, session, env: {}, out: () => {}, spawn: (...args) => { calls.push(args); return pass; } };
  rehearsal.runFirstSchoolSmoke(options);
  assert.equal(calls.length, 1);
  assert.equal(calls[0][0], process.execPath);
  assert.ok(calls[0][1][0].endsWith('/first-school-smoke.mjs'));
  assert.deepEqual(calls[0][1].slice(1), [options.origin, '--tenant', 'tenant-1', '--school', 'school-1', '--schema-variant', 'variant-1']);
  assert.deepEqual(JSON.parse(calls[0][2].input), session);
  assert.ok(!calls[0][1].includes(session.password));
  assert.throws(() => rehearsal.runFirstSchoolSmoke({ ...options, spawn: () => ({ status: 2 }) }), /FIRST_SCHOOL_SMOKE_REFUSED/);
  // The variant is optional (none exists on a from-zero target); the stack CA is not.
  rehearsal.runFirstSchoolSmoke({ ...options, schemaVariantId: undefined });
  assert.deepEqual(calls[1][1].slice(1), [options.origin, '--tenant', 'tenant-1', '--school', 'school-1']);
  assert.throws(() => rehearsal.runFirstSchoolSmoke({ ...options, caFile: undefined }), /FIRST_SCHOOL_SMOKE_INPUTS_REQUIRED/);
});
