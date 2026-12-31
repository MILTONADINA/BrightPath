import { test } from 'node:test';
import assert from 'node:assert/strict';
import { harness, controlTests } from './test-helper.mjs';

controlTests(test, 'sms');
test('sms: exact multi-recipient form, failure and no delivery network', async (t) => {
  const h = await harness(t, 'sms');
  const form = { username: 'practice', to: '+254700000001,+254700000002', message: 'Practice message', bulkSMSMode: '1' };
  const response = await fetch(`${h.sim.url}/version1/messaging`, {
    method: 'POST', headers: { apikey: h.session.auth }, body: new URLSearchParams(form),
  });
  assert.equal(response.status, 201);
  const body = await response.json();
  assert.deepEqual(body.SMSMessageData.Recipients.map((r) => [r.number, r.statusCode]),
    [['+254700000001', 101], ['+254700000002', 101]]);
  const [event] = await h.events();
  await h.dispatch([event.id]);
  assert.deepEqual((await h.captures())[0].message, form);
  assert.deepEqual((await h.captures())[0].recipients, body.SMSMessageData.Recipients);
  await h.call('/__sim/plan', { outcome: 'fail' });
  const failed = await h.initiate();
  assert.equal(failed.body.SMSMessageData.Recipients[0].status, 'Failed');
  assert.equal(failed.body.SMSMessageData.Recipients[0].statusCode, 500);
  await h.dispatch([(await h.events())[1].id]);
  assert.equal((await h.captures())[1].status, 'failed');
  assert.equal(h.received.length, 0);
  assert.equal((await h.initiate({ to: 'invalid' })).status, 400);
  assert.equal((await h.initiate({}, { apikey: 'test-key-1' })).status, 401);
});
