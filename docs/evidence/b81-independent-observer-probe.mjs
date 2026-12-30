// Local model of the verifier harness only. No browser, network, database or
// application backend is contacted; this does NOT reproduce a product defect.
// Run: pnpm --filter @brightpath/portal exec tsx ../../docs/evidence/b81-independent-observer-probe.mjs
import assert from 'node:assert/strict';
import { expectPlatformGrantBackendDenied } from '../../apps/portal/e2e/list-a-role-backend.ts';

const reads = [];
const target = { grants: 0 };
const granteeId = 'test-grantee-1';
const observer = {
  async route() {},
  async unroute() {},
  async evaluate(_callback, { input }) {
    reads.push(input.path);
    assert.equal(input.method, 'GET');
    return {
      status: 200,
      json: { success: true, data: {
        release_state: 'ADMITTED', items: [],
        meta: { complete: true, has_more: false },
      } },
    };
  },
};
const caller = {
  async route() {},
  async unroute() {},
  async evaluate(_callback, { input }) {
    assert.equal(input.body.principal_id, granteeId);
    // Deliberately inject an inconsistent response/state pair to test whether
    // the claimed no-effect proof actually observes the attempted target.
    target.grants += 1;
    return { status: 403, json: { error: { code: 'AUTH.ELEVATION.REQUIRED' } } };
  },
};
await expectPlatformGrantBackendDenied(caller, observer, granteeId);
assert.equal(target.grants, 1);
assert.equal(reads.length, 2);
assert.ok(reads.every(path => path.startsWith('/me/capabilities?')));
console.log('HARNESS_MODEL_BLINDSPOT helper=returned-success target_grants_before=0 target_grants_after=1 observer_reads=2 target_reads=0');
