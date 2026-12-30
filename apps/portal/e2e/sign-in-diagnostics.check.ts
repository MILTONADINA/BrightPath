import assert from 'node:assert/strict';
import { test } from 'node:test';
import { diagnosticBody } from './sign-in-readiness.ts';

test('sign-in diagnostics capture a completed reauth refusal body', async () => {
  const body = { success: false, data: null, error: { code: 'AUTH.REAUTH.REQUIRED', message: 'Re-authentication required' } };
  assert.deepEqual(await diagnosticBody({ json: async () => body }), body);
});

test('a cancelled response body cannot hold the signed-in fixture open', async () => {
  assert.equal(await diagnosticBody({ json: async () => { throw new Error('response cancelled'); } }), null);
});

test('headers without a completed body cannot hold the signed-in fixture open', async () => {
  const started = Date.now();
  assert.equal(await diagnosticBody({ json: () => new Promise(() => undefined) }), null);
  assert.ok(Date.now() - started >= 5_000, 'the full diagnostic body budget elapsed');
  assert.ok(Date.now() - started < 10_000, 'diagnostics finish before the fixture budget');
});
