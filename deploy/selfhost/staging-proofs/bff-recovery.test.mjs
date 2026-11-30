// End-to-end proof of password recovery through the ADR-005 portal BFF on the local staging
// stack (deploy/selfhost/docker-compose.staging.yml). One recorded run proves:
//
//   POST /api/v1/auth/web-session/recovery/start      -> 202, identity-opaque body
//   the link reaches the local Mailpit sink           -> single-use token read from the message
//   POST /api/v1/auth/web-session/recovery/complete   -> 200 and the password changes
//   POST /api/v1/auth/web-session/login (new password) -> 200 + __Host-bp_session cookie
//   GET  /api/v1/auth/web-session/status (cookie only) -> 200 with a live cookie principal
//   POST /api/v1/auth/web-session/logout (cookie+CSRF) -> 204, the cookie is dead (401)
//   the spent link is refused on replay                -> 400 AUTH.CEREMONY.LINK_INVALID
//
// A second test proves the negative: a non-existing contact gets exactly the same 202 body as
// an existing one and no mail is sent.
//
// Everything stays in memory. No assertion message or log line prints an email, a password or
// the link token: those are credentials. Run on a freshly seeded stack; seed.sh rotates the
// seeded passwords, so re-seed before a second run.
//
// Documented command (from deploy/selfhost, after the stack is up and seeded):
//   node --test --test-concurrency=1 staging-proofs/bff-recovery.test.mjs
// Environment: BP_STAGING_ORIGIN (default https://bp-staging.localhost:18443),
// BP_SEED_CREDENTIALS (default ./seed-credentials.local.env),
// BP_MAILPIT_URL (default http://127.0.0.1:8025), BP_RECOVERY_ACCOUNT (default TEACHER).
import assert from 'node:assert/strict';
import { randomBytes, randomUUID } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import http from 'node:http';
import https from 'node:https';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const SELFHOST = join(dirname(fileURLToPath(import.meta.url)), '..');
const ORIGIN = process.env.BP_STAGING_ORIGIN ?? 'https://bp-staging.localhost:18443';
const MAILPIT = process.env.BP_MAILPIT_URL ?? 'http://127.0.0.1:8025';
const ACCOUNT_KEY = process.env.BP_RECOVERY_ACCOUNT ?? 'TEACHER';
const CREDS = process.env.BP_SEED_CREDENTIALS ?? join(SELFHOST, 'seed-credentials.local.env');
const CA_PATH = join(SELFHOST, 'staging', 'certs', 'ca.pem');
const COOKIE = '__Host-bp_session';
const TIMEOUT_MS = 20_000;
const IDENTITY_OPAQUE = 'If this address can sign in, we sent a link.';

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

// The staging name resolves to the loopback Caddy publish. TLS name and certificate stay real.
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

// Browser same-origin proof the anonymous ceremony intake requires
// (backend/src/auth/bff-http-policy.helper.ts): exact Origin plus Fetch Metadata.
const sameOrigin = {
  Origin: ORIGIN,
  'Sec-Fetch-Site': 'same-origin',
  'Sec-Fetch-Mode': 'cors',
  'Sec-Fetch-Dest': 'empty',
};

// The Mailpit HTTP API is published on loopback only; the SMTP port stays on the compose network.
const mailUrl = new URL(MAILPIT);

function mailRequest(method, path) {
  return new Promise((resolve, reject) => {
    const req = http.request(
      {
        host: mailUrl.hostname,
        port: mailUrl.port || 80,
        method,
        path,
        timeout: 10_000,
        headers: { Accept: 'application/json' },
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
          resolve({ status: res.statusCode, json });
        });
      },
    );
    req.on('timeout', () => req.destroy(new Error('mail sink timed out')));
    req.on('error', reject);
    req.end();
  });
}

const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function clearMail() {
  const res = await mailRequest('DELETE', '/api/v1/messages');
  assert.ok(res.status === 200 || res.status === 204, `mail sink refused the clear: ${res.status}`);
}

async function mailCount() {
  const res = await mailRequest('GET', '/api/v1/messages');
  assert.equal(res.status, 200, `mail sink list returned ${res.status}`);
  return Number(res.json?.total ?? 0);
}

/** Wait for one message addressed to `address` and return the full message body. */
async function waitForMailFor(address, timeoutMs = 20_000) {
  const until = Date.now() + timeoutMs;
  const wanted = address.trim().toLowerCase();
  while (Date.now() < until) {
    const list = await mailRequest('GET', '/api/v1/messages');
    assert.equal(list.status, 200, `mail sink list returned ${list.status}`);
    for (const summary of list.json?.messages ?? []) {
      const recipients = (summary.To ?? []).map((to) => String(to.Address ?? '').toLowerCase());
      if (!recipients.includes(wanted)) continue;
      const full = await mailRequest('GET', `/api/v1/message/${summary.ID}`);
      assert.equal(full.status, 200, `mail sink message returned ${full.status}`);
      return full.json;
    }
    await delay(250);
  }
  throw new Error('no ceremony mail arrived at the local sink');
}

/** The link token travels only inside the emailed URL fragment. */
function linkToken(mail) {
  const body = String(mail?.Text ?? mail?.HTML ?? '');
  const found = /#token=([A-Za-z0-9_-]{43})/.exec(body);
  assert.ok(found, 'the delivered message carries no ceremony link');
  return found[1];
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
const email = creds.get(`SYNTH_${ACCOUNT_KEY}_EMAIL`);
const currentPassword = creds.get(`SYNTH_${ACCOUNT_KEY}_PASSWORD`);

async function startRecovery(address) {
  return request('POST', '/api/v1/auth/web-session/recovery/start', {
    headers: sameOrigin,
    body: { email: address },
  });
}

test('recovery: start -> sink link -> complete -> sign in with the new password', async (t) => {
  assert.ok(email && currentPassword, `credentials for ${ACCOUNT_KEY} are missing from the seed file`);
  // A fresh, policy-complete password per run; never printed.
  const newPassword = `Recovered-${randomBytes(12).toString('base64url')}!9a`;

  await clearMail();

  // 1. The request is identity-opaque: one 202 and the one registered message.
  const start = await startRecovery(email);
  assert.equal(start.status, 202, `recovery start returned ${start.status}`);
  assert.equal(start.json?.data?.message, IDENTITY_OPAQUE);

  // 2. The single-use link is read from the local mail sink.
  const mail = await waitForMailFor(email);
  assert.match(String(mail.Subject ?? ''), /password/i, 'the ceremony mail has no password subject');
  const token = linkToken(mail);

  // 3. Completion sets the password through the NestJS ceremony.
  const intentId = randomUUID();
  const complete = await request('POST', '/api/v1/auth/web-session/recovery/complete', {
    headers: sameOrigin,
    body: { token, new_password: newPassword, intent_id: intentId },
  });
  assert.equal(complete.status, 200, `recovery complete returned ${complete.status}`);

  // 4. The old password is gone; the new one signs in and the cookie is live.
  const old = await request('POST', '/api/v1/auth/web-session/login', {
    headers: sameOrigin,
    body: { email, password: currentPassword },
  });
  assert.equal(old.status, 401, `the previous password still answered ${old.status}`);

  const login = await request('POST', '/api/v1/auth/web-session/login', {
    headers: sameOrigin,
    body: { email, password: newPassword },
  });
  assert.equal(login.status, 200, `sign-in with the new password returned ${login.status}`);
  const cookie = sessionCookie(login);
  const csrf = login.json?.data?.csrfToken;
  assert.equal(typeof csrf, 'string', 'login returned no CSRF value');
  assert.equal(typeof login.json?.data?.subjectReference, 'string', 'login returned no subject reference');

  const status = await request('GET', '/api/v1/auth/web-session/status', {
    headers: { ...sameOrigin, Cookie: cookie },
  });
  assert.equal(status.status, 200, `status returned ${status.status} with a live cookie`);
  assert.equal(
    status.json?.data?.principal?.subjectReference,
    login.json?.data?.subjectReference,
    'the status read names a different subject from the sign-in',
  );

  // 5. The link is single-use: the same token with a new intent is refused.
  const replay = await request('POST', '/api/v1/auth/web-session/recovery/complete', {
    headers: sameOrigin,
    body: { token, new_password: newPassword, intent_id: randomUUID() },
  });
  assert.equal(replay.status, 400, `a spent link answered ${replay.status}`);
  assert.equal(replay.json?.error?.code, 'AUTH.CEREMONY.LINK_INVALID');

  // 6. The CSRF contract on the live cookie, then the revoked cookie is dead.
  const logout = await request('POST', '/api/v1/auth/web-session/logout', {
    headers: { ...sameOrigin, Cookie: cookie, 'x-bp-csrf': csrf },
  });
  assert.equal(logout.status, 204, `logout returned ${logout.status}`);
  const after = await request('GET', '/api/v1/auth/web-session/status', {
    headers: { ...sameOrigin, Cookie: cookie },
  });
  assert.equal(after.status, 401, `the revoked cookie still answered ${after.status}`);
  t.diagnostic(`recovery completed end to end for ${ACCOUNT_KEY}`);
});

test('a non-existing contact gets the same answer and no mail', async () => {
  assert.ok(email && currentPassword, `credentials for ${ACCOUNT_KEY} are missing from the seed file`);
  await clearMail();

  const unknown = `no-such-account-${randomUUID()}@example.org`;
  const existing = await startRecovery(email);
  const missing = await startRecovery(unknown);
  assert.equal(existing.status, 202, `existing start returned ${existing.status}`);
  assert.equal(missing.status, 202, `unknown start returned ${missing.status}`);
  // Byte-identical envelope: existence, issue budget and delivery outcome are not observable.
  const envelope = (res) => ({ success: res.json?.success, data: res.json?.data });
  assert.deepEqual(envelope(missing), envelope(existing));

  // The existing account's message does arrive; an unknown address must add none.
  await waitForMailFor(email);
  await clearMail();
  const onlyUnknown = await startRecovery(unknown);
  assert.deepEqual(envelope(onlyUnknown), envelope(existing));
  await delay(2_000);
  assert.equal(await mailCount(), 0, 'an unknown address caused a message to be sent');
});
