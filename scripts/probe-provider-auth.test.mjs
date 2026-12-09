import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { test } from 'node:test';
import {
  parseProviderSettings,
  parsePasswordRefusal,
  probeProviderAuth,
} from './probe-provider-auth.mjs';

const settings = {
  disable_signup: true,
  mailer_autoconfirm: false,
  anonymous_users: false,
  external: { email: true, phone: false, google: false },
};

test('SEC-058 parser accepts the closed provider settings projection', () => {
  assert.deepEqual(parseProviderSettings(settings), {
    signupDisabled: true,
    autoconfirm: false,
    anonymousUsers: false,
  });
});
test('SEC-058 parser refuses absent, malformed and weaker settings', () => {
  for (const value of [
    null,
    [],
    {},
    ...['disable_signup', 'mailer_autoconfirm', 'anonymous_users'].map((key) => ({
      ...settings,
      [key]: !settings[key],
    })),
    { ...settings, external: { email: true, google: true } },
  ])
    assert.throws(() => parseProviderSettings(value));
});
test('SEC-058 parser counts only a provider rate refusal, not gateway or email errors', () => {
  assert.equal(parsePasswordRefusal(429, { code: 'over_request_rate_limit' }), 'throttled');
  assert.equal(parsePasswordRefusal(400, { code: 'invalid_credentials' }), 'refused');
  for (const [status, value] of [
    [200, {}],
    [401, {}],
    [429, { code: 'over_email_send_rate_limit' }],
    [503, {}],
  ])
    assert.throws(() => parsePasswordRefusal(status, value));
});

async function withProvider(throttleAt, run) {
  let count = 0;
  const received = [];
  const server = createServer(async (req, res) => {
    let body = '';
    for await (const chunk of req) body += chunk;
    received.push({ url: req.url, body });
    res.setHeader('Content-Type', 'application/json');
    if (req.url === '/auth/v1/settings') return res.end(JSON.stringify(settings));
    count += 1;
    res.statusCode = count >= throttleAt ? 429 : 400;
    res.end(
      JSON.stringify({
        code: count >= throttleAt ? 'over_request_rate_limit' : 'invalid_credentials',
      })
    );
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  try {
    const address = server.address();
    assert.equal(typeof address, 'object');
    return await run(`http://127.0.0.1:${address.port}`, received);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
}
test('SEC-058 real HTTP probe stops at the first throttle and uses only synthetic identities', async () => {
  await withProvider(31, async (origin, received) => {
    const waits = [];
    const result = await probeProviderAuth({
      origin,
      publishableKey: 'fixture-public-key',
      allowLoopback: true,
      pause: async (ms) => {
        waits.push(ms);
      },
    });
    assert.equal(result.throttleAt, 31);
    assert.equal(received.length, 32);
    assert.ok(waits.every((ms) => ms === 250));
    for (const req of received.slice(1))
      assert.match(JSON.parse(req.body).email, /^pe-probe-.*@example\.invalid$/);
  });
});
test('SEC-058 real HTTP probe fails if the bounded wrong-password budget never throttles', async () => {
  await withProvider(Infinity, async (origin, received) => {
    await assert.rejects(
      probeProviderAuth({
        origin,
        publishableKey: 'fixture-public-key',
        allowLoopback: true,
        pause: async () => {},
      }),
      /did not throttle within 32/
    );
    assert.equal(received.length, 33);
  });
});
test('SEC-058 refuses unbounded probes and remote cleartext before any I/O', async () => {
  for (const over of [
    { attempts: 100 },
    { origin: 'http://evil.example' },
    { origin: 'https://example.test/path' },
  ])
    await assert.rejects(
      probeProviderAuth({
        origin: 'https://example.test',
        publishableKey: 'fixture-public-key',
        ...over,
      }),
      /Invalid bounded probe configuration/
    );
});
