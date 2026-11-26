import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { errorCodeOf, isRefusedWithoutData, isReleaseDisabled, keysMatching, WELFARE_KEY } from './full-school-ops-a-helpers.ts';

/** Offline proof of the verdict helpers behind full-school-ops-a.spec.ts (no browser, no stack). */
describe('full-school-ops-a helpers', () => {
  it('reads the code from both refusal envelopes', () => {
    assert.equal(errorCodeOf({ error: { code: 'X.Y' } }), 'X.Y');
    assert.equal(errorCodeOf({ code: 'A.B' }), 'A.B');
    assert.equal(errorCodeOf({ error: 'plain' }), null);
    assert.equal(errorCodeOf(null), null);
  });

  it('a release denial is exactly 404 with the registered code', () => {
    const body = { error: { code: 'RELEASE.OPERATION.DISABLED' } };
    assert.equal(isReleaseDisabled({ status: 404, json: body }), true);
    assert.equal(isReleaseDisabled({ status: 403, json: body }), false);
    assert.equal(isReleaseDisabled({ status: 404, json: { error: { code: 'NOT_FOUND' } } }), false);
  });

  it('a refusal must not carry data and must not be a success', () => {
    assert.equal(isRefusedWithoutData({ status: 403, json: { error: { code: 'FORBIDDEN' } } }), true);
    assert.equal(isRefusedWithoutData({ status: 404, json: null }), true);
    assert.equal(isRefusedWithoutData({ status: 200, json: { data: [] } }), false);
    assert.equal(isRefusedWithoutData({ status: 403, json: { data: [{ id: 'x' }] } }), false);
    assert.equal(isRefusedWithoutData({ status: 403, json: { data: { note: 'x' } } }), false);
  });

  it('finds forbidden keys at depth and ignores values', () => {
    assert.deepEqual(keysMatching({ counts: { occupied: 3 }, a: [{ welfare_notes: 'x' }] }, WELFARE_KEY), ['welfare_notes']);
    assert.deepEqual(keysMatching({ counts: { occupied: 3 }, label: 'welfare' }, WELFARE_KEY), []);
  });
});
