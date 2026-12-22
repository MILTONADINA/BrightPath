import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { startProvider } from './server.mjs';
import { MARKER } from './runtime.mjs';

export async function harness(t, provider, options = {}) {
  const received = [];
  let responseStatus = 200;
  const receiver = createServer(async (req, res) => {
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    const raw = Buffer.concat(chunks).toString();
    received.push({ raw, body: JSON.parse(raw), headers: req.headers, path: req.url });
    if (responseStatus === 302) res.setHeader('location', `http://127.0.0.1:${receiver.address().port}/redirected`);
    res.writeHead(responseStatus); res.end();
  });
  await new Promise((resolve) => receiver.listen(0, '127.0.0.1', resolve));
  t.after(() => new Promise((resolve) => { receiver.close(resolve); receiver.closeIdleConnections(); }));
  const callbackUrl = `http://127.0.0.1:${receiver.address().port}/callback`;
  const sim = await startProvider(provider, { marker: MARKER, callbackUrl, ...options });
  t.after(() => sim.close());
  const session = await (await fetch(`${sim.url}/__sim/session`)).json();
  async function call(path, body, extra = {}) {
    const response = await fetch(`${sim.url}${path}`, {
      method: body === undefined ? 'GET' : 'POST',
      headers: { authorization: `Bearer ${session.auth}`, 'content-type': 'application/json', ...extra },
      body: body === undefined ? undefined : JSON.stringify(body), redirect: 'error',
    });
    return { status: response.status, body: await response.json() };
  }
  const events = async () => (await call('/__sim/events')).body.events;
  const dispatch = (ids) => call('/__sim/dispatch', { ids });
  async function initiate(body = {}, headers = {}) {
    if (provider === 'stripe') return call('/v1/payment_intents', {
      amount: 7500, currency: 'kes', confirm: true, 'metadata[quote]': 'quote-1', ...body,
    }, headers);
    if (provider === 'mpesa') {
      const basic = Buffer.from(`practice:${session.basic}`).toString('base64');
      const auth = await call('/oauth/v1/generate?grant_type=client_credentials', undefined,
        { authorization: `Basic ${basic}` });
      assert.equal(auth.status, 200);
      assert.equal(auth.body.access_token, session.auth);
      const Timestamp = '20261222030000';
      const Password = Buffer.from(`174379${session.passkey}${Timestamp}`).toString('base64');
      return call('/mpesa/stkpush/v1/processrequest', {
        BusinessShortCode: '174379', Timestamp, Password, TransactionType: 'CustomerPayBillOnline',
        Amount: 7500, PartyA: '254700000001', PartyB: '174379', PhoneNumber: '254700000001',
        CallBackURL: callbackUrl, AccountReference: 'quote1', TransactionDesc: 'Subscription', ...body,
      }, headers);
    }
    if (provider === 'email') return call('/emails', {
      from: 'practice@example.invalid', to: ['founder@example.invalid'], subject: 'Confirm', text: 'code-1', ...body,
    }, headers);
    return call('/version1/messaging', {
      username: 'practice', to: '+254700000001', message: 'Practice message', ...body,
    }, { apikey: session.auth, ...headers });
  }
  return { sim, session, call, events, dispatch, initiate, received, callbackUrl,
    setResponse: (status) => { responseStatus = status; },
    captures: async () => (await call('/__sim/captures')).body.captures,
  };
}

export function controlTests(test, provider) {
  const isSink = ['email', 'sms'].includes(provider);
  test(`${provider}: late duplicate and out-of-order delivery`, async (t) => {
    const h = await harness(t, provider);
    assert.equal((await h.call('/__sim/plan', { delayMs: 5000, duplicates: 1 })).status, 200);
    assert.ok((await h.initiate()).status < 300);
    assert.ok((await h.initiate()).status < 300);
    const [first, second] = await h.events();
    assert.equal((await h.dispatch([first.id])).body.results.length, 0);
    await h.call('/__sim/advance', { ms: 5000 });
    const batch = (await h.dispatch([second.id, first.id])).body.results;
    assert.deepEqual(batch.map((r) => r.id), [second.id, first.id]);
    assert.equal(batch[0].delivered, true);
    assert.equal(batch[1].delivered, false);
    assert.equal((await h.dispatch([first.id])).body.results[0].delivered, true);
    const arrivals = isSink ? await h.captures() : h.received.map((r) => r.body);
    assert.deepEqual(arrivals, [second.body, first.body, first.body]);
    assert.equal((await h.dispatch([first.id])).body.results.length, 0);
  });
  test(`${provider}: initiation refusal and consumer retry`, async (t) => {
    const h = await harness(t, provider);
    await h.call('/__sim/plan', { reject: true });
    assert.equal((await h.initiate()).status, 503);
    assert.equal((await h.events()).length, 0);
    assert.ok((await h.initiate()).status < 300);
    const [event] = await h.events();
    if (isSink) {
      await h.dispatch([event.id]);
      assert.equal((await h.captures()).length, 1);
    } else {
      h.setResponse(500);
      assert.equal((await h.dispatch([event.id])).body.results[0].status, 500);
      assert.equal((await h.dispatch([event.id])).body.results.length, 0);
      await h.call('/__sim/advance', { ms: 1000 });
      h.setResponse(200);
      assert.equal((await h.dispatch([event.id])).body.results[0].status, 200);
      assert.equal(h.received.length, 2);
      assert.equal(h.received[0].raw, h.received[1].raw);
      if (provider === 'stripe') {
        assert.notEqual(h.received[0].headers['stripe-signature'], h.received[1].headers['stripe-signature']);
        assert.ok(h.received[1].headers['stripe-signature'].startsWith(`t=${Math.floor(h.session.now / 1000) + 1},`));
      }
    }
  });
}
