import assert from 'node:assert/strict';
import { test } from 'node:test';
import { FACTOR, OTHER, SUBJECT, withFixture } from './lib/hosted-operator-fixture.mjs';
import { MfaBindingStore, ElevationProofCeremony, SessionElevationStore,
  ReleaseControlOperatorSessionSource, livePlatformRoleGrantRead, liveReleaseOwnerGrantRead,
  sqlPrisma } from './lib/hosted-factor-step-up.mjs';

const SESSION = '55555555-5555-4555-8555-555555555555';
const BINDING = { idempotencyKey: `sha256:${'6'.repeat(64)}`, evidenceDigest: `sha256:${'a'.repeat(64)}` };

async function journey(f) {
  assert.equal(await f.run(), 0);
  const prisma = sqlPrisma(f.db);
  const bindings = new MfaBindingStore(prisma);
  const [factor] = await bindings.active(SUBJECT);
  assert.equal(factor.providerFactorId, FACTOR);
  assert.equal(factor.enrolmentSessionId, null);
  assert.deepEqual(await bindings.active(OTHER), []);
  await f.db.query('INSERT INTO bff_session_principals (user_id) VALUES ($1)', [SUBJECT]);
  await f.db.query(`INSERT INTO bff_sessions
    (id,user_id,scope,principal_epoch,handle_hash,credential_envelope,idle_expires_at,absolute_expires_at)
    VALUES ($1,$2,'identity',0,$3,'synthetic-provider-double-custody',now()+interval '1 hour',now()+interval '2 hours')`,
    [SESSION, SUBJECT, `test.${'b'.repeat(64)}`]);
  const now = Date.now();
  const calls = [];
  const grantRead = (read) => async (userId, nowMs) => {
    const result = await read(prisma, { principalId: userId, now: new Date(nowMs) });
    return result.complete && result.rows.length > 0;
  };
  const ceremony = new ElevationProofCeremony({
    bindings,
    budget: { reserve: async () => 'budget', release: async () => {}, fail: async () => {} },
    provider: {
      verifyPassword: async (user, password) => user === SUBJECT && password === 'provider-double-password',
      verifyTotp: async (user, factorId, code) => {
        calls.push({ user, factorId, code });
        return user === SUBJECT && factorId === FACTOR && code === '123456';
      },
    },
    elevations: new SessionElevationStore(prisma),
    signals: { emit: () => {} }, now: () => now,
    platformOperator: grantRead(livePlatformRoleGrantRead),
    releaseOwner: grantRead(liveReleaseOwnerGrantRead),
    platformAudit: async (fact) => {
      await f.db.query(`INSERT INTO control_plane_audit_facts
        (action,resource_type,resource_id,outcome_code,actor_id,details) VALUES ($1,$2,$3,$4,$5,$6)`,
        [fact.action, fact.resource_type, fact.resource_id, fact.outcome_code, fact.actor_id, JSON.stringify(fact.details)]);
    },
  });
  const ctx = { userId: SUBJECT, tenantId: null, sessionId: SESSION, generation: 0,
    role: 'platform_operator', handleDigest: 'server-derived-test-digest' };
  const proof = { password: 'provider-double-password', factorRef: factor.id, code: '123456' };
  const source = new ReleaseControlOperatorSessionSource(prisma, () => now);
  return { prisma, bindings, ceremony, ctx, proof, source, calls };
}

test('P7 step-up admits the CLI binding through real active reader, elevation and operator-session source', () => withFixture(async (f) => {
  const j = await journey(f);
  await j.ceremony.elevate(j.ctx, 'PLATFORM_RELEASE_CONTROL', j.proof, BINDING);
  assert.deepEqual(j.calls, [{ user: SUBJECT, factorId: FACTOR, code: '123456' }]);
  const admitted = await j.source.resolve(SESSION);
  assert.equal(admitted.mfa_stepped_up, true);
  assert.equal(admitted.principal, SUBJECT);
  assert.equal(admitted.idempotency_key, BINDING.idempotencyKey);
  assert.equal(admitted.evidence_digest, BINDING.evidenceDigest);
  assert.equal(await j.source.consume(SESSION, { idempotency_key: BINDING.idempotencyKey,
    evidence_digest: BINDING.evidenceDigest }), true);
  assert.equal(await j.source.resolve(SESSION), null);
  assert.equal(await j.source.consume(SESSION, { idempotency_key: BINDING.idempotencyKey,
    evidence_digest: BINDING.evidenceDigest }), false);
}));

for (const [name, change] of [
  ['wrong code', (j) => ({ proof: { ...j.proof, code: '000000' } })],
  ['wrong password', (j) => ({ proof: { ...j.proof, password: 'wrong' } })],
  ['another user session', (j) => ({ ctx: { ...j.ctx, userId: OTHER } })],
  ['provider id instead of application binding id', (j) => ({ proof: { ...j.proof, factorRef: FACTOR } })],
  ['missing operation binding', () => ({ binding: null })],
]) {
  test(`P7 step-up refuses ${name} without elevation`, () => withFixture(async (f) => {
    const j = await journey(f);
    const input = { ctx: j.ctx, proof: j.proof, binding: BINDING, ...change(j) };
    await assert.rejects(j.ceremony.elevate(input.ctx, 'PLATFORM_RELEASE_CONTROL', input.proof, input.binding));
    assert.equal((await f.db.query('SELECT * FROM session_elevations')).rows.length, 0);
    assert.equal(await j.source.resolve(SESSION), null);
  }));
}

test('P7 step-up refuses replayed TOTP and mismatched consumption without spending the matching operation', () => withFixture(async (f) => {
  const j = await journey(f);
  await j.ceremony.elevate(j.ctx, 'PLATFORM_RELEASE_CONTROL', j.proof, BINDING);
  await assert.rejects(j.ceremony.elevate(j.ctx, 'PLATFORM_RELEASE_CONTROL', j.proof, BINDING));
  assert.equal(await j.source.consume(SESSION, { idempotency_key: BINDING.idempotencyKey,
    evidence_digest: `sha256:${'c'.repeat(64)}` }), false);
  assert.notEqual(await j.source.resolve(SESSION), null);
}));
