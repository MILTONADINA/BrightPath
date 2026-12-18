// INV-AUTHZ-170 class check (2026-12-17): since db2a285057 the server's setup/complete consumes the
// invitation and writes the grant itself, so the same subject's later invitations/accept is the generic
// refusal. A seed/fixture/proof client that still runs "setup, then accept expecting success" asserts a
// contract the server no longer has (staging proof bff-invitation.test.mjs steps 6 and 8 did).
// The rule is DERIVED from the backend source: if setup ever stops granting, the precondition test fails
// so the rule is revisited instead of silently passing.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
const SETUP_HELPER = 'backend/src/auth/web-ceremonies/first-school-invitation-setup.helper.ts';
const ACCEPT_HELPER = 'backend/src/identity/identity-invitation-accept.helper.ts';
const ERROR_CODES = 'backend/src/common/errors/error-codes.ts';
const CLIENT_ROOTS = ['deploy', 'apps/portal/e2e'];

/** The server contract, read from source: does setup grant, and what does a repeat accept answer? */
export function serverSetupContract(root = REPO) {
  const setup = readFileSync(join(root, SETUP_HELPER), 'utf8');
  const accept = readFileSync(join(root, ACCEPT_HELPER), 'utf8');
  const codes = readFileSync(join(root, ERROR_CODES), 'utf8');
  const setupGrants = /\bawait acceptIdentityInvitation\(/.test(setup);
  const replayRefused = /if \(consumed\) return replayed \? 'replayed' : 'consumed';/.test(accept);
  const status = codes.match(/\[ErrorCode\.IDENTITY_INVITATION_REFUSED\]:\s*(\d{3})/);
  return { setupGrants, replayRefused, refusalStatus: status ? Number(status[1]) : null };
}

const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Identifiers a client passes as the token of a setup/complete call. */
function setupTokens(source) {
  const ids = new Set();
  for (const m of source.matchAll(/\bsetupLink\(\s*(\w+)/g)) ids.add(m[1]);
  for (const m of source.matchAll(/setup\/complete['"`][\s\S]{0,300}?\btoken\b(?:\s*:\s*(\w+))?/g)) ids.add(m[1] ?? 'token');
  return ids;
}

/** Findings: an accept on a setup token whose result is not asserted as the server's refusal status. */
export function checkClient(source, refusalStatus) {
  const findings = [];
  for (const id of setupTokens(source)) {
    const acceptCall = new RegExp(
      `const\\s+(\\w+)\\s*=\\s*await\\s+(?:\\w*[aA]cceptInvitation\\([^)]*\\b${escape(id)}\\b[^)]*\\)` +
        `|[\\w.]+\\(\\s*'POST'\\s*,\\s*'[^']*/identity/invitations/accept'[\\s\\S]{0,200}?\\btoken\\b(?:\\s*:\\s*${escape(id)}\\b)?)`,
      'g',
    );
    for (const m of source.matchAll(acceptCall)) {
      const result = escape(m[1]);
      const expectsSuccess = new RegExp(`\\b${result}\\.status\\s*(?:,\\s*20\\d\\b|[!=]==\\s*20\\d\\b)`).test(source);
      const expectsRefusal = new RegExp(`\\b${result}\\.status\\s*,\\s*${refusalStatus}\\b`).test(source);
      if (expectsSuccess || !expectsRefusal) {
        findings.push(`accept after setup/complete on token '${id}' (${m[1]}) must assert the server's ${refusalStatus} refusal: setup already consumed the invitation and wrote the grant`);
      }
    }
  }
  return findings;
}

function filesUnder(dir) {
  const out = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === 'node_modules' || entry.name === '.git') continue;
    const path = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...filesUnder(path));
    else if (entry.isFile() && /\.(mjs|cjs|js|ts)$/.test(entry.name)) out.push(path);
  }
  return out;
}

test('server precondition: setup/complete grants, and a repeat accept by the same subject is the generic refusal', () => {
  const contract = serverSetupContract();
  assert.equal(contract.setupGrants, true, `${SETUP_HELPER} no longer calls acceptIdentityInvitation: revisit this rule`);
  assert.equal(contract.replayRefused, true, `${ACCEPT_HELPER} no longer refuses a same-subject replay: revisit this rule`);
  assert.equal(contract.refusalStatus, 409);
});

test('class check: flags setup-then-accept expecting success (or no refusal), quiet on the refusal and on accept-only tokens', () => {
  const refusal = serverSetupContract().refusalStatus;
  const stale = [
    "await setupLink(token, a, p);\nconst accepted = await acceptInvitation(s, token);\nassert.equal(accepted.status, 200);",
    "await setupLink(token, a, p);\nconst accepted = await acceptInvitation(s, token);\nassert.ok(accepted);",
    "await request('POST', '/api/v1/auth/web-session/setup/complete', { body: { token, contact_email: e } });\n" +
      "const acc = await session.request('POST', '/api/v1/identity/invitations/accept', { body: { intent_id: i, token } });\n" +
      'if (acc.status !== 200) throw new Error();',
  ];
  for (const text of stale) assert.notDeepEqual(checkClient(text, refusal), [], `not flagged: ${text}`);
  const good = [
    "await setupLink(token, a, p);\nconst again = await acceptInvitation(s, token);\nassert.equal(again.status, 409);",
    // An existing account accepts its own invitation without setup: success is the contract there.
    "const adminAccept = await acceptInvitation(s, adminToken);\nassert.equal(adminAccept.status, 200);\nawait setupLink(token, a, p);",
  ];
  for (const text of good) assert.deepEqual(checkClient(text, refusal), [], `flagged: ${text}`);
});

test('every deploy/** and apps/portal/e2e/** client asserts the refusal for an accept after setup', () => {
  const refusal = serverSetupContract().refusalStatus;
  const scanned = [];
  const bad = [];
  for (const root of CLIENT_ROOTS) {
    for (const file of filesUnder(join(REPO, root))) {
      const name = relative(REPO, file);
      // This detector's own planted samples are not a client.
      if (name === relative(REPO, fileURLToPath(import.meta.url))) continue;
      const text = readFileSync(file, 'utf8');
      if (!setupTokens(text).size) continue;
      scanned.push(name);
      for (const f of checkClient(text, refusal)) bad.push(`${name}: ${f}`);
    }
  }
  // Non-vacuous: the staging BFF proof runs setup then accept on the same token.
  assert.ok(scanned.includes('deploy/selfhost/staging-proofs/bff-invitation.test.mjs'), `scanned: ${scanned.join(', ')}`);
  assert.ok(/acceptInvitation\(inviteeSession, token\)/.test(readFileSync(join(REPO, 'deploy/selfhost/staging-proofs/bff-invitation.test.mjs'), 'utf8')));
  assert.deepEqual(bad, []);
});
