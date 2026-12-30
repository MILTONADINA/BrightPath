import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { recoveryWait } from './throttle-pacing.ts';
import {
  createReadEvidence,
  SHELL_VERIFICATION_PATHS,
  SIGN_IN_LANDING_PATHS,
} from './shell-read-evidence.ts';

const PROFILE = '/api/v1/users/me/profile';
const ROLES = '/api/v1/auth/roles';
const STATUS = '/api/v1/auth/web-session/status';
const get = (path: string, status: number, retryAfter: string | null = null) => ({ method: 'GET', path, status, retryAfter });

/** INV-SEC-197: shell recovery and sign-in recovery act only on the read that caused the visible failure. */
describe('shell verification evidence', () => {
  it('names the two reads behind "Unable to verify account setup"', () => {
    assert.deepEqual([...SHELL_VERIFICATION_PATHS].sort(), [ROLES, PROFILE].sort());
  });
  it('blocking 500 then an unrelated 429: no retry', () => {
    const evidence = createReadEvidence(SHELL_VERIFICATION_PATHS);
    evidence.record(get(ROLES, 500));
    evidence.record(get('/api/v1/notifications/unread-count', 429, '2'));
    assert.deepEqual(evidence.blocking(), { status: 500, retryAfter: null });
    assert.equal(recoveryWait(evidence.blocking(), 0).retry, false);
  });
  it('genuine 429 then an unrelated deliberate 403: retry honours the 429', () => {
    const evidence = createReadEvidence(SHELL_VERIFICATION_PATHS);
    evidence.record(get(PROFILE, 429, '3'));
    evidence.record(get('/api/v1/finance/invoices', 403));
    assert.deepEqual(recoveryWait(evidence.blocking(), 0), { retry: true, waitMs: 3_000 });
  });
  it('ignores mutations on a verification path', () => {
    const evidence = createReadEvidence(SHELL_VERIFICATION_PATHS);
    evidence.record({ method: 'POST', path: ROLES, status: 429, retryAfter: '1' });
    assert.equal(evidence.blocking(), null);
  });
  it('refuses recovery when no verification read failed (cannot correlate)', () => {
    const evidence = createReadEvidence(SHELL_VERIFICATION_PATHS);
    evidence.record(get('/api/v1/notifications/unread-count', 429, '2'));
    assert.equal(recoveryWait(evidence.blocking(), 0).retry, false);
  });
  it('a later success on the same read clears its failure', () => {
    const evidence = createReadEvidence(SHELL_VERIFICATION_PATHS);
    evidence.record(get(ROLES, 429, '2'));
    evidence.record(get(ROLES, 200));
    assert.equal(evidence.blocking(), null);
  });
  it('a non-429 on one verification read blocks even beside a 429 on the other', () => {
    const evidence = createReadEvidence(SHELL_VERIFICATION_PATHS);
    evidence.record(get(PROFILE, 429, '2'));
    evidence.record(get(ROLES, 500));
    assert.equal(recoveryWait(evidence.blocking(), 0).retry, false);
  });
  it('two throttled verification reads wait the longer stated wait', () => {
    const evidence = createReadEvidence(SHELL_VERIFICATION_PATHS);
    evidence.record(get(PROFILE, 429, '2'));
    evidence.record(get(ROLES, 429, '5'));
    assert.deepEqual(recoveryWait(evidence.blocking(), 0), { retry: true, waitMs: 5_000 });
  });
  it('a wait above the cap is still not retried', () => {
    const evidence = createReadEvidence(SHELL_VERIFICATION_PATHS);
    evidence.record(get(ROLES, 429, '61'));
    assert.equal(recoveryWait(evidence.blocking(), 0).retry, false);
  });
  it('a wait at the full long-tier cap is honoured', () => {
    const evidence = createReadEvidence(SHELL_VERIFICATION_PATHS);
    evidence.record(get(ROLES, 429, '60'));
    assert.deepEqual(recoveryWait(evidence.blocking(), 0), { retry: true, waitMs: 60_000 });
  });
  it('reset drops the previous document or attempt evidence', () => {
    const evidence = createReadEvidence(SHELL_VERIFICATION_PATHS);
    evidence.record(get(ROLES, 429, '2'));
    evidence.reset();
    assert.equal(evidence.blocking(), null);
  });
});

describe('sign-in landing evidence', () => {
  it('429 then a later non-429 failure: no further navigation', () => {
    const evidence = createReadEvidence(SIGN_IN_LANDING_PATHS);
    evidence.record(get(STATUS, 429, '2'));
    evidence.record(get(STATUS, 500));
    assert.equal(recoveryWait(evidence.blocking(), 0).retry, false);
  });
  it('429 then a non-429 on another landing read: no further navigation', () => {
    const evidence = createReadEvidence(SIGN_IN_LANDING_PATHS);
    evidence.record(get(STATUS, 429, '2'));
    evidence.record(get(ROLES, 500));
    assert.equal(recoveryWait(evidence.blocking(), 0).retry, false);
  });
  it('earlier-attempt throttles never qualify a later attempt', () => {
    const evidence = createReadEvidence(SIGN_IN_LANDING_PATHS);
    evidence.record(get(STATUS, 429, '2'));
    evidence.reset();
    assert.equal(recoveryWait(evidence.blocking(), 1).retry, false);
  });
  it('a throttled landing read in the current attempt honours its Retry-After', () => {
    const evidence = createReadEvidence(SIGN_IN_LANDING_PATHS);
    evidence.record(get(STATUS, 429, '4'));
    evidence.record(get('/api/v1/notifications/unread-count', 500));
    assert.deepEqual(recoveryWait(evidence.blocking(), 0), { retry: true, waitMs: 4_000 });
  });
  it('never counts the login POST', () => {
    const evidence = createReadEvidence(SIGN_IN_LANDING_PATHS);
    evidence.record({ method: 'POST', path: '/api/v1/auth/web-session/login', status: 429, retryAfter: '1' });
    assert.equal(evidence.blocking(), null);
  });
});
