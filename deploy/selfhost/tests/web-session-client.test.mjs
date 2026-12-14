import assert from 'node:assert/strict';
import http from 'node:http';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { test } from 'node:test';
import { webSessionClient } from '../seed/web-session-client.mjs';

const prefix = '/api/v1/auth/web-session';
const seed = readFileSync(new URL('../seed/e2e-principals.mjs', import.meta.url), 'utf8');

// Exercise the actual seed functions without running database/credential-file setup.
function seedFunctions(request) {
  const start = seed.indexOf('async function signIn(');
  const end = seed.indexOf('// ---- school role grants', start);
  assert.ok(start >= 0 && end > start, 'seed auth function boundaries exist');
  const source = seed.slice(start, end);
  return vm.runInNewContext(`${source}; ({ signIn, enrolTotp, elevate })`, {
    webSessionClient, request, sameOrigin: { Origin: 'https://local.example.test' }, COOKIE: '__Host-bp_session',
    expectStatus: (r, expected, step) => assert.equal(r.status, expected, step),
    fail: (message) => { throw new Error(message); },
    randomUUID: () => 'fixture-intent', URL, base32: () => Buffer.from('fixture'),
    currentStep: () => 1, nextStep: async (step) => step + 1, totp: () => '123456',
  });
}

async function fakeContract(t, { inlineProof = false, statusFails = false } = {}) {
  let generation = 0;
  const rejected = [];
  const cookie = () => `__Host-bp_session=fixture-${generation}`;
  const proof = () => `proof-${generation}`;
  const server = http.createServer((req, res) => {
    const path = req.url.slice(prefix.length);
    const send = (status, data, rotate = false) => {
      if (rotate) {
        generation += 1;
        res.setHeader('Set-Cookie', [`unrelated=ignored; Path=/`, `${cookie()}; Path=/; HttpOnly; Secure`]);
        if (inlineProof) data.csrfToken = proof();
      }
      res.writeHead(status, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ data }));
    };
    if (path === '/login') {
      generation += 1;
      res.setHeader('Set-Cookie', `${cookie()}; Path=/; Secure; HttpOnly`);
      return send(200, { csrfToken: proof() });
    }
    if (req.headers.cookie !== cookie()) {
      rejected.push('old-cookie');
      return send(401, { code: 'AUTH.SESSION.REQUIRED' });
    }
    if (req.method !== 'GET' && req.headers['x-bp-csrf'] !== proof()) {
      rejected.push('old-proof');
      return send(403, { code: 'FORBIDDEN' });
    }
    if (path === '/status') return send(statusFails ? 503 : 200, statusFails ? {} : { csrfToken: proof() });
    if (path === '/mfa/enroll') return send(200, { factor_ref: 'factor', otpauth_uri: 'otpauth://totp/local?secret=TEST' }, true);
    if (path === '/mfa/verify') return send(200, { status: 'ACTIVATED', sessions_revoked: false }, true);
    if (path === '/mfa/challenge') return send(200, { status: 'VERIFIED' }, true);
    if (path === '/elevate') return send(200, { purpose: 'ROLE_GRANT' }, true);
    if (path === '/refresh') return send(200, { csrfToken: `proof-${generation + 1}` }, true);
    return send(404, {});
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  t.after(() => new Promise((resolve) => server.close(resolve)));
  const transport = (method, path, { headers = {}, body } = {}) => new Promise((resolve, reject) => {
    const req = http.request({ host: '127.0.0.1', port: server.address().port, method, path, headers }, (res) => {
      const chunks = [];
      res.on('data', (c) => chunks.push(c));
      res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, json: JSON.parse(Buffer.concat(chunks)) }));
    });
    req.on('error', reject);
    req.end(body === undefined ? undefined : JSON.stringify(body));
  });
  return { transport, rejected };
}

test('actual seed enrol/verify/challenge/elevate completes when previous handles are refused', async (t) => {
  const { transport, rejected } = await fakeContract(t);
  const { signIn, enrolTotp, elevate } = seedFunctions(transport);
  const session = await signIn('synthetic@example.org', 'fixture-password');
  const old = { cookie: session.cookie, csrf: session.csrf };
  assert.equal(await enrolTotp(session, 'fixture-password'), 'TEST');
  await elevate(session, 'ROLE_GRANT', 'fixture-password');
  assert.equal((await session.request('POST', `${prefix}/refresh`)).status, 200);
  assert.equal((await session.request('POST', `${prefix}/mfa/challenge`)).status, 200);
  assert.equal(rejected.length, 0);
  assert.equal((await transport('GET', `${prefix}/status`, { headers: { Cookie: old.cookie } })).status, 401);
  assert.equal((await transport('POST', `${prefix}/mfa/challenge`, {
    headers: { Cookie: session.cookie, 'x-bp-csrf': old.csrf },
  })).status, 403);
});

test('inline cookie and proof rotations are adopted without a status dependency', async (t) => {
  const { transport, rejected } = await fakeContract(t, { inlineProof: true, statusFails: true });
  const session = webSessionClient(transport);
  for (const path of ['/login', '/mfa/enroll', '/mfa/verify', '/mfa/challenge', '/elevate', '/refresh']) {
    assert.equal((await session.request('POST', prefix + path)).status, 200);
  }
  assert.equal(rejected.length, 0);
});

test('a failed rotated status read clears the old proof and fails closed without retrying the ceremony', async (t) => {
  const { transport } = await fakeContract(t, { statusFails: true });
  const session = webSessionClient(transport);
  await session.request('POST', `${prefix}/login`);
  await assert.rejects(session.request('POST', `${prefix}/mfa/verify`), /rotated session status answered 503/);
  assert.equal(session.csrf, '');
});

test('cookie deletion clears session custody without probing a revoked session', async () => {
  let calls = 0;
  const session = webSessionClient(async () => {
    calls += 1;
    return { status: 204, headers: { 'set-cookie': ['__Host-bp_session=; Path=/; Max-Age=0; Secure; HttpOnly'] } };
  }, {}, { cookie: '__Host-bp_session=before', csrf: 'before' });
  await session.request('POST', `${prefix}/logout`);
  assert.equal(session.cookie, '');
  assert.equal(session.csrf, '');
  assert.equal(calls, 1);
});

test('proof-only responses update the next write and independent principals never share custody', async () => {
  const seen = [];
  const first = webSessionClient(async (_method, _path, options) => {
    seen.push(options.headers['x-bp-csrf']);
    return { status: 200, json: { data: { csrfToken: 'after' } } };
  }, {}, { cookie: '__Host-bp_session=first', csrf: 'before' });
  const second = webSessionClient(async () => ({ status: 200 }), {}, { cookie: '__Host-bp_session=second', csrf: 'second' });
  await first.request('POST', '/business');
  await first.request('POST', '/business');
  assert.deepEqual(seen, ['before', 'after']);
  assert.equal(second.csrf, 'second');
});
