import test from 'node:test';
import { domainProof } from './preflight-g3-4.helper.mjs';

test('G3.4 identity-platform non-bypass-role whole-chain proof', async (t) => {
  await domainProof(t, 'identity-platform');
});
