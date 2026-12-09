import test from 'node:test';
import assert from 'node:assert/strict';
import { domainProof } from './preflight-g3-4.helper.mjs';

test('G3.4 identity-platform non-bypass-role whole-chain proof', async (t) => {
  const proof = await domainProof(t, 'identity-platform');
  assert.equal(proof.engine, process.env.G34_POSTGRES_URL ? 'postgresql' : 'pglite');
  assert.ok(proof.tables > 0);
});
