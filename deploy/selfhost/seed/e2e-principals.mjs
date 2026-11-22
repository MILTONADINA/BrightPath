// Seeds the two synthetic principals the FIRST_SCHOOL_PORTAL_V1 list A Playwright journeys need on the local
// staging stack (deploy/selfhost/docker-compose.staging.yml), AFTER seed.sh:
//
//   - a dedicated school administrator ("step-up principal", synthetic.stepup@example.org) with ONE enrolled
//     provider TOTP factor and a live school_administrator grant obtained through the product path (the
//     operator's administrator invitation, then acceptance), exactly as staging-proofs/bff-invitation.test.mjs
//     proves it; and a grant-less synthetic staff member it grants and revokes (seed/e2e-principals.sql);
//   - one enrolled TOTP factor for seed.sh's platform operator (its live PLATFORM grant comes from seed.sh);
//   - one enrolled TOTP factor for seed.sh's shared school administrator (synthetic.admin@example.org, in the
//     MFA-required population, so the admin journeys must answer the sign-in challenge).
//
// The step-up password and the three TOTP secrets go ONLY to the git-ignored local accounts file
// (seed-credentials.local.env, mode 600; BP_SEED_CREDENTIALS names another path), which
// apps/portal/e2e/auth.fixture.ts reads. Nothing here prints an email, a password, a TOTP secret, a code or a
// link token. The password reaches psql on stdin only, never argv. Rerunning seed.sh rewrites the accounts file,
// so rerun this script after it.
//
// Usage (from deploy/selfhost, the staging stack up, seed.sh done):
//   node seed/e2e-principals.mjs
// Environment: BP_STAGING_ORIGIN (default https://bp-staging.localhost:18443), BP_SEED_CREDENTIALS,
// BP_MAILPIT_URL (default http://127.0.0.1:8025), BP_DB_CONTAINER (see lib-db.sh), BP_DB_ADMIN.
import { spawnSync } from 'node:child_process';
import { createHmac, randomBytes, randomUUID } from 'node:crypto';
import { chmodSync, existsSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import http from 'node:http';
import https from 'node:https';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const SELFHOST = join(dirname(fileURLToPath(import.meta.url)), '..');
const ORIGIN = process.env.BP_STAGING_ORIGIN ?? 'https://bp-staging.localhost:18443';
const MAILPIT = new URL(process.env.BP_MAILPIT_URL ?? 'http://127.0.0.1:8025');
const CREDS = process.env.BP_SEED_CREDENTIALS ?? join(SELFHOST, 'seed-credentials.local.env');
const SQL_FILE = join(SELFHOST, 'seed', 'e2e-principals.sql');
const DB_ADMIN = process.env.BP_DB_ADMIN ?? 'supabase_admin';
const COOKIE = '__Host-bp_session';
// Fixed ids of seed/synthetic-seed.sql (pg_temp.bp_uuid): tenant (1, 1), school (2, 1), step-up principal (13, 6).
const TENANT_ID = '5e1f0001-0000-4000-8000-000000000001';
const SCHOOL_ID = '5e1f0002-0000-4000-8000-000000000001';
const STEPUP_ID = '5e1f000d-0000-4000-8000-000000000006';
const STEPUP_EMAIL = 'synthetic.stepup@example.org';

const log = (line) => process.stderr.write(`${new Date().toISOString()} e2e-principals: ${line}\n`);
function fail(line) {
  log(line);
  process.exit(1);
}

// ---- local accounts file ---------------------------------------------------------------------------------

function readCredentials() {
  if (!existsSync(CREDS)) fail('the local accounts file is missing; run seed.sh first');
  const values = new Map();
  for (const line of readFileSync(CREDS, 'utf8').split('\n')) {
    if (line.startsWith('#') || !line.includes('=')) continue;
    const at = line.indexOf('=');
    values.set(line.slice(0, at).trim(), line.slice(at + 1).trim());
  }
  return values;
}

const HEADER = '# E2E principals (seed/e2e-principals.mjs); never commit or share.';

/** Replaces this script's keys in the accounts file atomically; the file stays mode 600. */
function writeCredentials(entries) {
  const keys = new Set(Object.keys(entries));
  const kept = readFileSync(CREDS, 'utf8')
    .split('\n')
    .filter((line) => line !== '' && line !== HEADER && !keys.has(line.slice(0, line.indexOf('=')).trim()));
  const added = Object.entries(entries).map(([key, value]) => `${key}=${value}`);
  const tmp = `${CREDS}.${process.pid}.tmp`;
  writeFileSync(tmp, `${[...kept, HEADER, ...added].join('\n')}\n`, {
    mode: 0o600,
    flag: 'wx',
  });
  chmodSync(tmp, 0o600);
  renameSync(tmp, CREDS);
}

// ---- database (exec into the db container, as lib-db.sh does) ----------------------------------------------

function dbContainer() {
  if (process.env.BP_DB_CONTAINER) return process.env.BP_DB_CONTAINER;
  const ps = spawnSync('docker', ['compose', 'ps', '-q', 'db'], { cwd: SELFHOST, encoding: 'utf8' });
  const id = (ps.stdout ?? '').split('\n')[0].trim();
  if (ps.status !== 0 || !id) fail('no database container: compose service db is not running (docker compose up -d db)');
  return id;
}

function psql(container, input, args = []) {
  const res = spawnSync('docker', ['exec', '-i', container, 'psql', '-X', '-q', '-A', '-t', '-v', 'ON_ERROR_STOP=1', '-U', DB_ADMIN, '-d', 'postgres', ...args], {
    input,
    encoding: 'utf8',
  });
  if (res.status !== 0) {
    // Only the ERROR lines: psql's LINE context echoes the statement, which can carry the password.
    for (const line of (res.stderr ?? '').split('\n')) if (line.includes('ERROR:')) log(line.replace(/LINE \d+:.*/, ''));
    fail('a database step failed and was rolled back; nothing was written to the accounts file');
  }
  return res.stdout.trim();
}

/** Live school_administrator grants of the step-up principal (no revocation fact, inside its window). */
function liveAdminGrants(container) {
  return Number(
    psql(
      container,
      `SELECT count(*) FROM public.access_grants g WHERE g.principal_id = '${STEPUP_ID}' AND g.role = 'school_administrator'
         AND g.status = 'ACTIVE' AND g.effective_from <= now() AND (g.effective_to IS NULL OR g.effective_to > now())
         AND NOT EXISTS (SELECT 1 FROM public.access_grant_revocations r WHERE r.grant_id = g.id);`,
    ),
  );
}

// ---- BFF client (same shape as staging-proofs/bff-invitation.test.mjs) -------------------------------------

const origin = new URL(ORIGIN);
const ca = readFileSync(join(SELFHOST, 'staging', 'certs', 'ca.pem'));
const sameOrigin = { Origin: ORIGIN, 'Sec-Fetch-Site': 'same-origin', 'Sec-Fetch-Mode': 'cors', 'Sec-Fetch-Dest': 'empty' };

function request(method, path, { headers = {}, body } = {}) {
  return new Promise((resolve, reject) => {
    const payload = body === undefined ? undefined : JSON.stringify(body);
    const req = https.request(
      {
        host: origin.hostname,
        port: origin.port || 443,
        servername: origin.hostname,
        method,
        path,
        ca,
        rejectUnauthorized: true,
        timeout: 20_000,
        lookup: (_h, opts, cb) => (opts?.all ? cb(null, [{ address: '127.0.0.1', family: 4 }]) : cb(null, '127.0.0.1', 4)),
        headers: {
          Accept: 'application/json',
          ...(payload === undefined ? {} : { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(payload) }),
          ...headers,
        },
      },
      (res) => {
        const chunks = [];
        res.on('data', (c) => chunks.push(c));
        res.on('end', () => {
          let json;
          try {
            json = JSON.parse(Buffer.concat(chunks).toString('utf8') || 'null');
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

const errorCode = (res) => res.json?.error?.code ?? res.json?.code ?? res.json?.data?.code ?? '';
function expectStatus(res, status, what) {
  if (res.status !== status) fail(`${what} answered ${res.status} ${errorCode(res)}`);
}

function base32(text) {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  let bits = '';
  for (const ch of text.replace(/=+$/, '').toUpperCase()) {
    const v = alphabet.indexOf(ch);
    if (v < 0) fail('the enrolment secret is not base32');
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

async function signIn(email, password) {
  const res = await request('POST', '/api/v1/auth/web-session/login', { headers: sameOrigin, body: { email, password } });
  expectStatus(res, 200, 'login');
  const cookie = (res.headers['set-cookie'] ?? []).find((c) => c.startsWith(`${COOKIE}=`));
  if (!cookie || typeof res.json?.data?.csrfToken !== 'string') fail('login set no session cookie or CSRF value');
  const session = { email, cookie: cookie.split(';')[0], csrf: res.json.data.csrfToken };
  session.write = () => ({ ...sameOrigin, Cookie: session.cookie, 'x-bp-csrf': session.csrf });
  return session;
}

/** Enrols, activates and challenges one TOTP factor; returns the base32 secret (kept in memory only). */
async function enrolTotp(session, password) {
  const enrol = await request('POST', '/api/v1/auth/web-session/mfa/enroll', { headers: session.write(), body: { intent_id: randomUUID() } });
  expectStatus(enrol, 200, 'mfa enroll');
  const { factor_ref: factorRef, otpauth_uri: uri } = enrol.json?.data ?? {};
  const secret = uri ? new URL(uri).searchParams.get('secret') : null;
  if (typeof factorRef !== 'string' || !secret) fail('enrolment returned no factor reference or secret');
  const key = base32(secret);
  const activateStep = currentStep();
  const verify = await request('POST', '/api/v1/auth/web-session/mfa/verify', {
    headers: session.write(),
    body: { factor_ref: factorRef, code: totp(key, activateStep) },
  });
  expectStatus(verify, 200, 'mfa verify');
  if (verify.json?.data?.sessions_revoked) Object.assign(session, await signIn(session.email, password));
  const challengeStep = await nextStep(activateStep);
  const challenge = await request('POST', '/api/v1/auth/web-session/mfa/challenge', {
    headers: session.write(),
    body: { factor_ref: factorRef, code: totp(key, challengeStep) },
  });
  expectStatus(challenge, 200, 'mfa challenge');
  Object.assign(session, { factorRef, key, lastStep: challengeStep });
  return secret;
}

async function elevate(session, purpose, password) {
  const step = await nextStep(session.lastStep);
  session.lastStep = step;
  const res = await request('POST', '/api/v1/auth/web-session/elevate', {
    headers: session.write(),
    body: { purpose, password, factor_ref: session.factorRef, code: totp(session.key, step) },
  });
  expectStatus(res, 200, `elevate ${purpose}`);
}

function mailRequest(method, path) {
  return new Promise((resolve, reject) => {
    const req = http.request(
      { host: MAILPIT.hostname, port: MAILPIT.port || 80, method, path, timeout: 10_000, headers: { Accept: 'application/json' } },
      (res) => {
        const chunks = [];
        res.on('data', (c) => chunks.push(c));
        res.on('end', () => {
          let json;
          try {
            json = JSON.parse(Buffer.concat(chunks).toString('utf8') || 'null');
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

async function invitationTokenFor(address) {
  const until = Date.now() + 20_000;
  while (Date.now() < until) {
    const list = await mailRequest('GET', '/api/v1/messages');
    for (const summary of list.json?.messages ?? []) {
      if (!(summary.To ?? []).some((to) => String(to.Address ?? '').toLowerCase() === address)) continue;
      const full = await mailRequest('GET', `/api/v1/message/${summary.ID}`);
      const found = /\/accept#t=([0-9a-f]{64})&purpose=setup/.exec(String(full.json?.Text ?? full.json?.HTML ?? ''));
      if (found) return found[1];
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  return fail('no invitation mail for the step-up principal arrived at the local sink');
}

// ---- run ----------------------------------------------------------------------------------------------------

const creds = readCredentials();
const operatorEmail = creds.get('SYNTH_OPERATOR_EMAIL');
const operatorPassword = creds.get('SYNTH_OPERATOR_PASSWORD');
if (!operatorEmail || !operatorPassword) fail('the operator credentials are missing from the accounts file; run seed.sh first');
const adminEmail = creds.get('SYNTH_ADMIN_EMAIL');
const adminPassword = creds.get('SYNTH_ADMIN_PASSWORD');
if (!adminEmail || !adminPassword) fail('the school administrator credentials are missing from the accounts file; run seed.sh first');

const container = dbContainer();
const stepupPassword = randomBytes(16).toString('hex');
psql(container, `\\set seed_pw_stepup '${stepupPassword}'\n${readFileSync(SQL_FILE, 'utf8')}`);
log('synthetic step-up principal and grantee written; no factor enrolled yet for the operator, administrator or step-up principal');

const operator = await signIn(operatorEmail, operatorPassword);
const operatorSecret = await enrolTotp(operator, operatorPassword);
const stepup = await signIn(STEPUP_EMAIL, stepupPassword);
const stepupSecret = await enrolTotp(stepup, stepupPassword);
const admin = await signIn(adminEmail, adminPassword);
const adminSecret = await enrolTotp(admin, adminPassword);
writeCredentials({
  SYNTH_OPERATOR_TOTP_SECRET: operatorSecret,
  SYNTH_ADMIN_TOTP_SECRET: adminSecret,
  SYNTH_STEPUP_EMAIL: STEPUP_EMAIL,
  SYNTH_STEPUP_PASSWORD: stepupPassword,
  SYNTH_STEPUP_TOTP_SECRET: stepupSecret,
});
log('TOTP factors enrolled for the operator, the school administrator and the step-up principal; accounts file updated (values not printed)');

if (liveAdminGrants(container) > 0) {
  log('the step-up principal already holds a live school_administrator grant; no invitation needed');
} else {
  await elevate(operator, 'PLATFORM_ROLE_GRANT', operatorPassword);
  const cleared = await mailRequest('DELETE', '/api/v1/messages');
  if (cleared.status !== 200 && cleared.status !== 204) fail(`the mail sink refused the clear (${cleared.status})`);
  const invite = await request('POST', `/api/v1/platform/tenants/${TENANT_ID}/administrator-invitations`, {
    headers: operator.write(),
    body: { intent_id: randomUUID(), leaf_school_id: SCHOOL_ID, contact_email: STEPUP_EMAIL },
  });
  expectStatus(invite, 201, 'administrator invitation');
  const accept = await request('POST', '/api/v1/identity/invitations/accept', {
    headers: stepup.write(),
    body: { intent_id: randomUUID(), token: await invitationTokenFor(STEPUP_EMAIL) },
  });
  expectStatus(accept, 200, 'invitation acceptance');
  if (liveAdminGrants(container) < 1) fail('the acceptance answered 200 but no live school_administrator grant exists');
  log('the step-up principal accepted the operator invitation and holds a live school_administrator grant');
}
log('done: run the list A journeys with E2E_LIST_A_JOURNEYS=true against this stack');
