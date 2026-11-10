// End-to-end proof of the ADR-005 portal BFF on the local staging stack (deploy/selfhost/docker-compose.staging.yml).
// For each seeded staff account: POST /api/v1/auth/web-session/login -> HttpOnly session cookie -> GET
// /api/v1/auth/web-session/status (principal, cookie-authenticated) -> POST logout -> the old cookie is dead.
// Credentials come from seed-credentials.local.env and stay in memory: no assertion message or log line
// includes an email or password. Requires the stack up with migrations and seed applied (see README).
//   node --test deploy/selfhost/tests/bff-login.test.mjs
// Environment: BP_STAGING_ORIGIN (default https://bp-staging.localhost:18443), BP_SEED_CREDENTIALS.
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import https from 'node:https';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const SELFHOST = join(dirname(fileURLToPath(import.meta.url)), '..');
const ORIGIN = process.env.BP_STAGING_ORIGIN ?? 'https://bp-staging.localhost:18443';
const CREDS = process.env.BP_SEED_CREDENTIALS ?? join(SELFHOST, 'seed-credentials.local.env');
const CA_PATH = join(SELFHOST, 'staging', 'certs', 'ca.pem');
const COOKIE = '__Host-bp_session';
const TIMEOUT_MS = 20_000;

// Expected principal.role per account. Labels follow the backend role gates (see README, Synthetic seed).
const ACCOUNTS = [
  { key: 'OPERATOR', role: 'platform_admin' },
  { key: 'ADMIN', role: 'admin' },
  { key: 'TEACHER', role: 'teacher' },
  { key: 'PREPARER', role: 'finance' },
  { key: 'APPROVER', role: 'bursar' },
];

function loadCredentials() {
  assert.ok(existsSync(CREDS), 'seed-credentials file is missing; run seed.sh first');
  const values = new Map();
  for (const line of readFileSync(CREDS, 'utf8').split('\n')) {
    if (line.startsWith('#') || !line.includes('=')) continue;
    const at = line.indexOf('=');
    values.set(line.slice(0, at).trim(), line.slice(at + 1).trim());
  }
  return values;
}

const url = new URL(ORIGIN);
const ca = readFileSync(CA_PATH);

// The staging name resolves to the loopback Caddy publish. The TLS name and certificate stay the real ones.
function request(method, path, { headers = {}, body } = {}) {
  return new Promise((resolve, reject) => {
    const payload = body === undefined ? undefined : JSON.stringify(body);
    const req = https.request(
      {
        host: url.hostname,
        port: url.port || 443,
        servername: url.hostname,
        method,
        path,
        ca,
        rejectUnauthorized: true,
        timeout: TIMEOUT_MS,
        // Node may ask for every address (opts.all); answer in the shape it requested.
        lookup: (_host, opts, cb) =>
          opts?.all ? cb(null, [{ address: '127.0.0.1', family: 4 }]) : cb(null, '127.0.0.1', 4),
        headers: {
          Accept: 'application/json',
          ...(payload === undefined
            ? {}
            : { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(payload) }),
          ...headers,
        },
      },
      (res) => {
        const chunks = [];
        res.on('data', (c) => chunks.push(c));
        res.on('end', () => {
          const text = Buffer.concat(chunks).toString('utf8');
          let json;
          try {
            json = text ? JSON.parse(text) : undefined;
          } catch {
            json = undefined;
          }
          resolve({ status: res.statusCode, headers: res.headers, json });
        });
      },
    );
    req.on('timeout', () => req.destroy(new Error('request timed out')));
    req.on('error', reject);
    if (payload !== undefined) req.write(payload);
    req.end();
  });
}

// Browser same-origin proof the intake guard requires (backend/src/auth/bff-http-policy.helper.ts): the
// Origin plus the Fetch Metadata a same-origin fetch() sends.
const sameOrigin = {
  Origin: ORIGIN,
  'Sec-Fetch-Site': 'same-origin',
  'Sec-Fetch-Mode': 'cors',
  'Sec-Fetch-Dest': 'empty',
};

function sessionCookie(res) {
  const setCookie = res.headers['set-cookie'] ?? [];
  const found = setCookie.find((c) => c.startsWith(`${COOKIE}=`));
  assert.ok(found, 'login did not set the __Host- session cookie');
  assert.match(found, /;\s*HttpOnly/i, 'session cookie is not HttpOnly');
  assert.match(found, /;\s*Secure/i, 'session cookie is not Secure');
  assert.match(found, /;\s*Path=\//i, 'session cookie Path is not /');
  return found.split(';')[0];
}

const creds = loadCredentials();

for (const account of ACCOUNTS) {
  test(`BFF sign-in, principal, and logout: ${account.key} (${account.role})`, async () => {
    const email = creds.get(`SYNTH_${account.key}_EMAIL`);
    const password = creds.get(`SYNTH_${account.key}_PASSWORD`);
    assert.ok(email && password, `credentials for ${account.key} are missing from the seed file`);

    // 1. Login sets the opaque HttpOnly session cookie and returns the browser-safe projection in the
    // { success, data } envelope. principal.role is the Supabase JWT claim ("authenticated"), not the business
    // role, so the business role is asserted on the roles read below instead.
    const login = await request('POST', '/api/v1/auth/web-session/login', {
      headers: sameOrigin,
      body: { email, password },
    });
    assert.equal(login.status, 200, `login returned ${login.status}`);
    const loginData = login.json?.data;
    assert.equal(typeof loginData?.principal?.userId, 'string', 'login returned no principal');
    assert.equal(typeof loginData?.csrfToken, 'string', 'login returned no CSRF value');
    const cookie = sessionCookie(login);

    // 2. The cookie-only roles read returns the seeded business role.
    const roles = await request('GET', '/api/v1/auth/roles', {
      headers: { ...sameOrigin, Cookie: cookie },
    });
    assert.equal(roles.status, 200, `roles returned ${roles.status}`);
    assert.ok(
      Array.isArray(roles.json?.data?.roles) && roles.json.data.roles.includes(account.role),
      `roles response does not include the seeded role ${account.role}`,
    );

    // The cookie principal is the user that logged in.
    const principal = await request('GET', '/api/v1/auth/web-session/status', {
      headers: { ...sameOrigin, Cookie: cookie },
    });
    assert.equal(principal.status, 200, `status returned ${principal.status}`);
    assert.equal(
      principal.json?.data?.principal?.userId,
      loginData.principal.userId,
      'cookie principal is a different user from the login',
    );

    // 3. Logout needs the CSRF value and revokes the session; the cookie is then rejected.
    const logout = await request('POST', '/api/v1/auth/web-session/logout', {
      headers: { ...sameOrigin, Cookie: cookie, 'x-bp-csrf': loginData.csrfToken },
    });
    assert.equal(logout.status, 204, `logout returned ${logout.status}`);
    const after = await request('GET', '/api/v1/auth/web-session/status', {
      headers: { ...sameOrigin, Cookie: cookie },
    });
    assert.equal(after.status, 401, `revoked session still answered ${after.status}`);
  });
}
