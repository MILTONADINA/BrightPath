import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { throttlePauseMs, THROTTLE_REREADS } from './throttle-pacing.ts';

/** INV-SEC-197: the harness waits out a throttled read on the same session; the wait is bounded and honest. */
describe('throttlePauseMs', () => {
  it('uses the stated Retry-After, never less than the floor', () => {
    assert.equal(throttlePauseMs('4', 0), 4_000);
    assert.equal(throttlePauseMs('0', 0), 1_500);
  });
  it('falls back to the floor when the header is absent or unusable', () => {
    assert.equal(throttlePauseMs(null, 0), 1_500);
    assert.equal(throttlePauseMs(undefined, 0), 1_500);
    assert.equal(throttlePauseMs('soon', 0), 1_500);
    assert.equal(throttlePauseMs('-3', 0), 1_500);
  });
  it('grows with each attempt and is capped', () => {
    assert.equal(throttlePauseMs('2', 2), 4_000);
    assert.equal(throttlePauseMs('600', 0), 15_000);
    assert.equal(throttlePauseMs('14', 5), 15_000);
  });
  it('allows a bounded number of re-reads', () => {
    assert.equal(THROTTLE_REREADS, 3);
  });
});
