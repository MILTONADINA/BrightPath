// INV-AUTHZ-170 / INV-AUTHZ-176: setup is neutral for existing accounts.
// Only the server's grant-holder replay outcome may bypass an acceptance refusal.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
const read = (path) => readFileSync(join(REPO, path), 'utf8');
const PAGE = 'apps/portal/src/pages/identity/IdentityAcceptInvitationPage.tsx';
const MAPPER = 'apps/portal/src/lib/api/identity/identity-error-map.ts';

export function serverSetupContract() {
  const setup = read('backend/src/auth/web-ceremonies/first-school-invitation-setup.helper.ts');
  const accept = read('backend/src/identity/identity-invitation-accept.helper.ts');
  const codes = read('backend/src/common/errors/error-codes.ts');
  const code = codes.match(/IDENTITY_INVITATION_ALREADY_ACCEPTED\s*=\s*'([^']+)'/)?.[1];
  const status = codes.match(/\[ErrorCode\.IDENTITY_INVITATION_ALREADY_ACCEPTED\]:\s*(\d+)/)?.[1];
  return {
    setupGrants: /await acceptIdentityInvitation\(/.test(setup),
    holderReplay: /reason === 'replayed'[\s\S]*?invitationAlreadyAcceptedByCaller\(/.test(accept) &&
      /ErrorCode\.IDENTITY_INVITATION_ALREADY_ACCEPTED/.test(accept),
    code, status: Number(status),
  };
}

const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
function setupTokens(source) {
  const ids = new Set();
  for (const m of source.matchAll(/\bsetupLink\(\s*(\w+)/g)) ids.add(m[1]);
  for (const m of source.matchAll(/setup\/complete['"`][\s\S]{0,300}?\btoken\b(?:\s*:\s*(\w+))?/g)) ids.add(m[1] ?? 'token');
  return ids;
}

export function checkClient(source, contract) {
  const findings = [];
  const constants = [...source.matchAll(/const\s+(\w+)\s*=\s*['"]([^'"]+)['"]/g)]
    .filter((m) => m[2] === contract.code).map((m) => m[1]);
  const codeRefs = [escape(`'${contract.code}'`), escape(`"${contract.code}"`), ...constants.map(escape)].join('|');
  for (const id of setupTokens(source)) {
    const calls = new RegExp(`const\\s+(\\w+)\\s*=\\s*await\\s+(?:\\w*[aA]cceptInvitation\\([^)]*\\b${escape(id)}\\b[^)]*\\)|[\\w.]+\\(\\s*'POST'\\s*,\\s*'[^']*/identity/invitations/accept'[\\s\\S]{0,200}?\\btoken\\b(?:\\s*:\\s*${escape(id)}\\b)?)`, 'g');
    for (const m of source.matchAll(calls)) {
      const result = escape(m[1]);
      const tail = source.slice(m.index + m[0].length, m.index + m[0].length + 900);
      const status = new RegExp(`\\b${result}\\.status\\s*,\\s*${contract.status}\\b`).test(tail);
      const code = new RegExp(`errorCode\\(${result}\\)\\s*,\\s*(?:${codeRefs})`).test(tail);
      if (!status || !code) findings.push(`accept after setup on ${id} must assert ${contract.status} and the server's grant-holder code`);
    }
  }
  return findings;
}

export function checkPortalSource(source, mapper, contract) {
  const findings = [];
  if (!/completeInvitationSetup\(/.test(source)) return findings;
  if (!/await acceptAndRebind\(\);/.test(source) ||
    !/setMfaResume\(\(\) => \(\) => void acceptAndRebind\(\)\);/.test(source) ||
    /requiresInvitationAccept/.test(source)) {
    findings.push('setup must always reach acceptAndRebind, regardless of tenant shape');
  }
  if (!/await accept\.mutateAsync\(\)/.test(source) || !/await acceptIdentityInvitation\(/.test(source)) {
    findings.push('setup must execute the accept API call');
  }
  if (!/if \(!setup \|\| !isInvitationAlreadyAccepted\(error\)\) throw error;/.test(source)) {
    findings.push('only setup ALREADY_ACCEPTED may bypass the refusal');
  }
  if (!mapper.includes(`=== "${contract.code}"`)) findings.push('success discriminator must be the registered server code');
  return findings;
}

function filesUnder(dir) {
  const files = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === 'node_modules' || entry.name === '.git') continue;
    const path = join(dir, entry.name);
    if (entry.isDirectory()) files.push(...filesUnder(path));
    else if (/\.(mjs|cjs|js|ts)$/.test(path)) files.push(path);
  }
  return files;
}

test('server precondition: setup grants and only an owned replay has the distinct registered 409', () => {
  const contract = serverSetupContract();
  assert.equal(contract.setupGrants, true);
  assert.equal(contract.holderReplay, true);
  assert.equal(typeof contract.code, 'string');
  assert.equal(contract.status, 409);
});

test('client class check rejects bare 200 and bare 409, accepts the server-derived outcome', () => {
  const contract = serverSetupContract();
  const prefix = 'await setupLink(token, e, p);\nconst again = await acceptInvitation(s, token);\n';
  for (const tail of ['assert.equal(again.status, 200);', 'assert.equal(again.status, 409);',
    "assert.equal(again.status, 409); assert.equal(errorCode(again), 'IDENTITY.INVITATION.REFUSED');"]) {
    assert.notDeepEqual(checkClient(prefix + tail, contract), []);
  }
  assert.deepEqual(checkClient(prefix + `assert.equal(again.status, ${contract.status}); assert.equal(errorCode(again), '${contract.code}');`, contract), []);
  assert.deepEqual(checkClient(prefix + `if (again.status !== 200) { assert.equal(again.status, ${contract.status}); assert.equal(errorCode(again), '${contract.code}'); }`, contract), []);
  assert.deepEqual(checkClient('const accepted = await acceptInvitation(s, other); assert.equal(accepted.status, 200);', contract), []);
});

test('every deploy and portal e2e post-setup accept client asserts the grant-holder outcome', () => {
  const contract = serverSetupContract();
  const findings = [];
  const scanned = [];
  for (const root of ['deploy', 'apps/portal/e2e']) for (const file of filesUnder(join(REPO, root))) {
    if (file === fileURLToPath(import.meta.url)) continue;
    const source = readFileSync(file, 'utf8');
    if (!setupTokens(source).size) continue;
    scanned.push(relative(REPO, file));
    findings.push(...checkClient(source, contract).map((f) => `${relative(REPO, file)}: ${f}`));
  }
  assert.ok(scanned.includes('deploy/selfhost/staging-proofs/bff-invitation.test.mjs'));
  assert.deepEqual(findings, []);
});

test('portal class check catches skipped accept and generic-refusal-as-success mutations', () => {
  const source = read(PAGE);
  const mapper = read(MAPPER);
  const contract = serverSetupContract();
  assert.deepEqual(checkPortalSource(source, mapper, contract), []);
  for (const mutated of [source.replace('await acceptAndRebind();', 'await finish();'),
    source.replace('void acceptAndRebind()', 'void finish()'),
    source.replace('await accept.mutateAsync()', 'await finish()'),
    source.replace('!isInvitationAlreadyAccepted(error)', 'false')]) {
    assert.notDeepEqual(checkPortalSource(mutated, mapper, contract), []);
  }
  assert.notDeepEqual(checkPortalSource(source, mapper.replace(contract.code, 'IDENTITY.INVITATION.REFUSED'), contract), []);
});

test('portal setup always accepts and discriminates only the server-derived already-accepted code', () => {
  assert.deepEqual(checkPortalSource(read(PAGE), read(MAPPER), serverSetupContract()), []);
});

test('e2e assertions restored: setup response sets no session cookie; same subject across independent sessions (2 of 2)', () => {
  const journey = read('apps/portal/e2e/list-a-recovery-acceptance.spec.ts');
  const helper = read('apps/portal/e2e/list-a-unbound-principal.ts');
  const intact = (page, boundary) =>
    /await setupResponse\.allHeaders\(\)/.test(page) &&
    /not\.toContain\(SESSION_COOKIE\)/.test(page) &&
    /browser\.newContext\(\{ baseURL \}\)/.test(boundary) &&
    /submitSignInForm\(page, invitee\.email, invitee\.password\)/.test(boundary) &&
    /expectSetupInviteeBoundaries\(browser, baseURL, invitee\)/.test(page) &&
    /expect\(inviteeId,[^\n]+\.toBe\(boundSubjectId\)/.test(page);
  assert.equal(intact(journey, helper), true);
  assert.equal(intact(journey.replace('await setupResponse.allHeaders()', '{}'), helper), false);
  assert.equal(intact(journey, helper.replace('browser.newContext({ baseURL })', 'page.context()')), false);
});
