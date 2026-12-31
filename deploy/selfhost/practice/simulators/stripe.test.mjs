import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { harness, controlTests } from './test-helper.mjs';

controlTests(test, 'stripe');
test('stripe: exact creation, idempotency, confirmation and signed raw bytes', async (t) => {
  const h = await harness(t, 'stripe');
  const key = 'idem-0001';
  const headers = { 'idempotency-key': key };
  const response = await h.initiate({ confirm: false }, headers);
  assert.equal(response.status, 200);
  assert.equal(response.body.status, 'requires_confirmation');
  assert.deepEqual(await h.initiate({ confirm: false }, headers), response);
  assert.equal((await h.initiate({ amount: 9000, confirm: false }, headers)).status, 409);
  assert.equal((await h.events()).length, 0);
  const confirmation = await h.call(`/v1/payment_intents/${response.body.id}/confirm`, {});
  assert.equal(confirmation.body.status, 'processing');
  const [event] = await h.events();
  await h.dispatch([event.id]);
  const delivered = h.received[0];
  assert.equal(delivered.body.id, event.body.id);
  assert.equal(delivered.body.type, 'payment_intent.succeeded');
  assert.equal(delivered.body.livemode, false);
  assert.deepEqual(delivered.body.data.object.metadata, { quote: 'quote-1' });
  assert.equal(delivered.body.data.object.amount, 7500);
  assert.equal(delivered.body.data.object.amount_received, 7500);
  assert.equal(delivered.body.data.object.currency, 'kes');
  const header = delivered.headers['stripe-signature'];
  const [timestamp, mac] = header.split(',');
  assert.equal(timestamp, `t=${Math.floor(h.session.now / 1000)}`);
  const expected = createHmac('sha256', h.session.signingSecret)
    .update(`${timestamp.slice(2)}.${delivered.raw}`).digest('hex');
  assert.equal(mac, `v1=${expected}`);
  assert.notEqual(createHmac('sha256', h.session.signingSecret)
    .update(`${timestamp.slice(2)}.${delivered.raw} `).digest('hex'), expected);
  assert.equal((await h.call(`/v1/payment_intents/${response.body.id}`)).body.status, 'succeeded');
  assert.equal((await h.call(`/v1/payment_intents/${response.body.id}/confirm`, {})).status, 409);
});
test('stripe: form encoding, decline and cached initiation error', async (t) => {
  const h = await harness(t, 'stripe');
  const form = await fetch(`${h.sim.url}/v1/payment_intents`, {
    method: 'POST', headers: { authorization: `Bearer ${h.session.auth}` },
    body: new URLSearchParams({ amount: '100', currency: 'usd' }),
  });
  assert.equal(form.status, 200);
  assert.equal((await form.json()).amount, 100);
  await h.call('/__sim/plan', { outcome: 'fail' });
  const response = await h.initiate();
  const [event] = await h.events();
  await h.dispatch([event.id]);
  assert.equal(h.received[0].body.type, 'payment_intent.payment_failed');
  assert.equal(h.received[0].body.data.object.last_payment_error.code, 'card_declined');
  assert.equal(h.received[0].body.data.object.amount_received, 0);
  assert.equal((await h.call(`/v1/payment_intents/${response.body.id}`)).body.status, 'requires_payment_method');
  await h.call('/__sim/plan', { reject: true });
  const key = 'idem-0002';
  const failed = await h.initiate({}, { 'idempotency-key': key });
  assert.equal(failed.status, 503);
  assert.deepEqual(await h.initiate({}, { 'idempotency-key': key }), failed);
  assert.equal((await h.initiate({ amount: -1 })).status, 400);
  assert.equal((await h.initiate({}, { authorization: 'Bearer test-token-1' })).status, 401);
});
test('stripe: old callback replay cannot regress state; failed idempotency cache is bounded', async (t) => {
  const h = await harness(t, 'stripe');
  await h.call('/__sim/plan', { outcome: 'fail', duplicates: 1 });
  const response = await h.initiate();
  const [old] = await h.events();
  await h.dispatch([old.id]);
  await h.call(`/v1/payment_intents/${response.body.id}/confirm`, {});
  const current = (await h.events())[1];
  await h.dispatch([current.id]);
  await h.dispatch([old.id]);
  assert.equal(h.received[2].body.type, 'payment_intent.payment_failed');
  assert.equal((await h.call(`/v1/payment_intents/${response.body.id}`)).body.status, 'succeeded');
  const bounded = await harness(t, 'stripe', { limit: 1 });
  await bounded.call('/__sim/plan', { reject: true });
  const key = 'idem-0003';
  const failed = await bounded.initiate({}, { 'idempotency-key': key });
  assert.equal(failed.status, 503);
  assert.equal((await bounded.initiate({}, { 'idempotency-key': 'idem-0004' })).status, 429);
  assert.deepEqual(await bounded.initiate({}, { 'idempotency-key': key }), failed);
});
