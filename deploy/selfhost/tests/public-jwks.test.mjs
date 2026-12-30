// INV-SEC-026/104/146, INV-VERIFY-086: real provider, public production proxy and built verifier.
import assert from 'node:assert/strict';
import { createHmac, randomBytes } from 'node:crypto';
import { after, before, test } from 'node:test';
import { createStack } from './public-jwks-stack.mjs';

let stack;
before(async () => {
  stack = await createStack();
  await stack.start();
});
after(() => stack?.cleanup());
const path = '/auth/v1/.well-known/jwks.json';
function publicKeys(response) {
  assert.equal(response.status, 200, 'public-proxy JWKS GET without a client-address header');
  const keys = JSON.parse(response.text).keys;
  assert.equal(keys.length, 1);
  assert.equal(keys[0].alg, 'ES256');
  assert.equal(keys[0].kty, 'EC');
  assert.equal(keys[0].crv, 'P-256');
  assert.ok(
    keys.every(
      (key) =>
        typeof key.kid === 'string' &&
        !['d', 'k', 'p', 'q', 'dp', 'dq', 'qi', 'oth'].some((field) => field in key)
    )
  );
  assert.equal(response.headers['access-control-allow-origin'], undefined);
  assert.equal(response.headers['access-control-allow-credentials'], undefined);
}

test('P5b exact public JWKS GET needs no credential or forged client-address header', async () => {
  publicKeys(await stack.publicRequest(path));
  console.log(
    'P5B_HTTP GET /auth/v1/.well-known/jwks.json status=200 edge_header=absent asymmetric_public_only=true'
  );
});

test('P5b every other Auth read/write still requires an edge client address', async () => {
  for (const route of [
    'settings',
    'user',
    'health',
    'token',
    'recover',
    'admin/users',
    'factors',
  ]) {
    for (const method of ['GET', 'POST']) {
      for (const headers of [
        {},
        { 'CF-Connecting-IP': 'not-an-ip' },
        { 'X-BP-Client-IP': '192.0.2.1' },
      ]) {
        const response = await stack.publicRequest(`/auth/v1/${route}`, { method, headers });
        assert.equal(response.status, 403, `${method} ${route}`);
        assert.equal(response.text, 'client address required');
      }
    }
  }
  console.log('P5B_BOUNDARY other_auth_without_edge_address=403 spoofed_limiter_header=403');
});

test('P5b foreign and null Origins are refused before the public-key exception', async () => {
  for (const origin of ['https://foreign.example.test', 'null', `${stack.origin}.evil`]) {
    for (const headers of [
      { Origin: origin },
      { Origin: origin, 'CF-Connecting-IP': '192.0.2.1' },
    ]) {
      const response = await stack.publicRequest(path, { headers });
      assert.equal(response.status, 404);
      assert.equal(response.text, 'Not found');
      assert.equal(response.headers['access-control-allow-origin'], undefined);
      assert.equal(response.headers['access-control-allow-credentials'], undefined);
    }
  }
  publicKeys(await stack.publicRequest(path, { headers: { Origin: stack.origin } }));
  console.log('P5B_BOUNDARY public_jwks_foreign_origin=404 null_origin=404 exact_origin=200');
});

test('P5b unused ceremonies refuse and native recovery is opaque', async () => {
  for (const route of [
    'admin/users',
    'admin/users/example/factors',
    'factors',
    'factors/example/challenge',
    'factors/example/verify',
    'recover',
    'otp',
    'verify',
  ]) {
    for (const method of ['GET', 'POST', 'PUT', 'DELETE']) {
      const response = await stack.publicRequest(`/auth/v1/${route}`, {
        method,
        headers: { 'CF-Connecting-IP': '192.0.2.1' },
      });
      const recovery = method === 'POST' && route === 'recover';
      assert.equal(response.status, recovery ? 200 : 404, `${method} ${route}`);
      assert.equal(response.text, recovery ? '{"message":"If the account exists, recovery instructions will be sent."}' : 'Not found');
      assert.equal(response.headers['www-authenticate'], undefined);
    }
  }
  console.log('P5B_BOUNDARY admin=404 factors=404 recovery_post=200_opaque');
});

test('P5b exact path/method excludes suffixes and case variants; query is the same public read', async () => {
  for (const route of [`${path}/`, '/auth/v1/.well-known/JWKS.json', `${path}.extra`]) {
    assert.equal((await stack.publicRequest(route)).status, 403, route);
    assert.equal(
      (await stack.publicRequest(route, { headers: { 'CF-Connecting-IP': '192.0.2.1' } })).status,
      404,
      route
    );
  }
  for (const method of ['HEAD', 'POST', 'OPTIONS']) {
    assert.equal((await stack.publicRequest(path, { method })).status, 403);
    assert.equal(
      (await stack.publicRequest(path, { method, headers: { 'CF-Connecting-IP': '192.0.2.1' } }))
        .status,
      404
    );
  }
  publicKeys(await stack.publicRequest(`${path}?x=1`));
  console.log(
    'P5B_BOUNDARY trailing_slash=403 case_variant=403 suffix=403 non_GET=403 query_x_1=200'
  );
});

test('P5b real ES256 session passes built backend verifier through public issuer; HS256 still refuses', async () => {
  const applicationTables = stack
    .dc(
      'application-schema-readonly',
      'exec',
      '-T',
      'db',
      'psql',
      '-XAt',
      '-U',
      'supabase_admin',
      '-d',
      'postgres',
      '-c',
      "SELECT count(*) FROM information_schema.tables WHERE table_schema IN ('public','app_private') AND table_type='BASE TABLE'"
    )
    .trim();
  assert.equal(applicationTables, '0', 'proof must start with an empty application schema');
  console.log(
    `P5B_JOURNEY prerequisite_application_tables=${applicationTables} operator_login=NOT_RUN post_login_requests=NOT_RUN`
  );
  const gateway = `http://${stack.dc('gateway-port', 'port', 'api-gw', '8000').trim()}`;
  const headers = {
    apikey: stack.values.SERVICE_ROLE_KEY,
    Authorization: `Bearer ${stack.values.SERVICE_ROLE_KEY}`,
    'Content-Type': 'application/json',
    'X-BP-Client-IP': '192.0.2.1',
  };
  const account = {
    email: 'p5b.synthetic@example.test',
    password: randomBytes(24).toString('base64url'),
    email_confirm: true,
  };
  const created = await fetch(`${gateway}/auth/v1/admin/users`, {
    method: 'POST',
    headers,
    body: JSON.stringify(account),
  });
  assert.equal(created.status, 200);
  const { id } = await created.json();
  assert.equal(typeof id, 'string');
  const readback = await fetch(`${gateway}/auth/v1/admin/users/${id}`, { headers });
  assert.equal(readback.status, 200);
  assert.equal((await readback.json()).id === id, true);
  console.log('P5B_PROVIDER synthetic_account_create=200 readback=200');
  const signedIn = await fetch(`${gateway}/auth/v1/token?grant_type=password`, {
    method: 'POST',
    headers: { ...headers, apikey: stack.values.ANON_KEY },
    body: JSON.stringify({ email: account.email, password: account.password }),
  });
  assert.equal(signedIn.status, 200);
  const credentials = await signedIn.json();
  assert.equal(
    JSON.parse(Buffer.from(credentials.access_token.split('.')[0], 'base64url')).alg,
    'ES256'
  );
  console.log('P5B_PROVIDER password=200 algorithm=ES256');
  const head = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url');
  const message = `${head}.${credentials.access_token.split('.')[1]}`;
  const legacy = `${message}.${createHmac('sha256', stack.values.JWT_SECRET).update(message).digest('base64url')}`;
  const verifier = `
    const assert = require('node:assert/strict');
    let input = '';
    process.stdin.on('data', chunk => input += chunk);
    process.stdin.on('end', async () => {
      assert.equal(process.env.NODE_ENV, 'production');
      assert.equal(process.env.AUTH_JWKS_VALIDATION, 'enforce');
      const { sessions, sharedSecret } = JSON.parse(input);
      // SEC-099: refusal must survive even an accidentally supplied legacy root.
      process.env.SUPABASE_JWT_SECRET = sharedSecret;
      const v = require('./dist/auth/supabase-token-verification.helper');
      console.log('SEC099_RUNTIME NODE_ENV=production AUTH_JWKS_VALIDATION=enforce legacy_root_supplied=true');
      for (const [name, token] of Object.entries(sessions)) {
        for (const [surface, verify] of [
          ['P5B_VERIFIER', v.verifyBffProviderToken],
          ['SEC099_BEARER', v.verifySupabaseToken],
        ]) {
          try {
            await verify(token, v.supabaseTokenSettings());
            console.log(surface + ' ' + name + ' status=200');
          } catch (error) {
            console.log(surface + ' ' + name + ' status=' + error.getStatus());
          }
        }
      }
    });
  `;
  // One-shot compiled backend module with normal production settings, no mocked fetch or private JWKS URL.
  const result = stack.dcInput(
    'verifier',
    JSON.stringify({
      sessions: { asymmetric: credentials.access_token, legacy },
      sharedSecret: stack.values.JWT_SECRET,
    }),
    'run',
    '--rm',
    '--no-deps',
    '-T',
    'backend',
    'node',
    '-e',
    verifier
  );
  assert.ok(result.includes('P5B_VERIFIER asymmetric status=200'));
  assert.ok(result.includes('P5B_VERIFIER legacy status=401'));
  assert.ok(result.includes('SEC099_BEARER asymmetric status=200'));
  assert.ok(result.includes('SEC099_BEARER legacy status=401'));
  console.log(result.trim());
});
