import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { recoveryWait, throttleWait, THROTTLE_REREADS } from './throttle-pacing.ts';

/** INV-SEC-197: the harness waits out a throttled read on the same session; the wait is bounded and honest. */
describe('throttleWait', () => {
  it('uses the stated Retry-After, never less than the floor', () => {
    assert.deepEqual(throttleWait('4', 0), { retry: true, waitMs: 4_000 });
    assert.deepEqual(throttleWait('0', 0), { retry: true, waitMs: 1_500 });
  });
  it('falls back to the floor when the header is absent or unusable', () => {
    for (const value of [null, undefined, 'soon', '-3']) {
      assert.deepEqual(throttleWait(value, 0), { retry: true, waitMs: 1_500 });
    }
  });
  it('grows with each attempt and stays within the cap', () => {
    assert.deepEqual(throttleWait('2', 2), { retry: true, waitMs: 4_000 });
    assert.deepEqual(throttleWait('14', 5), { retry: true, waitMs: 15_000 });
  });
  it('honours a wait exactly at the cap', () => {
    assert.deepEqual(throttleWait('15', 0), { retry: true, waitMs: 15_000 });
  });
  it('allows no retry above the cap and names the wait, never truncating it', () => {
    const result = throttleWait('600', 0);
    assert.equal(result.retry, false);
    assert.equal(result.waitMs, 600_000);
    assert.match(result.retry ? '' : result.message, /600 s/);
    assert.equal(throttleWait('16', 0).retry, false);
  });
  it('allows a bounded number of re-reads', () => {
    assert.equal(THROTTLE_REREADS, 3);
  });
});

describe('recoveryWait', () => {
  it('waits the observed 429 Retry-After', () => {
    assert.deepEqual(recoveryWait({ status: 429, retryAfter: '3' }, 0), { retry: true, waitMs: 3_000 });
  });
  it('refuses to retry a 429 whose wait is above the cap', () => {
    assert.equal(recoveryWait({ status: 429, retryAfter: '60' }, 0).retry, false);
  });
  it('never treats a non-429 failure as throttling', () => {
    for (const status of [400, 401, 403, 404, 500, 503]) {
      const result = recoveryWait({ status, retryAfter: '1' }, 0);
      assert.equal(result.retry, false);
      assert.match(result.retry ? '' : result.message, new RegExp(`HTTP ${status}`));
    }
  });
  it('does not retry when no failing read was observed', () => {
    assert.equal(recoveryWait(null, 0).retry, false);
  });
});
