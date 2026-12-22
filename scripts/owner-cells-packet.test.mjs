// Spec clause: INV-AUTHZ-323. The owner-cells packet
// (docs/evidence/owner-cells-packet-20261218) changes exactly the three
// owner-only register cells, only in the files its rebind needs, and its apply
// script changes nothing unless the commit that wrote the receipt's ACCEPT
// carries a valid SSH signature of the owner key and the receipt names the
// exact patch, helper and pre-patch register bytes. A Status line is never
// trusted. Fixtures are throwaway repositories built from this WORKING TREE
// (not HEAD), signed with throwaway keys; the owner's key is never used.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { chmodSync, cpSync, mkdirSync, readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { mkdtempSync } from './test-temp-root.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const PACKET = 'docs/evidence/owner-cells-packet-20261218';
const PATCH = readFileSync(join(root, PACKET, 'cells.patch'), 'utf8');
const REGISTER = 'docs/product/PRODUCT_REQUIREMENT_REGISTER.csv';
const RECEIPT = 'docs/product/receipts/OWNER-CELLS-FIRST-SCHOOL-20261218.draft.md';
const VERIFIER = 'scripts/owner-cells-accept.py';
const A4 = 'scripts/sign-adr007-amendment-4.py';
const APPLY = `${PACKET}/apply-after-owner-decision.sh`;
const DRAFT = 'Status: DRAFT — NOT ACCEPTED, NOT SIGNED.';
const ACCEPTED = 'Status: ACCEPTED BY THE OWNER 2026-12-18 CST — SIGNED (document decision only; activates nothing).'
  + '\n\nDraft status before the decision: DRAFT — NOT ACCEPTED, NOT SIGNED.';
const SETTLED = [
  ['BP-INVITATION-ISSUE-001', 'BP_GLOBAL_AC_005'],
  ['BP-ACADEMIC-LEVEL-001', 'BP_GLOBAL_AC_005'],
  ['BP-ACADEMIC-LEVEL-001', 'BP_GLOBAL_AC_006'],
];
const FILES = [
  'backend/src/common/full-platform-coverage-register.ts',
  'backend/src/identity/identity-FR-005-FR-008.spec.ts',
  'backend/src/identity/identity-feature-21-fr-008-applicability.repo-contract.test.ts',
  'backend/src/identity/identity-requirement-gate.ts',
  'backend/src/locale-policy/feature-24-fr-008-applicability.repo-contract.test.ts',
  'backend/src/locale-policy/locale-policy-operations.catalogue.ts',
  'backend/src/locale-policy/locale-policy.FR-008.spec.ts',
  'backend/src/release-authority/first-school-journey-cells.inv-authz-191.spec.ts',
  'backend/src/release-authority/manifest-admission-class.inv-authz-190.spec.ts',
  'backend/src/release-authority/runtime-operation-admission.helper.spec.ts',
  'backend/src/release-authority/staging-boot-policy.loader.spec.ts',
  'docs/product/BLUEPRINT_RECONCILIATION_TASKS.json',
  REGISTER,
  'docs/product/receipts/PROFILE-R2-FIRST_SCHOOL_PORTAL_V1.md',
  'docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1_SUBSET_RECONCILIATION.json',
  'docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1_SUBSET_RECONCILIATION.md',
  'docs/product/release-profiles/k14-tools/reconcile.py',
  'features/feature-21-identity-relationships.md',
  'features/feature-24-locale-policy.md',
  'scripts/sign-owner-receipt.py',
];

function filesOf(patch) {
  return [...patch.matchAll(/^diff --git a\/(\S+) b\/(\S+)$/gm)].map((m) => {
    assert.equal(m[1], m[2], 'no rename or copy');
    return m[1];
  });
}

function registerHunk(patch) {
  const start = patch.indexOf(`diff --git a/${REGISTER} b/${REGISTER}`);
  assert.notEqual(start, -1, 'the patch changes the register');
  const next = patch.indexOf('\ndiff --git ', start + 1);
  const body = patch.slice(start, next === -1 ? undefined : next).split('\n');
  return {
    removed: body.filter((l) => l.startsWith('-') && !l.startsWith('---')).map((l) => l.slice(1)),
    added: body.filter((l) => l.startsWith('+') && !l.startsWith('+++')).map((l) => l.slice(1)),
  };
}

test('the patch touches exactly the files the cells and their rebind need', () => {
  // Never the owner receipt: only the owner's signing ceremony writes it.
  assert.deepEqual(filesOf(PATCH).sort(), [...FILES].sort());
});

test('the register changes in exactly the three owner cells, PENDING to APPLIES', () => {
  const header = readFileSync(join(root, REGISTER), 'utf8').split('\n')[0].split(',');
  const { removed, added } = registerHunk(PATCH);
  assert.equal(removed.length, 2);
  assert.equal(added.length, 2);
  const changed = [];
  removed.forEach((line, i) => {
    const before = line.split(',');
    const after = added[i].split(',');
    assert.equal(after.length, before.length);
    assert.equal(after[3], before[3]);
    // Cell columns are the trailing ones; the id column has no comma.
    const offset = before.length - header.length;
    before.forEach((value, j) => {
      if (value === after[j]) return;
      changed.push([before[3], header[j - offset], value, after[j]]);
    });
  });
  assert.deepEqual(
    changed.sort(),
    SETTLED.map(([row, col]) => [row, col, 'PENDING', 'APPLIES']).sort(),
  );
  // The register holds the PENDING lines until the patch is applied, and the
  // APPLIES lines only under the owner's accepted receipt.
  const register = readFileSync(join(root, REGISTER), 'utf8').split('\n');
  const applied = added.every((line) => register.includes(line));
  assert.equal(applied ? true : removed.every((line) => register.includes(line)), true);
  if (applied) {
    // Applied cells stand only on a verified owner-signed ACCEPT, never on the Status line.
    const run = spawnSync('python3', ['-I', join(root, VERIFIER), 'signed'], { cwd: root, encoding: 'utf8' });
    assert.equal(run.status, 0, run.stdout + run.stderr);
  }
});


function hunkOf(patch, file) {
  const start = patch.indexOf(`diff --git a/${file} b/${file}`);
  assert.notEqual(start, -1, `the patch changes ${file}`);
  const next = patch.indexOf('\ndiff --git ', start + 1);
  return patch.slice(start, next === -1 ? undefined : next).split('\n')
    .filter((l) => /^[-+]/.test(l) && !/^(---|\+\+\+) /.test(l));
}

test('the runtime tables re-key only the settled rows; reconcile.py trusts only the signature verifier', () => {
  // Admission code: identity rebinds only row 10's settled cell, locale-policy only row 16; row 17 stays.
  assert.deepEqual(hunkOf(PATCH, 'backend/src/identity/identity-requirement-gate.ts').filter((l) => !l.startsWith('+//')),
    ['+const OWNER_SETTLED_ALL_APPLIES = cells([]);', '-    INVITATION_PENDING_005,', '+    OWNER_SETTLED_ALL_APPLIES,']);
  const locale = hunkOf(PATCH, 'backend/src/locale-policy/locale-policy-operations.catalogue.ts').filter((l) => !l.startsWith('+//'));
  assert.deepEqual(locale.filter((l) => /BP-[A-Z]/.test(l)),
    ["-  'BP-ACADEMIC-LEVEL-001': ATOMIC,", "+  'BP-ACADEMIC-LEVEL-001': OWNER_SETTLED_ALL_APPLIES,"]);
  assert.equal(locale.length, 3);
  // The patched reconciliation accepts the receipt only through the verifier, never a Status prefix.
  const reconcile = hunkOf(PATCH, 'docs/product/release-profiles/k14-tools/reconcile.py').join('\n');
  assert.match(reconcile, /"owner-cells-accept\.py"\), "signed"\]/);
  assert.match(reconcile, /assert owner_accept_verified\(\)/);
  assert.doesNotMatch(reconcile, /\+.*Status: ACCEPTED/);
});

// ---- Fixtures: throwaway repositories and keys --------------------------------------------
const env = Object.fromEntries(Object.entries(process.env).filter(([name]) => !name.startsWith('GIT_')));
env.LC_ALL = 'C';

function keypair(dir, name) {
  const path = join(dir, name);
  execFileSync('/usr/bin/ssh-keygen', ['-q', '-t', 'ed25519', '-N', '', '-C', name, '-f', path], { env });
  const fingerprint = execFileSync('/usr/bin/ssh-keygen', ['-l', '-E', 'sha256', '-f', `${path}.pub`],
    { env, encoding: 'utf8' }).split(' ')[1];
  return { pub: `${path}.pub`, fingerprint };
}

// Later commits rebound pins in these three packet files, so their working-tree
// bytes no longer reverse-apply. The fixture's private copy takes the bytes of
// this dev commit instead; a fixed commit, because a branch name moves again.
const PACKET_BASE = '4469c7f68e7e79528aec7002eee6d46f61233d5c';
const REBOUND_SINCE_PACKET = [
  'scripts/sign-owner-receipt.py',
  'docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1_SUBSET_RECONCILIATION.md',
  'docs/product/receipts/PROFILE-R2-FIRST_SCHOOL_PORTAL_V1.md',
];

// The pre-patch, unsigned bytes of this working tree: if the packet is already
// applied here, the fixture reverses it and restores the draft Status line.
function fixture() {
  const dir = realpathSync(mkdtempSync(join(tmpdir(), 'bp-owner-cells-')));
  const repo = join(dir, 'repo');
  mkdirSync(repo);
  const owner = keypair(dir, 'owner-key');
  const stranger = keypair(dir, 'stranger-key');
  const git = (...args) => execFileSync('git', args, { cwd: repo, env, encoding: 'utf8' }).trim();
  git('init', '-q', '-b', 'feature/fixture');
  for (const [name, value] of Object.entries({
    'user.name': 'Fixture', 'user.email': 'fixture@example.invalid', 'commit.gpgsign': 'false',
    'gpg.format': 'ssh', 'gpg.ssh.program': '/usr/bin/ssh-keygen', 'core.hooksPath': '/dev/null',
  })) git('config', name, value);
  for (const file of new Set([VERIFIER, A4, RECEIPT, ...FILES, `${PACKET}/cells.patch`,
    `${PACKET}/refresh-register-pin.py`, APPLY])) {
    mkdirSync(join(repo, dirname(file)), { recursive: true });
    cpSync(join(root, file), join(repo, file));
  }
  const register = readFileSync(join(repo, REGISTER), 'utf8').split('\n');
  if (registerHunk(PATCH).added.every((line) => register.includes(line))) {
    // Backend Prettier wrapped three expressions after the owner bound the packet.
    // Normalize only these fixture copies to the packet's reviewed postimage;
    // never rewrite the packet or the signed receipt to accommodate formatting.
    const wrapped = [
      ['backend/src/identity/identity-FR-005-FR-008.spec.ts',
        "    const accept =\n      IDENTITY_REQUIREMENT_APPLICABILITY['BP-INVITATION-ACCEPT-001'];",
        "    const accept = IDENTITY_REQUIREMENT_APPLICABILITY['BP-INVITATION-ACCEPT-001'];"],
      ['backend/src/locale-policy/locale-policy-operations.catalogue.ts',
        'const OWNER_SETTLED_ALL_APPLIES = cells([\n  1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13,\n]);',
        'const OWNER_SETTLED_ALL_APPLIES = cells([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13]);'],
      ['backend/src/release-authority/manifest-admission-class.inv-authz-190.spec.ts',
        '      expect({\n        op,\n        enabled: enabled.includes(op),\n        refused: op in actual,\n      }).toEqual({',
        '      expect({ op, enabled: enabled.includes(op), refused: op in actual }).toEqual({'],
    ];
    for (const [file, formatted, reviewed] of wrapped) {
      const path = join(repo, file);
      const text = readFileSync(path, 'utf8');
      assert.equal(text.includes(formatted) || text.includes(reviewed), true, `${file}: known packet postimage`);
      writeFileSync(path, text.replace(formatted, reviewed));
    }
    for (const file of REBOUND_SINCE_PACKET) {
      writeFileSync(join(repo, file),
        execFileSync('git', ['show', `${PACKET_BASE}:${file}`], { cwd: root, env, maxBuffer: 2 ** 26 }));
    }
    git('apply', '-R', `${PACKET}/cells.patch`);
  }
  const receipt = readFileSync(join(repo, RECEIPT), 'utf8');
  writeFileSync(join(repo, RECEIPT), receipt.includes(ACCEPTED.split(' 2026')[0])
    ? receipt.replace(/^Status: ACCEPTED BY THE OWNER [^\n]*\n\nDraft status before the decision: [^\n]*$/m, DRAFT)
    : receipt);
  // Only the trust anchor changes: the throwaway "owner" key stands in for the owner's.
  const a4 = readFileSync(join(repo, A4), 'utf8');
  assert.match(a4, /^OWNER_FINGERPRINT = .+$/m);
  writeFileSync(join(repo, A4), a4.replace(/^OWNER_FINGERPRINT = .+$/m, `OWNER_FINGERPRINT = "${owner.fingerprint}"`));
  git('add', '-A');
  git('commit', '-q', '-m', 'fixture: reviewed draft and throwaway owner anchor');
  const commit = (message, key) => git(...(key
    ? ['-c', `user.signingkey=${key.pub}`, 'commit', '-q', '-S', '-am', message]
    : ['commit', '-q', '-am', message]));
  const edit = (path, change) => writeFileSync(join(repo, path), change(readFileSync(join(repo, path), 'utf8')));
  const accept = (key) => {
    edit(RECEIPT, (text) => text.replace(DRAFT, ACCEPTED));
    commit('owner: ACCEPT OWNER-CELLS-1218', key);
  };
  const digest = () => createHash('sha256').update(readFileSync(join(repo, REGISTER))).digest('hex');
  const verify = () => spawnSync('python3', ['-I', join(repo, VERIFIER), 'gate'], { cwd: repo, env, encoding: 'utf8' });
  // The apply script must refuse before any write: exit 1, register and tree untouched.
  const refusedApply = (reason) => {
    const before = digest();
    const head = git('rev-parse', 'HEAD');
    const run = spawnSync('bash', [join(repo, APPLY)], { cwd: repo, env, encoding: 'utf8' });
    assert.equal(run.status, 1, run.stdout + run.stderr);
    assert.match(run.stdout, reason);
    assert.match(run.stdout, /STOP: .* has no verified owner-signed ACCEPT for these bytes; nothing applied/);
    assert.equal(digest(), before);
    assert.equal(git('rev-parse', 'HEAD'), head);
    assert.equal(git('status', '--porcelain=v1', '--untracked-files=all'), '');
  };
  return { repo, git, owner, stranger, commit, edit, accept, verify, refusedApply };
}

test('refuses the draft receipt, before any write', () => {
  const f = fixture();
  f.refusedApply(/REFUSED: .* is not accepted by the owner \(Status: DRAFT/);
});

test('refuses an unsigned ACCEPT (a Status line alone is never trusted)', () => {
  const f = fixture();
  f.accept(null);
  f.refusedApply(/REFUSED: the receipt's last commit [0-9a-f]{12} carries no SSH signature/);
});

test('refuses an ACCEPT signed by a key that is not the owner key', () => {
  const f = fixture();
  f.accept(f.stranger);
  f.refusedApply(/REFUSED: the signing commit [0-9a-f]{12} is not signed by the owner key/);
});

test('refuses an edited cells.patch after a valid owner-signed ACCEPT', () => {
  const f = fixture();
  f.accept(f.owner);
  assert.equal(f.verify().status, 0);
  f.edit(`${PACKET}/cells.patch`, (text) => `${text}\n`);
  f.commit('edit the patch after signing', null);
  f.refusedApply(/REFUSED: docs\/evidence\/owner-cells-packet-20261218\/cells\.patch is [0-9a-f]{12}, the owner's receipt names [0-9a-f]{12}/);
});

test('refuses an owner-signed receipt that names other patch bytes', () => {
  const f = fixture();
  const real = createHash('sha256').update(readFileSync(join(f.repo, PACKET, 'cells.patch'))).digest('hex');
  f.edit(RECEIPT, (text) => text.replace(real, '0'.repeat(64)));
  f.commit('draft names other bytes', null);
  f.accept(f.owner);
  f.refusedApply(/REFUSED: docs\/evidence\/owner-cells-packet-20261218\/cells\.patch is [0-9a-f]{12}, the owner's receipt names 000000000000/);
});

test('refuses a replay after the register changed', () => {
  const f = fixture();
  f.accept(f.owner);
  assert.equal(f.verify().status, 0);
  f.edit(REGISTER, (text) => `${text}\n`);
  f.commit('the register changed after signing', null);
  f.refusedApply(/REFUSED: docs\/product\/PRODUCT_REQUIREMENT_REGISTER\.csv is [0-9a-f]{12}, the owner's receipt names [0-9a-f]{12}/);
});

test('refuses an owner-signed commit that changes more than the Status line, or a later unsigned receipt edit', () => {
  const f = fixture();
  f.edit(RECEIPT, (text) => text.replace(DRAFT, ACCEPTED).replace('Row 17', 'Row 18'));
  f.commit('owner commit also edits the text', f.owner);
  f.refusedApply(/REFUSED: the receipt's last commit [0-9a-f]{12} changes more than the draft Status line/);
  const g = fixture();
  g.accept(g.owner);
  g.edit(RECEIPT, (text) => `${text}\n`);
  g.commit('unsigned edit after the owner signed', null);
  // The last receipt commit is now the unsigned edit, whose parent is already accepted.
  g.refusedApply(/REFUSED: the receipt's last commit [0-9a-f]{12} changes more than the draft Status line/);
});

test('a valid owner-signed ACCEPT for these exact bytes passes the gate and the patch applies', () => {
  const f = fixture();
  f.accept(f.owner);
  const run = f.verify();
  assert.equal(run.status, 0, run.stdout);
  assert.match(run.stdout, /^OWNER ACCEPT VERIFIED: /);
  f.git('apply', '--check', `${PACKET}/cells.patch`);
  // The apply script passes its owner gate and stops only at the fixture's missing brief commit.
  const apply = spawnSync('bash', [join(f.repo, APPLY)], { cwd: f.repo, env, encoding: 'utf8' });
  assert.match(apply.stdout, /OWNER ACCEPT VERIFIED: /);
  assert.match(apply.stdout, /STOP: commit 1033ef052 is missing/);
  assert.equal(f.git('status', '--porcelain=v1', '--untracked-files=all'), '');
});

test('late failure after the local apply commit restores HEAD, tracked bytes and untracked files', () => {
  const f = fixture();
  f.accept(f.owner);
  const head = f.git('rev-parse', 'HEAD');
  const tree = f.git('rev-parse', 'HEAD^{tree}');
  const bin = join(dirname(f.repo), 'bin');
  mkdirSync(bin);
  const executable = (name, body) => {
    const path = join(bin, name);
    writeFileSync(path, `#!/bin/sh\n${body}\n`);
    chmodSync(path, 0o755);
  };
  const realGit = execFileSync('which', ['git'], { encoding: 'utf8' }).trim();
  const realPython = execFileSync('which', ['python3'], { encoding: 'utf8' }).trim();
  // Orchestration proof: real signature gate, patch, commit, reset and clean.
  // Unrelated ledger/reconciliation producers are controlled doubles, not
  // evidence of their conformance. The packet script itself is unmodified.
  executable('git', `if [ "$1" = cat-file ] && [ "$3" = '1033ef052^{commit}' ]; then exit 0; fi\nexec "${realGit}" "$@"`);
  executable('python3', `case "$*" in
    *owner-cells-accept.py*) exec "${realPython}" "$@" ;;
    *refresh-register-pin.py*) printf 'fixture ledger refreshed\\n' > rollback-ledger.txt ;;
    -c*) printf '%s\\n' f05ee70054ba448629ccd60081eba7cbff2cdc72b5d7c0fb68b61963d1f1e657 ;;
    *) exit 0 ;;
  esac`);
  executable('node', `"${realGit}" rev-parse HEAD > "${join(bin, 'late-head')}"
    "${realGit}" show HEAD:rollback-ledger.txt > "${join(bin, 'committed-ledger')}"
    printf 'late untracked output\\n' > rollback-untracked.txt
    echo 'INJECTED LATE FAILURE: receipt tests after local commit'
    exit 23`);
  const run = spawnSync('bash', [join(f.repo, APPLY)], {
    cwd: f.repo, env: { ...env, PATH: `${bin}:${env.PATH}` }, encoding: 'utf8',
  });
  assert.equal(run.status, 1, run.stdout + run.stderr);
  assert.match(run.stdout, /OWNER ACCEPT VERIFIED:/);
  assert.match(run.stdout, /local commit .*any later STOP resets/);
  assert.match(run.stdout, /INJECTED LATE FAILURE: receipt tests after local commit/);
  assert.match(run.stdout, /exited 23.*the tree is restored/);
  assert.notEqual(readFileSync(join(bin, 'late-head'), 'utf8').trim(), head);
  assert.equal(readFileSync(join(bin, 'committed-ledger'), 'utf8'), 'fixture ledger refreshed\n');
  assert.equal(f.git('rev-parse', 'HEAD'), head);
  assert.equal(f.git('rev-parse', 'HEAD^{tree}'), tree);
  assert.equal(f.git('status', '--porcelain=v1', '--untracked-files=all'), '');
});
