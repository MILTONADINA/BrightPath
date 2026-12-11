import test from 'node:test';
import assert from 'node:assert/strict';
import { domainProof } from './preflight-g3-4.helper.mjs';

test('G3.4 identity-platform non-bypass-role whole-chain proof', async (t) => {
  const proof = await domainProof(t, 'identity-platform');
  assert.equal(proof.engine, process.env.G34_POSTGRES_URL ? 'postgresql' : 'pglite');
  assert.ok(proof.tables > 0);
  for (const id of [
    'auth.bff.web_session_elevate',
    'auth.bff.web_session_mfa_challenge',
    'auth.bff.web_session_mfa_verify',
    'platform.tenant.provision',
    'release.authority.admit_artifact',
    'release.authority.admit_profile',
    'release.authority.lookup',
    'release.authority.recover',
    'release.authority.transition',
  ]) {
    assert.ok(proof.operations.includes(id), `${id}: missing identity-platform behavioural coverage`);
    console.log(`G3.4 operation proved: ${id} domain=identity-platform`);
  }
});
