// End-to-end proof of staff invitation acceptance through the ADR-005 portal BFF on the local staging
// stack (deploy/selfhost/docker-compose.staging.yml). One recorded run proves:
//
//   POST /api/v1/platform/tenants/:tenantId/administrator-invitations  -> 201 (operator, TOTP step-up)
//   the administrator accepts that invitation                          -> 200 and grants school_administrator
//   POST /api/v1/identity/invitations                                  -> 201 (admin, ROLE_GRANT step-up)
//   the ACCOUNT_SETUP link reaches the local Mailpit sink              -> single-use invitation token read
//   POST /api/v1/auth/web-session/setup/complete                       -> 200, the invited subject is created,
//                                                                        the invitation consumed and the grant
//                                                                        written by the server itself
//   POST /api/v1/auth/web-session/login (new password)                 -> 200 + __Host-bp_session cookie
//   GET  /api/v1/auth/roles                                            -> contains the invited role (no accept call)
//   POST /api/v1/identity/invitations/accept (same subject, cookie)    -> 409 IDENTITY.INVITATION.ALREADY_ACCEPTED
//     (invitation tenant, before expiry, school grant still present; other callers/failed ownership checks
//      receive the generic 409 IDENTITY.INVITATION.REFUSED)
//   the setup link replayed by its own subject, other password         -> 200, same body, nothing changed
//   the setup link under another address                               -> 400 AUTH.CEREMONY.LINK_INVALID
// A second test proves the identity-opaque no-op: an invitation for an address that already has an
// account sets nothing, answers the same 200 body, and the existing password still signs in.
//
// Everything stays in memory. No assertion message or log line prints an email, a password, a TOTP
// secret or a link token: those are credentials. Run on a freshly seeded stack (seed.sh rotates the
// seeded passwords and the TOTP factors are enrolled once); re-seed before a second run.
//
// Documented command (from deploy/selfhost, after the stack is up and seeded):
//   node --test --test-concurrency=1 staging-proofs/bff-invitation.test.mjs
// Environment: BP_STAGING_ORIGIN (default https://bp-staging.localhost:18443),
// BP_SEED_CREDENTIALS (default ./seed-credentials.local.env),
// BP_MAILPIT_URL (default http://127.0.0.1:8025).
import assert from 'node:assert/strict';
import { createHmac, randomBytes, randomUUID } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import http from 'node:http';
import https from 'node:https';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { invitationElevationBinding } from '../seed/first-school-onboarding.mjs';
import { webSessionClient } from '../seed/web-session-client.mjs';

const SELFHOST = join(dirname(fileURLToPath(import.meta.url)), '..');
const ORIGIN = process.env.BP_STAGING_ORIGIN ?? 'https://bp-staging.localhost:18443';
const MAILPIT = process.env.BP_MAILPIT_URL ?? 'http://127.0.0.1:8025';
const CREDS = process.env.BP_SEED_CREDENTIALS ?? join(SELFHOST, 'seed-credentials.local.env');
const CA_PATH = join(SELFHOST, 'staging', 'certs', 'ca.pem');
const COOKIE = '__Host-bp_session';
const TIMEOUT_MS = 20_000;
// Released copy of the setup ceremony success body (backend ceremony-catalogue).
const LINK_COMPLETED = 'Your password is set. Sign in with your new password.';
const LINK_INVALID_CODE = 'AUTH.CEREMONY.LINK_INVALID';
const INVITATION_ALREADY_ACCEPTED_CODE = 'IDENTITY.INVITATION.ALREADY_ACCEPTED';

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

// Browser same-origin proof the ceremony intake requires (backend/src/auth/bff-http-policy.helper.ts).
const sameOrigin = {
  Origin: ORIGIN,
  'Sec-Fetch-Site': 'same-origin',
  'Sec-Fetch-Mode': 'cors',
  'Sec-Fetch-Dest': 'empty',
};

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

/** Wait for one message addressed to `address` and return its full body. */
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
  throw new Error('no invitation mail arrived at the local sink');
}

/** The invitation token travels only inside the emailed URL fragment. */
function invocationToken(mail) {
  const body = String(mail?.Text ?? mail?.HTML ?? '');
  const found = /\/accept#t=([0-9a-f]{64})&purpose=setup/.exec(body);
  assert.ok(found, 'the delivered message carries no account-setup invitation link');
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

const errorCode = (res) => res.json?.error?.code ?? res.json?.code ?? res.json?.data?.code;

function envelope(res) {
  return { success: res.json?.success, data: res.json?.data };
}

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
/** Last TOTP step spent per factor key: one factor can back several sessions of one account. */
const lastStepByKey = new Map();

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

async function login(email, password) {
  const res = await request('POST', '/api/v1/auth/web-session/login', {
    headers: sameOrigin,
    body: { email, password },
  });
  assert.equal(res.status, 200, `login returned ${res.status}`);
  return res;
}

async function signInSession(email, password) {
  const first = await login(email, password);
  const session = webSessionClient(request, sameOrigin, {
    email,
    cookie: sessionCookie(first),
    csrf: first.json?.data?.csrfToken,
    factorRef: null,
    key: null,
  });
  assert.equal(typeof session.csrf, 'string', 'login returned no CSRF value');
  return session;
}

/**
 * Enrol, activate and verify one provider TOTP factor on this session and keep what a step-up
 * needs. The secret, codes and password stay in memory and are never printed.
 */
async function enrolAndChallenge(session, password) {
  const write = () => session.write();
  const enrol = await session.request('POST', '/api/v1/auth/web-session/mfa/enroll', {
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
  const verify = await session.request('POST', '/api/v1/auth/web-session/mfa/verify', {
    headers: write(),
    body: { factor_ref: factorRef, code: totp(key, activateStep) },
  });
  assert.equal(verify.status, 200, `mfa verify returned ${verify.status} ${errorCode(verify) ?? ''}`);
  assert.equal(verify.json?.data?.status, 'ACTIVATED', 'factor was not activated');
  if (verify.json?.data?.sessions_revoked) {
    const again = await login(session.email, password);
    session.cookie = sessionCookie(again);
    session.csrf = again.json?.data?.csrfToken;
  }
  // A code is accepted once per step, so the assurance challenge uses the next one.
  const challengeStep = await nextStep(activateStep);
  const challenge = await session.request('POST', '/api/v1/auth/web-session/mfa/challenge', {
    headers: write(),
    body: { factor_ref: factorRef, code: totp(key, challengeStep) },
  });
  assert.equal(challenge.status, 200, `mfa challenge returned ${challenge.status} ${errorCode(challenge) ?? ''}`);
  assert.equal(challenge.json?.data?.status, 'VERIFIED', 'challenge did not verify');
  session.factorRef = factorRef;
  session.key = key;
  lastStepByKey.set(key, challengeStep);
  return session;
}

/**
 * A session whose roles read is admitted: when the tenant MFA policy covers the account's role the
 * session enrols and verifies one TOTP factor first, so every later step can step up.
 */
async function signInWithMfa(email, password) {
  const session = await signInSession(email, password);
  const roles = await rolesOf(session.cookie);
  if (roles.status !== 403) return session;
  assert.equal(errorCode(roles), 'MFA_REQUIRED', `roles refused with ${errorCode(roles)}`);
  return enrolAndChallenge(session, password);
}

/** Purpose-bound step-up: current password plus a fresh TOTP code on the active factor. */
// binding: { bound_operation, idempotency_key, evidence_digest } for an
// operation-bound step-up (INV-SEC-268); empty for a purpose-only step-up.
async function elevate(session, purpose, password, binding = {}) {
  assert.ok(session.factorRef && session.key, 'the account has no activated factor to step up with');
  // A TOTP code is accepted once per 30 s step (replay protection), so a step-up
  // waits for a step after the last code this factor spent.
  const step = await nextStep(lastStepByKey.get(session.key) ?? currentStep() - 1);
  lastStepByKey.set(session.key, step);
  const res = await session.request('POST', '/api/v1/auth/web-session/elevate', {
    headers: session.write(),
    body: { purpose, password, factor_ref: session.factorRef, code: totp(session.key, step), ...binding },
  });
  assert.equal(res.status, 200, `elevate ${purpose} returned ${res.status} ${errorCode(res) ?? ''}`);
  return res.json?.data;
}

async function rolesOf(cookie) {
  return request('GET', '/api/v1/auth/roles', { headers: { ...sameOrigin, Cookie: cookie } });
}

/** The roles read, enrolling one TOTP factor first when the role now requires assurance. */
async function rolesForSession(session, password) {
  const roles = await rolesOf(session.cookie);
  if (roles.status !== 403) return roles;
  assert.equal(errorCode(roles), 'MFA_REQUIRED', `roles refused with ${errorCode(roles)}`);
  await enrolAndChallenge(session, password);
  return rolesOf(session.cookie);
}

async function tenantContextOf(cookie) {
  const res = await request('GET', '/api/v1/identity/contexts', {
    headers: { ...sameOrigin, Cookie: cookie },
  });
  assert.equal(res.status, 200, `contexts returned ${res.status} ${errorCode(res) ?? ''}`);
  const items = res.json?.data?.items ?? res.json?.data ?? [];
  assert.ok(Array.isArray(items) && items.length > 0, 'the seeded account has no tenant context');
  const withLeaf = items.find((i) => i?.tenant_id && i?.organization_id);
  assert.ok(withLeaf, 'the seeded account has no leaf school context');
  return { tenantId: withLeaf.tenant_id, leafSchoolId: withLeaf.organization_id };
}

async function setupLink(token, contactEmail, password) {
  return request('POST', '/api/v1/auth/web-session/setup/complete', {
    headers: sameOrigin,
    body: {
      token,
      contact_email: contactEmail,
      new_password: password,
      intent_id: randomUUID(),
    },
  });
}

async function acceptInvitation(session, token) {
  return session.request('POST', '/api/v1/identity/invitations/accept', {
    headers: session.write(),
    body: { intent_id: randomUUID(), token },
  });
}

const creds = loadCredentials();
const operatorEmail = creds.get('SYNTH_OPERATOR_EMAIL');
const operatorPassword = creds.get('SYNTH_OPERATOR_PASSWORD');
const adminEmail = creds.get('SYNTH_ADMIN_EMAIL');
const adminPassword = creds.get('SYNTH_ADMIN_PASSWORD');
const teacherEmail = creds.get('SYNTH_TEACHER_EMAIL');
const teacherPassword = creds.get('SYNTH_TEACHER_PASSWORD');

// The body the setup ceremony answered for a freshly created subject; the
// existing-account test compares its own answer against it byte for byte.
let freshSetupEnvelope = null;
// The administrator's session, reused by the second test (its factor is live).
let adminSession = null;

test('invitation acceptance: operator grants the admin, admin invites a teacher, the invitee sets a password and the setup grants the role', async (t) => {
  assert.ok(operatorEmail && operatorPassword, 'credentials for OPERATOR are missing from the seed file');
  assert.ok(adminEmail && adminPassword, 'credentials for ADMIN are missing from the seed file');

  // 1. The admin's own (pre-grant) session tells us the tenant and leaf school the invitation targets.
  const adminFirst = await signInWithMfa(adminEmail, adminPassword);
  const { tenantId, leafSchoolId } = await tenantContextOf(adminFirst.cookie);

  // 2. The platform operator invites the first administrator of that leaf (OWNER-INVITE-001:
  //    the operator invites the bootstrap administrator; TOTP step-up for a role-grant change).
  const operator = await signInWithMfa(operatorEmail, operatorPassword);
  //    INV-SEC-268: the step-up is bound to this one invitation body; the server refuses an unbound one.
  const adminInviteBody = { intent_id: randomUUID(), leaf_school_id: leafSchoolId, contact_email: adminEmail };
  await elevate(operator, 'PLATFORM_ROLE_GRANT', operatorPassword, {
    bound_operation: 'identity.platform_administrator.invitation_issue',
    ...invitationElevationBinding(tenantId, adminInviteBody),
  });
  // Delivery completes before the 201, so the sink is cleared before issuing.
  await clearMail();
  const adminInvite = await operator.request(
    'POST',
    `/api/v1/platform/tenants/${tenantId}/administrator-invitations`,
    { headers: operator.write(), body: adminInviteBody },
  );
  assert.equal(adminInvite.status, 201, `admin invitation returned ${adminInvite.status} ${errorCode(adminInvite) ?? ''}`);

  // The admin already has an account, so this link only needs acceptance.
  const adminMail = await waitForMailFor(adminEmail);
  const adminToken = invocationToken(adminMail);
  const adminAccept = await acceptInvitation(adminFirst, adminToken);
  assert.equal(adminAccept.status, 200, `admin acceptance returned ${adminAccept.status} ${errorCode(adminAccept) ?? ''}`);
  assert.equal(typeof adminAccept.json?.data?.grant_id, 'string', 'acceptance returned no grant');

  // 3. The administrator now holds school_administrator and can invite a teacher.
  await elevate(adminFirst, 'ROLE_GRANT', adminPassword);
  adminSession = adminFirst;
  const invitee = `invitee-${randomUUID()}@example.org`;
  const newPassword = `Invited-${randomBytes(9).toString('base64url')}!9a`;
  await clearMail();
  const issue = await adminFirst.request('POST', '/api/v1/identity/invitations', {
    headers: adminFirst.write(),
    body: {
      intent_id: randomUUID(),
      organization_id: leafSchoolId,
      contact_email: invitee,
      capability_ceiling_ref: 'ceiling:teacher',
    },
  });
  assert.equal(issue.status, 201, `invitation issue returned ${issue.status} ${errorCode(issue) ?? ''}`);

  // 4. The one emailed link is the ACCOUNT_SETUP ceremony URL carrying the invitation token.
  const mail = await waitForMailFor(invitee);
  assert.match(String(mail.Subject ?? ''), /password/i, 'the invitation mail has no password subject');
  const token = invocationToken(mail);

  // 5. The setup step creates the provider subject (no provider user existed at issue time).
  const setup = await setupLink(token, invitee, newPassword);
  assert.equal(setup.status, 200, `setup complete returned ${setup.status} ${errorCode(setup) ?? ''}`);
  assert.equal(setup.json?.data?.message, LINK_COMPLETED);
  freshSetupEnvelope = envelope(setup);

  // 6. setup/complete consumed the invitation and wrote the grant itself
  //    (backend/src/auth/web-ceremonies/first-school-invitation-setup.helper.ts, acceptIdentityInvitation
  //    inside completeClaim). The invitee signs in through the BFF and the grant is already there,
  //    before any accept call.
  const inviteeSession = await signInWithMfa(invitee, newPassword);
  const status = await inviteeSession.request('GET', '/api/v1/auth/web-session/status', {
    headers: { ...sameOrigin, Cookie: inviteeSession.cookie },
  });
  assert.equal(status.status, 200, `status returned ${status.status} for the invitee session`);

  // 7. The invitee's roles carry the invited role (this is what the dashboard reads).
  const roles = await rolesForSession(inviteeSession, newPassword);
  assert.equal(roles.status, 200, `roles returned ${roles.status} ${errorCode(roles) ?? ''}`);
  assert.ok(
    Array.isArray(roles.json?.data?.roles) && roles.json.data.roles.includes('teacher'),
    'roles response does not include the invited teacher role written by setup',
  );

  // 8. Only the consuming grant holder learns that this invitation was already accepted.
  const replayAccept = await acceptInvitation(inviteeSession, token);
  assert.equal(replayAccept.status, 409, `a spent invitation answered ${replayAccept.status}`);
  assert.equal(errorCode(replayAccept), INVITATION_ALREADY_ACCEPTED_CODE);
  assert.equal(replayAccept.json?.data?.grant_id, undefined, 'a refused acceptance returned a grant');

  // 9. The setup link replayed by the subject that claimed it is a no-op success (same-claim
  //    replay: no credential, grant or audit side effect), so a different password sets nothing.
  const replayPassword = `Replayed-${randomBytes(9).toString('base64url')}!9a`;
  const replayLink = await setupLink(token, invitee, replayPassword);
  assert.equal(replayLink.status, 200, `a same-claim setup replay answered ${replayLink.status} ${errorCode(replayLink) ?? ''}`);
  assert.deepEqual(envelope(replayLink), freshSetupEnvelope);
  const replayedLogin = await request('POST', '/api/v1/auth/web-session/login', {
    headers: sameOrigin,
    body: { email: invitee, password: replayPassword },
  });
  assert.equal(replayedLogin.status, 401, `a setup replay changed the password (${replayedLogin.status})`);
  // The same link under any other address is the generic invalid-link refusal.
  const otherContact = await setupLink(token, `other-${randomUUID()}@example.org`, replayPassword);
  assert.equal(otherContact.status, 400, `the spent link for another address answered ${otherContact.status}`);
  assert.equal(errorCode(otherContact), LINK_INVALID_CODE);
  t.diagnostic('setup granted the invited role; the holder sees ALREADY_ACCEPTED; a setup replay changed nothing');
});

test('an invitation for an address that already has an account sets nothing and answers identically', async () => {
  assert.ok(teacherEmail && teacherPassword, 'credentials for TEACHER are missing from the seed file');
  assert.ok(freshSetupEnvelope, 'the fresh-subject setup answer was not recorded by the previous test');

  // The admin (school_administrator since the previous test) invites the seeded teacher, who
  // already holds a provider account.
  const admin = adminSession;
  assert.ok(admin, 'the administrator session from the previous test is missing');
  const { leafSchoolId } = await tenantContextOf(admin.cookie);
  await elevate(admin, 'ROLE_GRANT', adminPassword);
  await clearMail();
  const issue = await admin.request('POST', '/api/v1/identity/invitations', {
    headers: admin.write(),
    body: {
      intent_id: randomUUID(),
      organization_id: leafSchoolId,
      contact_email: teacherEmail,
      capability_ceiling_ref: 'ceiling:teacher',
    },
  });
  assert.equal(issue.status, 201, `invitation issue returned ${issue.status} ${errorCode(issue) ?? ''}`);

  const mail = await waitForMailFor(teacherEmail);
  const token = invocationToken(mail);

  // The setup answer is the same body the fresh subject received: no account oracle.
  const attempt = `Attempted-${randomBytes(9).toString('base64url')}!9a`;
  const setup = await setupLink(token, teacherEmail, attempt);
  assert.equal(setup.status, 200, `setup complete returned ${setup.status} ${errorCode(setup) ?? ''}`);
  assert.deepEqual(envelope(setup), freshSetupEnvelope);

  // Nothing was set: the seeded password still signs in and the attempted one does not.
  const unchanged = await request('POST', '/api/v1/auth/web-session/login', {
    headers: sameOrigin,
    body: { email: teacherEmail, password: teacherPassword },
  });
  assert.equal(unchanged.status, 200, `the existing password answered ${unchanged.status}`);
  const attempted = await request('POST', '/api/v1/auth/web-session/login', {
    headers: sameOrigin,
    body: { email: teacherEmail, password: attempt },
  });
  assert.equal(attempted.status, 401, `the setup step changed an existing password (${attempted.status})`);
});
