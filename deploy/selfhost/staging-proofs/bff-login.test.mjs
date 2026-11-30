// End-to-end proof of the ADR-005 portal BFF on the local staging stack (deploy/selfhost/docker-compose.staging.yml).
// For each seeded staff account: POST /api/v1/auth/web-session/login -> HttpOnly session cookie -> GET
// /api/v1/auth/web-session/status (principal, cookie-authenticated) -> POST logout -> the old cookie is dead.
// Credentials come from seed-credentials.local.env and stay in memory: no assertion message or log line
// includes an email or password. Requires the stack up with migrations and seed applied (see README).
//   node --test deploy/selfhost/tests/bff-login.test.mjs
// Environment: BP_STAGING_ORIGIN (default https://bp-staging.localhost:18443), BP_SEED_CREDENTIALS.
// An account whose role the tenant MFA policy covers answers the roles read with 403 MFA_REQUIRED. The
// test then enrols a provider TOTP factor through the BFF ceremony routes, activates it, verifies a fresh
// code for current-session assurance and repeats the read. The TOTP secret and codes stay in memory and
// are never printed. Enrolment needs an account with no factor yet: run it on a freshly seeded stack.
import assert from 'node:assert/strict';
import { createHmac, randomUUID } from 'node:crypto';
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

// RFC 6238 TOTP (SHA-1, 6 digits, 30 s), the authenticator-app default the provider issues.
function base32(text) {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  let bits = '';
  for (const ch of text.replace(/=+$/, '').toUpperCase()) {
    const v = alphabet.indexOf(ch);
    assert.ok(v >= 0, 'otpauth secret is not base32');
    bits += v.toString(2).padStart(5, '0');
  }
  const bytes = [];
  for (let i = 0; i + 8 <= bits.length; i += 8) bytes.push(parseInt(bits.slice(i, i + 8), 2));
  return Buffer.from(bytes);
}
function totp(key, step) {
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(step));
  const mac = createHmac('sha1', key).update(counter).digest();
  const at = mac[mac.length - 1] & 0x0f;
  return String((mac.readUInt32BE(at) & 0x7fffffff) % 1_000_000).padStart(6, '0');
}
const currentStep = () => Math.floor(Date.now() / 30_000);
async function nextStep(after) {
  while (currentStep() <= after) await new Promise((r) => setTimeout(r, 500));
  return currentStep();
}
const errorCode = (res) => res.json?.error?.code ?? res.json?.code ?? res.json?.data?.code;

async function login(email, password) {
  const res = await request('POST', '/api/v1/auth/web-session/login', {
    headers: sameOrigin,
    body: { email, password },
  });
  assert.equal(res.status, 200, `login returned ${res.status}`);
  return res;
}

// Enrol, activate and verify a TOTP factor; returns the session to continue with.
async function satisfyMfa(email, password, session) {
  let { cookie, csrf } = session;
  const write = () => ({ ...sameOrigin, Cookie: cookie, 'x-bp-csrf': csrf });
  const enrol = await request('POST', '/api/v1/auth/web-session/mfa/enroll', {
    headers: write(),
    body: { intent_id: randomUUID() },
  });
  assert.equal(enrol.status, 200, `mfa enroll returned ${enrol.status} ${errorCode(enrol) ?? ''}`);
  const { factor_ref: factorRef, otpauth_uri: uri } = enrol.json?.data ?? {};
  assert.equal(typeof factorRef, 'string', 'enrolment returned no factor reference');
  const secret = new URL(uri).searchParams.get('secret');
  assert.ok(secret, 'enrolment URI carries no secret');
  const key = base32(secret);

  const activateStep = currentStep();
  const verify = await request('POST', '/api/v1/auth/web-session/mfa/verify', {
    headers: write(),
    body: { factor_ref: factorRef, code: totp(key, activateStep) },
  });
  assert.equal(verify.status, 200, `mfa verify returned ${verify.status} ${errorCode(verify) ?? ''}`);
  assert.equal(verify.json?.data?.status, 'ACTIVATED', 'factor was not activated');
  if (verify.json?.data?.sessions_revoked) {
    const again = await login(email, password);
    cookie = sessionCookie(again);
    csrf = again.json?.data?.csrfToken;
  }

  // A code is accepted once per step, so the assurance challenge uses the next one.
  const challengeStep = await nextStep(activateStep);
  const challenge = await request('POST', '/api/v1/auth/web-session/mfa/challenge', {
    headers: write(),
    body: { factor_ref: factorRef, code: totp(key, challengeStep) },
  });
  assert.equal(challenge.status, 200, `mfa challenge returned ${challenge.status} ${errorCode(challenge) ?? ''}`);
  assert.equal(challenge.json?.data?.status, 'VERIFIED', 'challenge did not verify');
  return { cookie, csrf };
}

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

    // 1. Login sets the opaque HttpOnly session cookie and answers, in the { success, data } envelope, only the
    // opaque subject reference and the CSRF value (ADR-007 section 7): no principal, tenant or role. The
    // identity is read from the stage-two status read below, and the business role from the roles read.
    const first = await login(email, password);
    const loginData = first.json?.data;
    assert.equal(typeof loginData?.subjectReference, 'string', 'login returned no subject reference');
    assert.equal(loginData.principal, undefined, 'login answered principal content before any principal exists');
    assert.equal(typeof loginData?.csrfToken, 'string', 'login returned no CSRF value');
    let cookie = sessionCookie(first);
    let csrf = loginData.csrfToken;

    // 2. The cookie-only roles read returns the seeded business role. A role under the MFA policy is
    // refused with 403 MFA_REQUIRED (and nothing else) until the session holds TOTP assurance.
    let roles = await request('GET', '/api/v1/auth/roles', {
      headers: { ...sameOrigin, Cookie: cookie },
    });
    if (roles.status === 403) {
      assert.equal(errorCode(roles), 'MFA_REQUIRED', `roles refused with ${errorCode(roles)}`);
      ({ cookie, csrf } = await satisfyMfa(email, password, { cookie, csrf }));
      console.log(`# ${account.key}: MFA required; TOTP enrolled, activated and verified`);
      roles = await request('GET', '/api/v1/auth/roles', {
        headers: { ...sameOrigin, Cookie: cookie },
      });
    }
    assert.equal(roles.status, 200, `roles returned ${roles.status}`);
    assert.ok(
      Array.isArray(roles.json?.data?.roles) && roles.json.data.roles.includes(account.role),
      `roles response does not include the seeded role ${account.role}`,
    );

    // The status read's principal carries the same subject reference the sign-in answered.
    const principal = await request('GET', '/api/v1/auth/web-session/status', {
      headers: { ...sameOrigin, Cookie: cookie },
    });
    assert.equal(principal.status, 200, `status returned ${principal.status}`);
    assert.equal(
      principal.json?.data?.principal?.subjectReference,
      loginData.subjectReference,
      'the status read names a different subject from the login',
    );

    // 3. Logout needs the CSRF value and revokes the session; the cookie is then rejected.
    const logout = await request('POST', '/api/v1/auth/web-session/logout', {
      headers: { ...sameOrigin, Cookie: cookie, 'x-bp-csrf': csrf },
    });
    assert.equal(logout.status, 204, `logout returned ${logout.status}`);
    const after = await request('GET', '/api/v1/auth/web-session/status', {
      headers: { ...sameOrigin, Cookie: cookie },
    });
    assert.equal(after.status, 401, `revoked session still answered ${after.status}`);
  });
}
