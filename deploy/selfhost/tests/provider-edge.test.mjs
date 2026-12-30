// INV-SEC-146 / SEC-058..065. Real Caddy HTTP boundary plus parsed compose/Envoy contracts.
import { mkdtempSync } from '../../../scripts/test-temp-root.mjs';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { resolve, join } from 'node:path';
import { after, before, test } from 'node:test';

const root = resolve('deploy/selfhost');
const backendRequire = createRequire(resolve('backend/package.json'));
const yaml = createRequire(backendRequire.resolve('@nestjs/swagger'))('js-yaml');
const docker = (...args) =>
  execFileSync('docker', args, {
    encoding: 'utf8',
    timeout: 60000,
    stdio: ['ignore', 'pipe', 'pipe'],
  }).trim();
function compose() {
  return JSON.parse(
    execFileSync(
      'docker',
      [
        'compose',
        '-f',
        join(root, 'docker-compose.yml'),
        '--env-file',
        '/dev/null',
        'config',
        '--format',
        'json',
      ],
      {
        encoding: 'utf8',
        timeout: 60000,
        env: { PATH: process.env.PATH, HOME: process.env.HOME, TMPDIR: process.env.TMPDIR },
      }
    )
  );
}
const auth = () => compose().services.auth.environment;
const lds = () =>
  yaml.load(readFileSync(join(root, 'volumes/api/envoy/lds.template.yaml'), 'utf8'));
const host = () =>
  lds().resources[0].filter_chains[0].filters[0].typed_config.route_config.virtual_hosts[0];

test('SEC-058/065 parsed provider config pins abuse limits, closed signup and product password policy', () => {
  const env = auth();
  for (const [name, ceiling] of Object.entries({
    GOTRUE_RATE_LIMIT_TOKEN_REFRESH: 10,
    GOTRUE_RATE_LIMIT_VERIFY: 10,
    GOTRUE_RATE_LIMIT_OTP: 5,
    GOTRUE_RATE_LIMIT_EMAIL_SENT: 10,
    GOTRUE_MFA_RATE_LIMIT_CHALLENGE_AND_VERIFY: 5,
  })) {
    assert.ok(Number(env[name]) > 0 && Number(env[name]) <= ceiling, `${name} missing or weak`);
  }
  for (const [name, expected] of Object.entries({
    GOTRUE_DISABLE_SIGNUP: 'true',
    GOTRUE_EXTERNAL_ANONYMOUS_USERS_ENABLED: 'false',
    GOTRUE_MAILER_AUTOCONFIRM: 'false',
    GOTRUE_SMS_AUTOCONFIRM: 'false',
    GOTRUE_SECURITY_UPDATE_PASSWORD_REQUIRE_REAUTHENTICATION: 'true',
    GOTRUE_RATE_LIMIT_HEADER: 'X-BP-Client-IP',
  }))
    assert.equal(env[name], expected, name);
  assert.ok(Number(env.GOTRUE_PASSWORD_MIN_LENGTH) >= 12);
  assert.equal(Number(env.GOTRUE_JWT_EXP), 3600, 'ADR-012 O2 owner-approved lifetime');
});
test('SEC-061 parsed config enables rotation, denies reuse and pins the shortest supported interval', () => {
  const env = auth();
  assert.equal(env.GOTRUE_SECURITY_REFRESH_TOKEN_ROTATION_ENABLED, 'true');
  assert.equal(env.GOTRUE_SECURITY_REFRESH_TOKEN_ALLOW_REUSE, 'false');
  assert.equal(env.GOTRUE_SECURITY_REFRESH_TOKEN_REUSE_INTERVAL, '0');
});
test('SEC-062 Envoy hostile case variants fall to a generic 404 without a Basic auth challenge', () => {
  const routes = host().routes;
  for (const path of [
    '/AUTH/v1/settings',
    '/Auth/v1/token',
    '/Storage/v1/bucket',
    '/auth/V1/token',
    '/anything',
  ]) {
    const route = routes.find(
      ({ match }) => match.path === path || (match.prefix && path.startsWith(match.prefix))
    );
    assert.equal(route.direct_response?.status, 404, path);
    assert.equal(route.typed_per_filter_config['envoy.filters.http.basic_auth'].disabled, true);
    assert.equal(route.route, undefined);
  }
});
test('SEC-063 Envoy no longer reflects arbitrary origins', () => {
  assert.deepEqual(host().cors.allow_origin_string_match, [{ exact: '${SUPABASE_PUBLIC_URL}' }]);
});

let container;
let network;
let origin;
const portalOrigin = 'https://portal.example.test';
before(async () => {
  const work = mkdtempSync(join(tmpdir(), 'bp-provider-edge-'));
  const portal = join(work, 'portal');
  mkdirSync(portal);
  writeFileSync(join(portal, 'index.html'), 'portal-fixture');
  const config =
    readFileSync(join(root, 'Caddyfile'), 'utf8')
      .replaceAll('api-gw:8000', '127.0.0.1:8000')
      .replaceAll('provider-edge:8081', '127.0.0.1:8000') +
    '\n:8000 {\n header Access-Control-Allow-Origin "{header.Origin}"\n header Access-Control-Allow-Credentials true\n respond "provider-upstream" 200\n}\n';
  const file = join(work, 'Caddyfile');
  writeFileSync(file, config);
  network = docker('network', 'create', `bp-job-provider-edge-${process.pid}`);
  container = docker(
    'run',
    '-d',
    '--name',
    `bp-job-provider-edge-${process.pid}`,
    '--network',
    network,
    '-p',
    '127.0.0.1::8080',
    '-e',
    `BP_PORTAL_ORIGIN=${portalOrigin}`,
    '-v',
    `${file}:/etc/caddy/Caddyfile:ro`,
    '-v',
    `${portal}:/srv/portal:ro`,
    'caddy:2.10.2-alpine@sha256:4c6e91c6ed0e2fa03efd5b44747b625fec79bc9cd06ac5235a779726618e530d'
  );
  const port = JSON.parse(
    docker('inspect', '--format', '{{json .NetworkSettings.Ports}}', container)
  )['8080/tcp'][0].HostPort;
  origin = `http://127.0.0.1:${port}`;
  let ready = false;
  for (let i = 0; i < 30; i += 1) {
    try {
      if ((await fetch(origin)).status === 200) {
        ready = true;
        break;
      }
    } catch {
      /* bounded readiness only */
    }
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  assert.ok(ready, 'isolated Caddy test process did not become ready');
});
after(() => {
  if (container) docker('stop', container);
  if (container) docker('container', 'rm', container);
  if (network) docker('network', 'rm', network);
});
async function request(path, method = 'GET', suppliedOrigin) {
  return fetch(`${origin}${path}`, {
    method,
    headers: {
      'CF-Connecting-IP': '192.0.2.8',
      ...(suppliedOrigin === undefined ? {} : { Origin: suppliedOrigin }),
    },
    redirect: 'manual',
  });
}
test('SEC-060 actual public proxy refuses every unused ceremony and preserves native sign-in, refresh and logout routes', async () => {
  for (const path of [
    'otp',
    'magiclink',
    'resend',
    'signup',
    'invite',
    'factors/f/verify',
    'admin/users',
    'verify',
    'callback',
    'authorize',
    'user',
  ]) {
    const response = await request(`/auth/v1/${path}`, 'POST');
    assert.equal(response.status, 404, path);
    assert.equal(await response.text(), 'Not found', path);
  }
  for (const path of [
    'token?grant_type=password',
    'token?grant_type=refresh_token',
    'logout?scope=local',
    'recover',
  ]) {
    const response = await request(`/auth/v1/${path}`, 'POST');
    assert.equal(response.status, 200, path);
    assert.equal(await response.text(), 'provider-upstream');
  }
  for (const path of ['settings', 'user', '.well-known/jwks.json'])
    assert.equal((await request(`/auth/v1/${path}`)).status, path === '.well-known/jwks.json' ? 200 : 404);
});
test('SEC-062 actual public proxy never routes hostile case variants to a dashboard', async () => {
  for (const path of [
    '/AUTH/v1/token',
    '/Storage/v1/bucket',
    '/auth/V1/settings',
    '/auth/v1/../v1/otp',
  ]) {
    const response = await request(path, 'POST');
    assert.equal(response.headers.get('www-authenticate'), null, path);
    assert.notEqual(await response.text(), 'provider-upstream', path);
  }
});
test('SEC-063 actual public proxy refuses foreign and null origins, while native and exact portal origin still work', async () => {
  for (const path of ['/auth/v1/token', '/storage/v1/object/upload/sign/private/example?token=test-token-1']) {
    for (const foreign of [
      'https://evil.example',
      'null',
      `${portalOrigin}.evil`,
      'http://localhost:8080',
    ]) {
      for (const method of ['POST', 'PUT', 'OPTIONS']) {
        const response = await request(path, method, foreign);
        assert.equal(response.status, 404, `${path} ${method} ${foreign}`);
        assert.equal(response.headers.get('access-control-allow-origin'), null);
      }
    }
    for (const allowed of [undefined, portalOrigin]) {
      const response = await request(path, path.startsWith('/storage/') ? 'PUT' : 'POST', allowed);
      assert.equal(response.status, 200);
      assert.equal(response.headers.get('access-control-allow-origin'), null);
      assert.equal(response.headers.get('access-control-allow-credentials'), null);
    }
  }
});
