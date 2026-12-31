import { test } from 'node:test';
import assert from 'node:assert/strict';
import { harness, controlTests } from './test-helper.mjs';

controlTests(test, 'email');
test('email: capture exact message only in memory; fail and invalid input', async (t) => {
  const h = await harness(t, 'email');
  const message = { from: 'practice@example.invalid', to: ['founder@example.invalid'],
    subject: 'Confirm', text: 'code-1' };
  const response = await h.initiate();
  assert.deepEqual(await h.captures(), []);
  const [event] = await h.events();
  await h.dispatch([event.id]);
  assert.deepEqual(await h.captures(), [{ id: response.body.id, provider: 'email', status: 'captured', message }]);
  await h.call('/__sim/plan', { outcome: 'fail' });
  await h.initiate();
  const failed = (await h.events())[1];
  await h.dispatch([failed.id]);
  assert.equal((await h.captures())[1].status, 'failed');
  assert.equal(h.received.length, 0);
  assert.equal((await h.initiate({ to: [] })).status, 400);
  assert.equal((await h.initiate({ attachments: [{ path: 'https://example.invalid/a' }] })).status, 400);
  assert.equal((await h.initiate({}, { authorization: 'Bearer test-token-1' })).status, 401);
  const other = await harness(t, 'email');
  assert.deepEqual(await other.captures(), []);
  assert.notEqual(other.session.auth, h.session.auth);
});
