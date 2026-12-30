import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createSignInEvidence, LOGIN_PATH } from './sign-in-evidence.ts';
import { recoveryWait } from './throttle-pacing.ts';

const STATUS = '/api/v1/auth/web-session/status';
const get = (path: string, status: number, retryAfter: string | null = null) => ({ method: 'GET', path, status, retryAfter });
const login = (status: number) => ({ method: 'POST', path: LOGIN_PATH, status, retryAfter: null });
const req = () => ({});

/** INV-SEC-197: a sign-in landing recovery needs the login POST to have succeeded and the 429 to follow the submission. */
describe('sign-in landing recovery evidence', () => {
  it('initial GET 429, then login POST 500: no recovery navigation', () => {
    const evidence = createSignInEvidence();
    const early = req();
    evidence.issued(early); // unarmed: before the submission
    evidence.begin();
    evidence.record(early, get(STATUS, 429, '2'));
    const post = req();
    evidence.issued(post);
    evidence.record(post, login(500));
    assert.equal(evidence.blocking(), null);
    assert.equal(recoveryWait(evidence.blocking(), 0).retry, false);
  });
  it('login POST 2xx then landing GET 429 within the cap: one recovery', () => {
    const evidence = createSignInEvidence();
    evidence.begin();
    const post = req();
    const read = req();
    evidence.issued(post);
    evidence.record(post, login(200));
    evidence.issued(read);
    evidence.record(read, get(STATUS, 429, '3'));
    assert.deepEqual(recoveryWait(evidence.blocking(), 0), { retry: true, waitMs: 3_000 });
  });
  it('login POST 2xx then landing GET 500: no recovery', () => {
    const evidence = createSignInEvidence();
    evidence.begin();
    const post = req();
    const read = req();
    evidence.issued(post);
    evidence.record(post, login(200));
    evidence.issued(read);
    evidence.record(read, get(STATUS, 500));
    assert.equal(recoveryWait(evidence.blocking(), 0).retry, false);
  });
  it('a 429 answered to a request issued before the submission never counts, even after a 2xx login', () => {
    const evidence = createSignInEvidence();
    const early = req();
    evidence.issued(early);
    evidence.begin();
    const post = req();
    evidence.issued(post);
    evidence.record(post, login(200));
    evidence.record(early, get(STATUS, 429, '2'));
    assert.equal(evidence.blocking(), null);
  });
  it('nothing counts before begin()', () => {
    const evidence = createSignInEvidence();
    const read = req();
    evidence.issued(read);
    evidence.record(read, login(200));
    evidence.record(read, get(STATUS, 429, '2'));
    evidence.begin();
    assert.equal(evidence.blocking(), null);
  });
  it('an unobserved login POST allows no recovery', () => {
    const evidence = createSignInEvidence();
    evidence.begin();
    const read = req();
    evidence.issued(read);
    evidence.record(read, get(STATUS, 429, '2'));
    assert.equal(recoveryWait(evidence.blocking(), 0).retry, false);
  });
  it('a 429 above the cap after a 2xx login is still not retried', () => {
    const evidence = createSignInEvidence();
    evidence.begin();
    const post = req();
    const read = req();
    evidence.issued(post);
    evidence.record(post, login(204));
    evidence.issued(read);
    evidence.record(read, get(STATUS, 429, '61'));
    assert.equal(recoveryWait(evidence.blocking(), 0).retry, false);
  });
  it('beginAttempt drops earlier reads and in-flight older requests but keeps the login verdict', () => {
    const evidence = createSignInEvidence();
    evidence.begin();
    const post = req();
    const old = req();
    evidence.issued(post);
    evidence.record(post, login(200));
    evidence.issued(old);
    evidence.record(old, get(STATUS, 429, '2'));
    evidence.beginAttempt();
    assert.equal(evidence.blocking(), null);
    evidence.record(old, get(STATUS, 429, '2'));
    assert.equal(evidence.blocking(), null);
    const fresh = req();
    evidence.issued(fresh);
    evidence.record(fresh, get(STATUS, 429, '2'));
    assert.equal(recoveryWait(evidence.blocking(), 1).retry, true);
  });
  it('a second begin() forgets a previous login verdict', () => {
    const evidence = createSignInEvidence();
    evidence.begin();
    const post = req();
    evidence.issued(post);
    evidence.record(post, login(200));
    evidence.begin();
    const read = req();
    evidence.issued(read);
    evidence.record(read, get(STATUS, 429, '2'));
    assert.equal(evidence.blocking(), null);
  });
});
