import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import { assertSameStack, classifyCanary, runCleanup } from './backend-guard.ts';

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

describe('the database and the Auth API must be one stack', () => {
  it('passes only when a user created through the API is visible in the database', () => {
    assert.doesNotThrow(() => assertSameStack(true));
    assert.throws(() => assertSameStack(false), /not the same local stack/);
  });
});

describe('canary cleanup is guarded step by step', () => {
  it('still runs the Auth user delete when the profile delete throws, and reports both', async () => {
    const ran: string[] = [];
    await assert.rejects(
      runCleanup([
        { label: 'profile delete', run: () => { ran.push('profile'); throw new Error('db down'); } },
        { label: 'auth user delete', run: async () => { ran.push('auth'); throw new Error('HTTP 500'); } },
      ]),
      /profile delete: db down; auth user delete: HTTP 500/,
    );
    assert.deepEqual(ran, ['profile', 'auth']);
  });
  it('is silent when every step succeeds', async () => {
    const ran: string[] = [];
    await runCleanup([{ label: 'a', run: () => ran.push('a') }, { label: 'b', run: async () => ran.push('b') }]);
    assert.deepEqual(ran, ['a', 'b']);
  });
});

describe('the canary profile SQL comes from the tenant-scope builders', () => {
  it('backend-guard.ts has no inline profile insert or delete', () => {
    const source = readFileSync(new URL('./backend-guard.ts', import.meta.url), 'utf8');
    assert.doesNotMatch(source, /insert into profiles|delete from profiles/);
  });
});
