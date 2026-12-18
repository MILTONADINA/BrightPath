// INV-AUTHZ-170 class check (2026-12-17): since db2a285057 the server's setup/complete consumes the
// invitation and writes the grant itself, so the same subject's later invitations/accept is the generic
// refusal. A seed/fixture/proof client that still runs "setup, then accept expecting success" asserts a
// contract the server no longer has (staging proof bff-invitation.test.mjs steps 6 and 8 did).
// The rule is DERIVED from the backend source: if setup ever stops granting, the precondition test fails
// so the rule is revisited instead of silently passing.
// 2026-12-17: the portal's own setup page still called accept after setup (a new invitee saw the refusal
// right after a successful setup), so apps/portal/src is scanned too, with a portal-shaped rule below.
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

// Portal source (.ts/.tsx, tests excluded): from each completeInvitationSetup( call to the end of its
// enclosing function, every accept reference (accept.mutate*, acceptAndRebind, acceptIdentityInvitation...)
// must sit on a line that asks the server-derived guard. Comments and string literals are ignored.
const PORTAL_ROOT = 'apps/portal/src';
const PORTAL_PAGE = 'apps/portal/src/pages/identity/IdentityAcceptInvitationPage.tsx';
const PORTAL_GUARD_FILE = 'apps/portal/src/lib/web-session/invitation-setup-client.ts';
const PORTAL_GUARD = 'requiresInvitationAccept';
const ACCEPT_REF = new RegExp(`\\b(?!${PORTAL_GUARD}\\b)(?:accept\\w*|\\w*[a-z]Accept\\w*)\\b`);

const stripCode = (line) =>
  line.replace(/\/\/.*$/, '').replace(/"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|`(?:[^`\\]|\\.)*`/g, '""');

/** Findings: an accept reachable on a portal setup path without the server-derived guard on its line. */
export function checkPortalSource(source) {
  const findings = [];
  for (const m of source.matchAll(/\bcompleteInvitationSetup\(/g)) {
    const rest = source.slice(m.index);
    const end = rest.search(/\n {0,2}\};?[ \t]*(?:\n|$)/);
    const lines = (end === -1 ? rest : rest.slice(0, end)).split('\n');
    for (const line of lines) {
      const code = stripCode(line);
      if (ACCEPT_REF.test(code) && !code.includes(`${PORTAL_GUARD}(`)) {
        findings.push(`accept after setup/complete without ${PORTAL_GUARD}(): ${line.trim()}`);
      }
    }
  }
  return findings;
}

function filesUnder(dir, ext = /\.(mjs|cjs|js|ts)$/) {
  const out = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === 'node_modules' || entry.name === '.git') continue;
    const path = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...filesUnder(path, ext));
    else if (entry.isFile() && ext.test(entry.name)) out.push(path);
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

test('portal class check: flags an accept on the setup path without the guard, quiet on the guard line and on accept-only', () => {
  const stale = [
    // The pre-fix page shape: sign in after setup, then accept unconditionally (with and without MFA first).
    '  const submitSetup = async () => {\n    const outcome = await completeInvitationSetup(token, email, password);\n' +
      '    const principal = await webSessionLogin(email, password);\n' +
      '    if (principal.mfaRequired) {\n      setMfaResume(() => () => void acceptAndRebind());\n      return;\n    }\n' +
      '    await acceptAndRebind();\n  };\n',
    '  const go = async () => {\n    await completeInvitationSetup(token, email, password);\n    await accept.mutateAsync();\n  };\n',
    '  const go = async () => {\n    await completeInvitationSetup(token, email, password);\n' +
      '    await acceptIdentityInvitation({ intent_id: i, token });\n  };\n',
  ];
  for (const text of stale) assert.notDeepEqual(checkPortalSource(text), [], `not flagged: ${text}`);
  const good = [
    '  const submitSetup = async () => {\n    await completeInvitationSetup(token, email, password);\n' +
      '    const principal = await webSessionLogin(email, password);\n' +
      `    const next = ${PORTAL_GUARD}(principal) ? acceptAndRebind : finish;\n    await next();\n  };\n` +
      '  const onAccept = () => accept.mutate();\n',
    // Copy and comments that mention acceptance are not calls.
    '  const go = async () => {\n    await completeInvitationSetup(token, email, password);\n' +
      '    // accept is owed only for an existing account\n    setLabel("Set password & accept invitation");\n  };\n',
  ];
  for (const text of good) assert.deepEqual(checkPortalSource(text), [], `flagged: ${text}`);
});

test('every apps/portal/src source keeps accept off the setup path unless the server-derived guard asks for it', () => {
  // The guard is the server's fact: setup binds a new subject's tenant, so only a tenantless principal still owes accept.
  assert.match(
    readFileSync(join(REPO, PORTAL_GUARD_FILE), 'utf8'),
    new RegExp(`export function ${PORTAL_GUARD}\\([^)]*\\)[^{]*\\{\\s*return principal\\.tenantId === null;\\s*\\}`),
  );
  const scanned = [];
  const bad = [];
  for (const file of filesUnder(join(REPO, PORTAL_ROOT), /\.(ts|tsx)$/)) {
    const name = relative(REPO, file);
    if (/(^|\/)(tests|__tests__)\/|\.(test|spec)\.tsx?$/.test(name)) continue;
    const text = readFileSync(file, 'utf8');
    if (!/\bcompleteInvitationSetup\(/.test(text)) continue;
    scanned.push(name);
    for (const f of checkPortalSource(text)) bad.push(`${name}: ${f}`);
  }
  // Non-vacuous: the accept page runs setup and still has the accept-only path.
  assert.ok(scanned.includes(PORTAL_PAGE), `scanned: ${scanned.join(', ')}`);
  assert.deepEqual(bad, []);
});
