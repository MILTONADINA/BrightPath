import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { classifyCanary } from './backend-guard.ts';

describe('backend canary verdict (the seed must only write to the local stack)', () => {
  it('accepts exactly the answer only a locally wired backend can give', () => {
    const body = JSON.stringify({ error: { message: 'Account is not active. Please contact your administrator.' } });
    assert.deepEqual(classifyCanary(401, body), { local: true });
  });
  it('refuses a backend that rejects a local token (foreign SUPABASE_URL or keys)', () => {
    const verdict = classifyCanary(401, JSON.stringify({ error: { message: 'Invalid provider session' } }));
    assert.equal(verdict.local, false);
  });
  it('refuses a backend that accepts the token but cannot see the local profile (foreign DATABASE_URL)', () => {
    for (const status of [200, 403]) {
      const verdict = classifyCanary(status, '{}');
      assert.equal(verdict.local, false, String(status));
      assert.match(verdict.local ? '' : verdict.reason, /DATABASE_URL/);
    }
  });
  it('fails closed on anything else', () => {
    for (const status of [404, 429, 500, 502, 503]) assert.equal(classifyCanary(status, '').local, false, String(status));
  });
});
