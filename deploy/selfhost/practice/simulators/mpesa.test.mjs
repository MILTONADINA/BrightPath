import { test } from 'node:test';
import assert from 'node:assert/strict';
import { harness, controlTests } from './test-helper.mjs';

controlTests(test, 'mpesa');
test('mpesa: STK acknowledgment is not settlement; exact callback and query', async (t) => {
  const h = await harness(t, 'mpesa');
  const response = await h.initiate();
  assert.equal(response.body.ResponseCode, '0');
  assert.equal(h.received.length, 0);
  const Timestamp = '20261222030000';
  const Password = Buffer.from(`174379${h.session.passkey}${Timestamp}`).toString('base64');
  const query = { BusinessShortCode: '174379', Timestamp, Password, CheckoutRequestID: response.body.CheckoutRequestID };
  const path = '/mpesa/stkpushquery/v1/query';
  assert.notEqual((await h.call(path, query)).body.ResultCode, '0');
  const [event] = await h.events();
  await h.dispatch([event.id]);
  assert.equal(h.received[0].headers['stripe-signature'], undefined);
  const callback = h.received[0].body.Body.stkCallback;
  assert.equal(callback.MerchantRequestID, response.body.MerchantRequestID);
  assert.equal(callback.CheckoutRequestID, response.body.CheckoutRequestID);
  assert.equal(callback.ResultCode, 0);
  const metadata = Object.fromEntries(callback.CallbackMetadata.Item.map((i) => [i.Name, i.Value]));
  assert.deepEqual(metadata, { Amount: 7500, MpesaReceiptNumber: metadata.MpesaReceiptNumber,
    TransactionDate: Number(new Date(h.session.now).toISOString().replace(/\D/g, '').slice(0, 14)), PhoneNumber: 254700000001 });
  assert.ok(metadata.MpesaReceiptNumber.startsWith('practice_'));
  assert.equal((await h.call(path, query)).body.ResultCode, '0');
  assert.equal((await h.call(path, { ...query, Password: 'test-password-1' })).status, 401);
  assert.equal((await h.call(path, { ...query, CheckoutRequestID: 'missing' })).status, 404);
  await h.call('/__sim/advance', { ms: 3599000 });
  assert.equal((await h.call(path, query)).status, 401);
});
test('mpesa: cancellation omits success metadata; invalid requests refuse', async (t) => {
  const h = await harness(t, 'mpesa');
  await h.call('/__sim/plan', { outcome: 'fail' });
  assert.equal((await h.initiate()).status, 200);
  const [event] = await h.events();
  await h.dispatch([event.id]);
  const callback = h.received[0].body.Body.stkCallback;
  assert.equal(callback.ResultCode, 1032);
  assert.equal(Object.hasOwn(callback, 'CallbackMetadata'), false);
  assert.equal((await h.initiate({ Amount: 1.5 })).status, 400);
  assert.equal((await h.initiate({ CallBackURL: 'https://example.invalid/callback' })).status, 400);
  assert.equal((await h.initiate({ Password: 'test-password-1' })).status, 401);
  assert.equal((await h.call('/oauth/v1/generate?grant_type=client_credentials')).status, 401);
});
