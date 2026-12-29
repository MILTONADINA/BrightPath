// Spec clause: INV-VERIFY-050. Real signatures use throwaway repositories and keys only.
// Exercises scripts/sign-owner-receipt.py:
// every pinned digest against the tree, `list` and `show` end to end for every
// item, and every refusal that precedes key inspection (already signed, mode not
// offered, missing --allowed-signers, PROFILE-R2 stale pins or open section 8,
// wrong digest, dirty tree, existing receipt, unrelated branch, no TTY).
// Only isolated signing fixtures receive a terminal or inspect a throwaway key.
// INV-VERIFY-172: real-tree list/show and pre-key refusals; signing is tested
// ONLY in disposable repositories with generated disposable keys. The test
// replaces identity anchors and interactive input in the imported fixture
// module, never through a production flag, and retains the actual key checks.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, unlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as row17 from './owner-cells-row17-fixture.mjs';
import { chicagoBranch, receiptBranchCases, reviewedBytes, signingFixture } from './owner-signing-fixture.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const scratch = realpathSync(tmpdir());
const SCRIPT = 'scripts/sign-owner-receipt.py';
const A4 = 'scripts/sign-adr007-amendment-4.py';
// INV-AUTHZ-324: the host's own git configuration (HOME/.gitconfig such as a custom
// gpg.ssh.program, /etc/gitconfig, or GIT_CONFIG_* environment entries) must not decide
// a fixture's outcome: every child sees an empty home and no inherited git configuration.
const hermeticHome = mkdtempSync(join(realpathSync(tmpdir()), 'bp-sign-home-'));
process.on('exit', () => rmSync(hermeticHome, { recursive: true, force: true }));
const env = {
  ...process.env,
  HOME: hermeticHome,
  XDG_CONFIG_HOME: join(hermeticHome, '.config'),
  GIT_CONFIG_NOSYSTEM: '1',
  PYTHONDONTWRITEBYTECODE: '1',
  LC_ALL: 'C',
};
for (const name of Object.keys(env))
  if (name === 'GIT_CONFIG_GLOBAL' || name === 'GIT_CONFIG_PARAMETERS' || /^GIT_CONFIG_(COUNT|KEY_|VALUE_)/.test(name)) delete env[name];
const DRAFTS = {
  'OWNER-INVITE-002': 'docs/product/owner-decisions/OWNER-INVITE-002-PLATFORM-ADMIN-INVITATION.draft.md',
  'TRUST-R5': 'docs/product/owner-decisions/ADR007_TRUST_R5_FIRST_SCHOOL_RECEIPT.draft.md',
  'A5-MANIFEST': 'docs/product/receipts/A5-PUBLICATION-MANIFEST.draft.md',
  'A5-ACTIVATION': 'docs/product/receipts/A5-ACTIVATION-STEP.draft.md',
  A7: 'docs/architecture/ADR/ADR-007-AMENDMENT-7-COHORT-CHANGE-ROUTE.draft.md',
  'OWNER-CELLS-1218': 'docs/product/receipts/OWNER-CELLS-FIRST-SCHOOL-20261218.draft.md',
};
const ITEMS = ['A3', 'A5', 'PROFILE-R2', 'OWNER-DECISIONS', 'ADR012-O1-O6', 'ADR012-A2', ...Object.keys(DRAFTS),
  row17.ITEM];
// OWNER-CELLS-ROW17 refuses `show` until its degraded-network evidence line is filled.
const INCOMPLETE = /REFUSING: OWNER-CELLS-ROW17 is incomplete: /;
const incomplete = (key, out) => key === row17.ITEM && out.status === 2 && INCOMPLETE.test(out.stderr);
const A2 = 'docs/architecture/ADR/ADR-012-AMENDMENT-A2-V1-NATIVE-AT-LAUNCH.md';
const ADR012 = 'docs/architecture/ADR/ADR-012-NATIVE-SESSION-CUSTODY.md';
const TM = 'docs/security/threat-models/TM-NATIVE-SESSION-CUSTODY.md';
const ADR011 = 'docs/architecture/ADR/ADR-011-NATIVE-OFFLINE-STORE-ENCRYPTION.md';
const INVARIANTS = 'docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md';
const RECEIPT = 'docs/product/owner-decisions/OWNER-IDENTITY-001-NATIVE-CUSTODY.md';
// The owner's signed receipt binds this unsigned source; never re-pin current signed bytes.
const REVIEWED_A2 = '11fa0651f6cfb812af9d7ef74b93886f9eb89b84';
const SIGNED = /^Already signed by the owner: /m;
const A5 = 'docs/architecture/ADR/ADR-007-AMENDMENT-5-PRE-PRINCIPAL-FIRST-SCHOOL.draft.md';

test('INV-AUTHZ-324: fixtures run with an empty home and no global or system git configuration', () => {
  assert.notEqual(env.HOME, process.env.HOME);
  assert.equal(env.GIT_CONFIG_NOSYSTEM, '1');
  assert.deepEqual(Object.keys(env).filter((name) => /^GIT_CONFIG_(GLOBAL|PARAMETERS|COUNT|KEY_|VALUE_)/.test(name)), []);
  const listed = spawnSync('git', ['config', '--list', '--show-origin'], { cwd: scratch, env, encoding: 'utf8' });
  assert.equal(listed.stdout, '');
});

test('signed receipt uses the dated feature namespace, never the current owner branch', () => {
  const s = signingFixture();
  s.git('switch', '-c', 'owner/signature-receipts');
  const out = s.sign(SCRIPT, ['A5', 'ACCEPT'], 'ACCEPT ADR-007 AMENDMENT 5');
  s.signedCommit(out, chicagoBranch(), [A5]);
  assert.equal(s.git('rev-parse', 'owner/signature-receipts'), s.base);
});

receiptBranchCases(SCRIPT, ['A5', 'ACCEPT'], 'ACCEPT ADR-007 AMENDMENT 5', [A5]);

for (const [item, path] of Object.entries(DRAFTS)) {
  for (const mode of ['ACCEPT', 'REJECT']) {
    test(`${item} ${mode} uses the real owner ceremony only in a throwaway repository`, () => {
      const s = signingFixture([path]);
      const decision = pins()[item].modes[mode];
      const out = s.sign(SCRIPT, [item, mode], decision.phrase);
      s.signedCommit(out, chicagoBranch(), [path]);
      assert.match(readFileSync(join(s.repo, path), 'utf8'),
        new RegExp(`^Status: ${mode === 'ACCEPT' ? 'ACCEPTED' : 'REJECTED'} BY THE OWNER`, 'm'));
      assert.match(run(s.repo, [item, 'show']).stdout, SIGNED);
    });
  }
}

// The owner signed A7 in ddbadb925f. Its review pin stays the pre-decision bytes (as for A5);
// the ceremony tests above run on those reviewed bytes in a throwaway repository.
const A7_SIGNED_COMMIT = 'ddbadb925f';
const A7_SIGNED_RESULT = '4b7476fea93404083b18da23ceb2cc72c81071ad259f65f91358940bc251bbcd';
const sha256 = (data) => createHash('sha256').update(data).digest('hex');

function ownerFingerprint() {
  return readFileSync(join(root, A4), 'utf8').match(/^OWNER_FINGERPRINT = "(SHA256:[^"]+)"$/m)[1];
}

test('A7 is recorded as decided: signed bytes, reviewed pin, refused again, owner-signed commit', (t) => {
  const path = DRAFTS.A7;
  const before = execFileSync('git', ['status', '--porcelain=v1'], { cwd: root, encoding: 'utf8' });
  assert.equal(sha256(readFileSync(join(root, path))), A7_SIGNED_RESULT);
  assert.match(readFileSync(join(root, path), 'utf8'), /^Status: ACCEPTED BY THE OWNER .+ — SIGNED/m);
  assert.equal(sha256(reviewedBytes(root, path)), pins().A7.pins[path]);
  const show = run(root, ['A7', 'show']);
  assert.equal(show.status, 0, show.stderr);
  assert.match(show.stdout, SIGNED);
  for (const mode of ['ACCEPT', 'REJECT']) {
    const again = run(root, ['A7', mode, '--allowed-signers', '/nonexistent']);
    assert.equal(again.status, 2);
    assert.match(again.stderr, /REFUSING: A7 is already signed by the owner/);
  }
  // The signed commit introduces exactly the signed result and is verified against an
  // allowed-signers file built from the key whose fingerprint the tooling registers.
  const git = (...a) => execFileSync('git', a, { cwd: root, env, encoding: 'utf8' });
  assert.equal(sha256(execFileSync('git', ['show', `${A7_SIGNED_COMMIT}:${path}`], { cwd: root, env })),
    A7_SIGNED_RESULT);
  const armored = git('cat-file', 'commit', A7_SIGNED_COMMIT)
    .match(/-----BEGIN SSH SIGNATURE-----\n([\s\S]+?)-----END SSH SIGNATURE-----/)[1];
  const blob = Buffer.from(armored.replace(/\s+/g, ''), 'base64');
  assert.equal(blob.subarray(0, 6).toString(), 'SSHSIG');
  const key = blob.subarray(14, 14 + blob.readUInt32BE(10));
  assert.equal(`SHA256:${createHash('sha256').update(key).digest('base64').replace(/=+$/, '')}`, ownerFingerprint());
  const dir = mkdtempSync(join(scratch, 'bp-a7-signers-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const allowed = join(dir, 'allowed-signers');
  writeFileSync(allowed, `owner ssh-ed25519 ${key.toString('base64')}\n`);
  const verify = spawnSync('git', ['-c', 'gpg.format=ssh', '-c', 'gpg.ssh.program=/usr/bin/ssh-keygen',
    '-c', `gpg.ssh.allowedSignersFile=${allowed}`, 'verify-commit', A7_SIGNED_COMMIT],
  { cwd: root, env, encoding: 'utf8' });
  assert.equal(verify.status, 0, verify.stderr);
  assert.match(verify.stderr, /Good "git" signature for owner with ED25519 key/);
  assert.equal(execFileSync('git', ['status', '--porcelain=v1'], { cwd: root, encoding: 'utf8' }), before);
});

function privateClone(t) {
  const dir = mkdtempSync(join(scratch, 'bp-sign-owner-clone-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const wt = join(dir, 'clone');
  execFileSync('git', ['clone', '-q', '--shared', root, wt], { env });
  const git = (...a) => execFileSync('git', a, { cwd: wt, env, encoding: 'utf8' });
  // The tests create receipt branches themselves, so the copy must not sit on (or hold) one (W3).
  git('switch', '-q', '-C', 'feature/test-copy');
  for (const name of git('for-each-ref', '--format=%(refname:short)', 'refs/heads/feature/owner-signature-receipts-*')
    .split('\n').filter(Boolean)) git('branch', '-q', '-D', name);
  const commit = (msg) =>
    git('-c', 'user.name=t', '-c', 'user.email=t@example.invalid', '-c', 'commit.gpgsign=false',
      'commit', '-q', '--allow-empty', '-m', msg);
  for (const file of [SCRIPT, A4, ...Object.keys(pins()['ADR012-A2'].pins), RECEIPT, ...Object.values(DRAFTS)]) {
    cpSync(join(root, file), join(wt, file));
  }
  git('add', '-A');
  commit('test copy: working scripts');
  return { wt, git, commit };
}

function run(cwd, args) {
  return spawnSync('python3', [join(cwd, SCRIPT), ...args], { cwd, env, encoding: 'utf8', input: '' });
}

function pins() {
  const code = `import importlib.util,json
spec=importlib.util.spec_from_file_location('s','${SCRIPT}')
m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m)
print(json.dumps({k:{'pins':v['pins'],'modes':{n:{'phrase':s['phrase'],'path':s['path'],'kind':s['kind']} for n,s in v['modes'].items()}} for k,v in m.ITEMS.items()}))`;
  return JSON.parse(execFileSync('python3', ['-c', code], { cwd: root, env, encoding: 'utf8' }));
}

test('every unsigned item pinned digest equals the file in this tree; items and modes are the reviewed set', () => {
  const items = pins();
  assert.deepEqual(Object.keys(items), ITEMS);
  for (const [key, item] of Object.entries(items)) {
    const show = run(root, [key, 'show']);
    if (!incomplete(key, show)) assert.equal(show.status, 0, show.stderr);
    if (SIGNED.test(show.stdout)) {
      // Signed inputs intentionally differ from their pre-signature review pins.
      assert.match(show.stdout, /SHOW COMPLETE: nothing changed; no key\/config inspection, no signature, no network/);
      continue;
    }
    for (const [path, digest] of Object.entries(item.pins)) {
      const actual = createHash('sha256').update(readFileSync(join(root, path))).digest('hex');
      assert.equal(actual, digest, `${key} ${path}`);
    }
  }
  assert.deepEqual(Object.keys(items.A3.modes), ['REJECT']);
  assert.deepEqual(Object.keys(items.A5.modes), ['ACCEPT', 'REJECT']);
  assert.deepEqual(Object.keys(items['PROFILE-R2'].modes), ['ACCEPT', 'REJECT']);
  assert.deepEqual(Object.keys(items['OWNER-DECISIONS'].modes), ['ACCEPT']);
  assert.deepEqual(Object.keys(items['ADR012-O1-O6'].modes), ['ACCEPT']);
  for (const item of Object.keys(DRAFTS)) assert.deepEqual(Object.keys(items[item].modes), ['ACCEPT', 'REJECT']);
  assert.deepEqual(Object.keys(items[row17.ITEM].modes), ['ACCEPT', 'REJECT']);
  assert.deepEqual(Object.keys(items[row17.ITEM].pins), [row17.DRAFT, row17.PATCH]);
  assert.deepEqual(Object.keys(items['ADR012-A2'].modes), ['ACCEPT', 'REJECT']);
  assert.deepEqual(Object.keys(items['ADR012-A2'].pins), [A2, ADR012, TM, ADR011, INVARIANTS]);
  for (const item of Object.values(items)) {
    for (const mode of Object.values(item.modes)) assert.match(mode.phrase, /^[A-Z0-9 .-]+$/);
  }
});

test('list and show run end to end for every item and change nothing', () => {
  const before = execFileSync('git', ['status', '--porcelain=v1'], { cwd: root, encoding: 'utf8' });
  const list = run(root, ['list']);
  assert.equal(list.status, 0, list.stderr);
  for (const key of ITEMS) assert.match(list.stdout, new RegExp(`^${key}: `, 'm'));
  for (const key of ITEMS) {
    const out = run(root, [key, 'show']);
    if (incomplete(key, out)) continue;
    assert.equal(out.status, 0, out.stderr);
    if (!SIGNED.test(out.stdout)) {
      assert.match(out.stdout, /sha256 [0-9a-f]{64}\n/);
      assert.match(out.stdout, /^Signable now: (yes|NO:)/m);
    }
    assert.match(out.stdout, /SHOW COMPLETE: nothing changed/);
  }
  const after = execFileSync('git', ['status', '--porcelain=v1'], { cwd: root, encoding: 'utf8' });
  assert.equal(after, before);
});

test('A2 signed tree reports already signed instead of rechecking unsigned review pins', () => {
  const out = run(root, ['ADR012-A2', 'show']);
  assert.equal(out.status, 0, out.stderr);
  assert.match(out.stdout, SIGNED);
  assert.match(out.stdout, /Status: ACCEPTED BY THE OWNER .+ — SIGNED/);
  assert.match(out.stdout, /SHOW COMPLETE: nothing changed; no key\/config inspection, no signature, no network/);
});

test('refusals before any key is read: signed items, invalid mode, blocked PROFILE-R2', (t) => {
  const { wt, git, commit } = privateClone(t);
  for (const key of ITEMS) {
    const show = run(wt, [key, 'show']);
    if (!SIGNED.test(show.stdout)) continue;
    for (const mode of ['ACCEPT', 'REJECT']) {
      const again = run(wt, [key, mode, '--allowed-signers', '/nonexistent']);
      assert.equal(again.status, 2);
      assert.match(again.stderr, new RegExp(`REFUSING: ${key} is already signed by the owner`));
    }
  }
  writeFileSync(join(wt, A5), reviewedBytes(root, A5));
  git('add', '-A');
  commit('test copy: A5 at its reviewed, unsigned bytes');
  assert.match(run(wt, ['A5', 'ACCEPT']).stderr, /REFUSING: signing requires --allowed-signers/);
  const show = run(wt, ['PROFILE-R2', 'show']);
  const sign = run(wt, ['PROFILE-R2', 'ACCEPT', '--allowed-signers', '/nonexistent']);
  assert.equal(sign.status, 2);
  assert.match(show.stdout, /^Signable now: NO:/m); // section 8 lists open work in the reviewed receipt
  assert.match(sign.stderr, /REFUSING: PROFILE-R2 is not signable: .*section 8 still lists \d+ open items/);
});

test('refusals in a private clone: wrong digest, dirty tree, existing receipt or branch, no TTY', (t) => {
  const { wt, git, commit } = privateClone(t);
  const A3 = 'docs/architecture/ADR/ADR-007-AMENDMENT-3-PRE-PRINCIPAL-CEREMONIES.draft.md';
  const signedA3 = git('log', '-1', '--format=%H', '-S', 'Status: REJECTED BY THE OWNER', '--', A3).trim();
  if (signedA3) writeFileSync(join(wt, A3), git('show', `${signedA3}^:${A3}`));
  writeFileSync(join(wt, A5), reviewedBytes(root, A5));
  git('rm', '-q', '--ignore-unmatch', 'docs/product/owner-decisions/ADR012_O1_O6_RECEIPT.md');
  writeFileSync(join(wt, ADR012), git('show', `${REVIEWED_A2}:${ADR012}`));
  git('add', '-A');
  commit('test copy: working scripts; A3 and ADR-012 unsigned');
  const notOffered = run(wt, ['A3', 'ACCEPT', '--allowed-signers', '/nonexistent']);
  assert.equal(notOffered.status, 2);
  assert.match(notOffered.stderr, /REFUSING: ACCEPT is not offered for A3/);
  assert.match(run(wt, ['ADR012-O1-O6', 'ACCEPT']).stderr, /REFUSING: signing requires --allowed-signers/);
  const args = ['ADR012-O1-O6', 'ACCEPT', '--allowed-signers', '/nonexistent'];

  // An edit-kind item whose first status line is signed reports signed and refuses.
  const a5 = readFileSync(join(wt, A5), 'utf8');
  writeFileSync(join(wt, A5), a5.replace('Status: DRAFT — NOT ACCEPTED, NOT SIGNED.', 'Status: ACCEPTED BY THE OWNER x — SIGNED.'));
  git('add', '-A');
  commit('stand-in signed A5');
  assert.match(run(wt, ['A5', 'show']).stdout, /^Already signed by the owner: /m);
  assert.match(run(wt, ['A5', 'REJECT', '--allowed-signers', '/nonexistent']).stderr, /REFUSING: A5 is already signed/);
  writeFileSync(join(wt, A5), a5);
  git('add', '-A');
  commit('A5 back to its reviewed bytes');

  // A renamed section 8 heading fails closed instead of reading as no open items.
  const R2 = 'docs/product/receipts/PROFILE-R2-FIRST_SCHOOL_PORTAL_V1.md';
  const r2 = readFileSync(join(wt, R2), 'utf8');
  writeFileSync(join(wt, R2), r2.replace('## 8. Not ready for signature until', '## 8. Not ready for signature until:'));
  git('add', '-A');
  commit('renamed section 8 heading');
  const renamed = run(wt, ['PROFILE-R2', 'show']);
  assert.equal(renamed.status, 2);
  assert.match(renamed.stderr, /REFUSING: .*bytes differ from the reviewed digest|section 8 is not in its reviewed form/);
  writeFileSync(join(wt, R2), r2);
  git('add', '-A');
  commit('PROFILE-R2 back to its reviewed bytes');

  const noTty = run(wt, args);
  assert.equal(noTty.status, 2);
  assert.match(noTty.stderr, /REFUSING: signing requires the owner's interactive Terminal/);

  writeFileSync(join(wt, 'untracked.txt'), 'x');
  assert.match(run(wt, args).stderr, /REFUSING: tree\/index must be entirely clean/);
  unlinkSync(join(wt, 'untracked.txt'));

  const branch = chicagoBranch();
  const unrelated = git('-c', 'user.name=t', '-c', 'user.email=t@example.invalid',
    'commit-tree', 'HEAD^{tree}', '-m', 'unrelated fixture history').trim();
  git('branch', branch, unrelated);
  assert.match(run(wt, args).stderr, /REFUSING: local branch feature\/owner-signature-receipts-\d{8} exists and is not an ancestor of HEAD/);
  git('branch', '-D', '-q', branch);

  writeFileSync(join(wt, 'docs/product/owner-decisions/ADR012_O1_O6_RECEIPT.md'), 'x');
  git('add', '-A');
  commit('existing receipt');
  assert.match(run(wt, args).stderr, /REFUSING: ADR012-O1-O6 is already signed by the owner/);
  git('rm', '-q', 'docs/product/owner-decisions/ADR012_O1_O6_RECEIPT.md');
  commit('remove the stand-in receipt');

  writeFileSync(join(wt, 'docs/architecture/ADR/ADR-012-NATIVE-SESSION-CUSTODY.md'), 'changed\n');
  for (const mode of [['ADR012-O1-O6', 'show'], args]) {
    const wrong = run(wt, mode);
    assert.equal(wrong.status, 2);
    assert.match(wrong.stderr, /REFUSING: .* bytes differ from the reviewed digest/);
    assert.doesNotMatch(wrong.stdout, /SHOW COMPLETE/);
  }
});

function sandbox(t, signing = false) {
  const dir = mkdtempSync(join(scratch, 'bp-owner-a2-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const repo = join(dir, 'repo');
  mkdirSync(repo);
  const git = (...args) => execFileSync('git', args, { cwd: repo, env, encoding: 'utf8', stdio: ['pipe', 'pipe', 'pipe'] }).trim();
  git('init', '-q', '-b', 'owner/fixture');
  git('config', 'user.name', 'Milton Adina');
  git('config', 'user.email', 'MILTONADINA@users.noreply.github.com');
  git('config', 'commit.gpgsign', 'false');
  for (const file of [SCRIPT, A4, ...Object.keys(pins()['ADR012-A2'].pins)]) {
    mkdirSync(join(repo, dirname(file)), { recursive: true });
    if (file === SCRIPT || file === A4) {
      cpSync(join(root, file), join(repo, file));
    } else {
      // Exercise unsigned decisions using the exact reviewed blobs, not today's signed tree.
      const data = execFileSync('git', ['show', `${REVIEWED_A2}:${file}`], { cwd: root, env, maxBuffer: 16 * 1024 * 1024 });
      assert.equal(createHash('sha256').update(data).digest('hex'), pins()['ADR012-A2'].pins[file], file);
      writeFileSync(join(repo, file), data);
    }
  }
  mkdirSync(join(repo, dirname(RECEIPT)), { recursive: true });
  git('add', '-A');
  git('commit', '-q', '-m', 'unsigned disposable fixture');
  const s = { dir, repo, git, history: [git('rev-parse', 'HEAD'), git('rev-parse', 'HEAD')] };
  if (signing) {
    const publicPath = join(dir, 'fixture-owner.pub');
    execFileSync('/usr/bin/ssh-keygen', ['-q', '-t', 'ed25519', '-N', '', '-C', 'fixture', '-f', join(dir, 'fixture-owner')], { env });
    const allowed = join(dir, 'allowed-signers');
    writeFileSync(allowed, `owner ${readFileSync(publicPath, 'utf8')}`);
    git('config', 'gpg.format', 'ssh');
    git('config', 'user.signingkey', publicPath);
    git('config', 'commit.gpgsign', 'true');
    git('config', 'gpg.ssh.allowedSignersFile', allowed);
    for (const label of ['R2', 'R4']) {
      git('commit', '-q', '-S', '--allow-empty', '-m', `disposable ${label}`);
      s.history[label === 'R2' ? 0 : 1] = git('rev-parse', 'HEAD');
    }
  }
  return s;
}

function fixtureRun(s, { mode = 'show', setup = '' } = {}) {
  // This seam exists only in this test process, never in the signing CLI.
  const code = `import importlib.util,sys,subprocess
from unittest.mock import patch
spec=importlib.util.spec_from_file_location('fixture','${SCRIPT}')
m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m)
m.A4.TRUST_R2,m.A4.TRUST_R4=${JSON.stringify(s.history)}
${mode === 'show' ? '' : `m.A4.OWNER_FINGERPRINT=subprocess.check_output(['/usr/bin/ssh-keygen','-l','-E','sha256','-f',${JSON.stringify(join(s.dir, 'fixture-owner.pub'))}],text=True).split()[1]`}
def confirm(phrase,what):
    assert phrase == '${mode} ADR-012 AMENDMENT A2' and what == 'these bytes'
    return True
${setup}
try:
    with patch.object(sys.stdin,'isatty',return_value=True), patch.object(sys.stdout,'isatty',return_value=True), patch.object(sys.stderr,'isatty',return_value=True), patch.object(m.A4,'owner_confirms',side_effect=confirm):
        m.main()
except (RuntimeError,AssertionError,OSError,ValueError) as error:
    print('REFUSING: '+str(error),file=sys.stderr)
    sys.exit(2)
`;
  return spawnSync('python3', ['-c', code, 'ADR012-A2', mode, '--allowed-signers', join(s.dir, 'allowed-signers')],
    { cwd: s.repo, env, encoding: 'utf8', input: '' });
}

function snapshot(s) {
  return [A2, ADR012, TM, ADR011, INVARIANTS, RECEIPT].map((file) =>
    existsSync(join(s.repo, file)) ? readFileSync(join(s.repo, file), 'utf8') : null);
}

test('A2 show prints every exact edit and complete receipt without writing or key/config inspection', (t) => {
  const s = sandbox(t);
  const before = snapshot(s);
  const out = fixtureRun(s, { setup: `m.A4.config=lambda name: (_ for _ in ()).throw(AssertionError('show read config'))
m.A4.require_owner_key=lambda path: (_ for _ in ()).throw(AssertionError('show read a key'))` });
  assert.equal(out.status, 0, out.stderr);
  const described = execFileSync('python3', ['-c', `import importlib.util,json
spec=importlib.util.spec_from_file_location('s','${SCRIPT}')
m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m)
spec=m.ITEMS['ADR012-A2']['modes']['ACCEPT']
date=m.signature_date();head=m.git('rev-parse','HEAD');changes=m.prepare_changes(spec,date,head)
print(json.dumps({'edits':[{'path':e['path'],'old':r['old'],'new':r['new'](date)} for e in m.mode_edits(spec) if e['kind']=='edit' for r in m.replacements(e)],'receipt':changes[m.NATIVE_RECEIPT].decode()}))`],
  { cwd: s.repo, env, encoding: 'utf8' });
  const expected = JSON.parse(described);
  for (const edit of expected.edits) {
    assert.ok(out.stdout.includes(`Exact change at ${edit.path}`), edit.path);
    assert.ok(out.stdout.includes(`replaces (UTF-8):\n${edit.old}\nwith (UTF-8):\n${edit.new}`), edit.path);
  }
  assert.ok(out.stdout.includes(expected.receipt));
  assert.match(out.stdout, /--- REJECT: type exactly 'REJECT ADR-012 AMENDMENT A2'/);
  assert.match(out.stdout, /SHOW COMPLETE: nothing changed; no key\/config inspection, no signature, no network/);
  assert.deepEqual(snapshot(s), before);
  assert.equal(s.git('status', '--porcelain=v1'), '');
});

test('A2 every changed pinned file refuses without any decision write', (t) => {
  const s = sandbox(t);
  for (const file of Object.keys(pins()['ADR012-A2'].pins)) {
    const path = join(s.repo, file);
    const original = readFileSync(path);
    writeFileSync(path, Buffer.concat([original, Buffer.from('\nchanged\n')]));
    const before = snapshot(s);
    const out = fixtureRun(s);
    assert.equal(out.status, 2);
    assert.ok(out.stderr.includes(`${file} bytes differ from the reviewed digest`), out.stderr);
    assert.deepEqual(snapshot(s), before);
    writeFileSync(path, original);
  }
});

test('A2 missing or repeated late old text refuses ACCEPT without writing any earlier edit', (t) => {
  const s = sandbox(t, true);
  for (const bad of ['not present', 'a']) {
    const setup = `m.ITEMS['ADR012-A2']['modes']['ACCEPT']['edits'][4]['replacements'][1]['old']=${JSON.stringify(bad)}`;
    const before = snapshot(s);
    const head = s.git('rev-parse', 'HEAD');
    const out = fixtureRun(s, { mode: 'ACCEPT', setup });
    assert.equal(out.status, 2);
    assert.match(out.stderr, /the old text to replace is not present exactly once/);
    assert.deepEqual(snapshot(s), before);
    assert.equal(s.git('rev-parse', 'HEAD'), head);
    assert.equal(s.git('status', '--porcelain=v1'), '');
  }
});

test('A2 rejects a different signing key using the unchanged registered-owner key check', (t) => {
  const s = sandbox(t, true);
  execFileSync('/usr/bin/ssh-keygen', ['-q', '-t', 'ed25519', '-N', '', '-C', 'other', '-f', join(s.dir, 'other')], { env });
  s.git('config', 'user.signingkey', join(s.dir, 'other.pub'));
  const before = snapshot(s);
  const out = fixtureRun(s, { mode: 'ACCEPT' });
  assert.equal(out.status, 2);
  assert.match(out.stderr, /key file must contain exactly one registered owner ED25519 key; refusing/);
  assert.deepEqual(snapshot(s), before);
  assert.equal(s.git('status', '--porcelain=v1'), '');
});

test('A2 rechecks the complete prepared decision after confirmation before writing or staging', (t) => {
  const s = sandbox(t, true);
  const before = snapshot(s);
  const head = s.git('rev-parse', 'HEAD');
  const index = readFileSync(join(s.repo, '.git/index'));
  const out = fixtureRun(s, { mode: 'ACCEPT', setup: `original_prepare=m.prepare_changes
preparations=0
def changed_prepare(*args):
    global preparations
    changes=original_prepare(*args)
    preparations+=1
    if preparations == 2:
        changes[m.NATIVE_RECEIPT]+=b'changed after confirmation'
    return changes
m.prepare_changes=changed_prepare` });
  assert.equal(out.status, 2);
  assert.match(out.stderr, /decision bytes changed during confirmation/);
  assert.deepEqual(snapshot(s), before);
  assert.equal(s.git('rev-parse', 'HEAD'), head);
  assert.deepEqual(readFileSync(join(s.repo, '.git/index')), index);
  assert.equal(s.git('status', '--porcelain=v1'), '');
});

test('A2 write, stage and commit failures restore every decision file and the exact index', (t) => {
  const s = sandbox(t, true);
  for (const failure of ['write', 'add', 'commit']) {
    const before = snapshot(s);
    const head = s.git('rev-parse', 'HEAD');
    const index = readFileSync(join(s.repo, '.git/index'));
    const setup = failure === 'write' ? `original_write=m.Path.write_bytes
def fail_once(path,data):
    if path == m.ROOT/m.INVARIANTS and data != path.read_bytes():
        m.Path.write_bytes=original_write
        raise OSError('injected write failure')
    return original_write(path,data)
m.Path.write_bytes=fail_once` : `original_git=m.git
def fail_git(*args,**kwargs):
    if '${failure}' in args:
        raise RuntimeError('injected ${failure} failure')
    return original_git(*args,**kwargs)
m.git=fail_git`;
    const out = fixtureRun(s, { mode: 'ACCEPT', setup });
    assert.equal(out.status, 2);
    assert.ok(out.stderr.includes(`injected ${failure} failure`), out.stderr);
    assert.deepEqual(snapshot(s), before);
    assert.equal(s.git('rev-parse', 'HEAD'), head);
    assert.deepEqual(readFileSync(join(s.repo, '.git/index')), index);
    assert.equal(s.git('status', '--porcelain=v1'), '');
  }
});

test('A2 ACCEPT makes exactly one verified signed commit with all edits; custody verifier accepts TM and ADR only', (t) => {
  const s = sandbox(t, true);
  const head = s.git('rev-parse', 'HEAD');
  const branch = chicagoBranch();
  s.git('branch', branch, 'HEAD^');
  const out = fixtureRun(s, { mode: 'ACCEPT' });
  assert.equal(out.status, 0, out.stderr);
  assert.ok(out.stdout.includes(`SIGNED LOCAL COMMIT on ${branch}:`));
  assert.equal(s.git('branch', '--show-current'), branch);
  assert.equal(s.git('rev-parse', 'owner/fixture'), head);
  assert.match(out.stdout, /Not pushed, not merged, no pull request opened\./);
  assert.equal(s.git('rev-list', '--count', `${head}..HEAD`), '1');
  assert.equal(s.git('rev-parse', 'HEAD^'), head);
  assert.equal(s.git('verify-commit', 'HEAD'), '');
  assert.equal(s.git('status', '--porcelain=v1'), '');
  assert.equal(s.git('remote'), '');
  assert.deepEqual(s.git('diff-tree', '--no-commit-id', '--name-only', '-r', 'HEAD').split('\n'),
    [A2, ADR012, TM, ADR011, INVARIANTS, RECEIPT].sort());
  assert.match(readFileSync(join(s.repo, A2), 'utf8'), /^Status: ACCEPTED BY THE OWNER .+ — SIGNED$/m);
  for (const file of [ADR012, TM, ADR011]) {
    assert.match(readFileSync(join(s.repo, file), 'utf8'), /^- \*\*Status:\*\* Accepted$/m);
  }
  const invariants = readFileSync(join(s.repo, INVARIANTS), 'utf8');
  assert.ok(invariants.includes('Portal operations name BFF_SESSION only. Native operations name BEARER only'));
  assert.ok(invariants.includes('disabled while no native release profile is approved.'));
  assert.ok(invariants.includes('or a portal operation naming a channel other than BFF_SESSION'));
  const receipt = readFileSync(join(s.repo, RECEIPT), 'utf8');
  for (const file of [A2, ADR012, TM, ADR011, INVARIANTS]) {
    const digest = createHash('sha256').update(readFileSync(join(s.repo, file))).digest('hex');
    assert.ok(receipt.includes(`| \`${file}\` | \`${digest}\` |`));
  }
  assert.match(receipt, /OWNER-IDENTITY-001-NATIVE-CUSTODY under OWNER-NATIVE-SECURITY-001/);
  writeFileSync(join(s.repo, 'claims.json'), JSON.stringify({ custody_claims: [{
    source: RECEIPT, design: 'native-session-custody', status: 'ACCEPTED',
    evidence_ids: ['TM-NATIVE-SESSION-CUSTODY', 'ADR-012'],
  }] }));
  const verifier = spawnSync('node', [join(root, 'scripts/verify-session-custody-claims.mjs'), '--root', s.repo, '--claims', 'claims.json'],
    { cwd: root, env, encoding: 'utf8' });
  assert.equal(verifier.status, 0, verifier.stderr);
  assert.match(verifier.stdout, /Custody claims verified: 1 claim\(s\), custodyAccepted=true\./);
  assert.match(verifier.stdout, /nativeReleaseEnabled=false, custodyAccepted=true/);
  const registry = JSON.parse(execFileSync('node', ['--input-type=module', '-e',
    `import { gatherRegistry } from ${JSON.stringify(join(root, 'scripts/verify-session-custody-claims.mjs'))}; console.log(JSON.stringify(gatherRegistry(process.argv[1])));`, s.repo],
  { cwd: root, env, encoding: 'utf8' }));
  assert.deepEqual(registry.acceptedAdrIds, ['ADR-012']);
  assert.deepEqual(registry.acceptedThreatModelIds, ['TM-NATIVE-SESSION-CUSTODY']);
  assert.equal(existsSync(join(s.repo, 'docs/architecture/native-release-profile-approval.json')), false);
  const again = fixtureRun(s, { mode: 'ACCEPT' });
  assert.equal(again.status, 2);
  assert.match(again.stderr, /ADR012-A2 is already signed by the owner/);
});

test('A2 REJECT signs only the amendment status, leaving all custody inputs Proposed', (t) => {
  const s = sandbox(t, true);
  const before = snapshot(s);
  const head = s.git('rev-parse', 'HEAD');
  const out = fixtureRun(s, { mode: 'REJECT' });
  assert.equal(out.status, 0, out.stderr);
  assert.equal(s.git('rev-list', '--count', `${head}..HEAD`), '1');
  assert.equal(s.git('verify-commit', 'HEAD'), '');
  assert.equal(s.git('diff-tree', '--no-commit-id', '--name-only', '-r', 'HEAD'), A2);
  const after = snapshot(s);
  assert.match(after[0], /^Status: REJECTED BY THE OWNER .+ — SIGNED$/m);
  assert.deepEqual(after.slice(1), before.slice(1));
  assert.equal(s.git('status', '--porcelain=v1'), '');
});

// ---- OWNER-CELLS-ROW17: register row 17, two cells (INV-AUTHZ-323 method) --------------
const ROW17_FILES = [row17.RECEIPT, row17.REGISTER, row17.CATALOGUE];

test('OWNER-CELLS-ROW17 show and ACCEPT refuse while the degraded-network line is MISSING, writing nothing', () => {
  const s = row17.row17Fixture({ filled: false });
  const before = s.state();
  for (const out of [s.run([row17.ITEM, 'show']), s.sign('ACCEPT')]) {
    assert.equal(out.status, 2, out.stdout + out.stderr);
    assert.match(out.stdout + out.stderr, INCOMPLETE);
    assert.match(out.stdout + out.stderr, /degraded-network test of SubjectVersionsPage\.tsx is MISSING/);
    assert.doesNotMatch(out.stdout, /SHOW COMPLETE|SIGNED LOCAL COMMIT/);
  }
  assert.deepEqual(s.state(), before);
});

test('OWNER-CELLS-ROW17 a filled line must name an existing degraded test of SubjectVersionsPage', () => {
  const s = row17.row17Fixture({ filled: false });
  const lost = 'apps/portal/src/tests/pages/settings/locale-policy/LocalePolicy.AC-005.test.tsx';
  const other = 'apps/portal/src/pages/settings/locale-policy/OTHER.degraded.test.tsx';
  s.write(lost, "import SubjectVersionsPage from './SubjectVersionsPage';\n");
  s.write(other, "import LevelStructuresPage from './LevelStructuresPage';\n");
  s.commit('both files merged to dev');
  const dev = s.git('rev-parse', 'HEAD');
  s.onDev(dev);
  const original = s.read(row17.DRAFT);
  for (const [line, reason] of [
    [row17.evidenceLine(row17.STAND_IN, dev), /STAND-IN\.degraded\.test\.tsx does not exist/],
    [row17.evidenceLine(lost, dev), /is MISSING or not one backticked apps\/portal\/src\/\*\*\.degraded\.test\.tsx path/],
    [row17.evidenceLine(other, dev), /OTHER\.degraded\.test\.tsx does not import SubjectVersionsPage/],
    ['- EVIDENCE-DEGRADED-PORTAL: done', /is MISSING or not one backticked/],
  ]) {
    s.write(row17.DRAFT, original.replace(row17.MISSING_LINE, line));
    s.repin();
    const out = s.run([row17.ITEM, 'show']);
    assert.equal(out.status, 2, out.stdout);
    assert.match(out.stderr, reason);
  }
  s.write(row17.DRAFT, original.replace(row17.MISSING_LINE, ''));
  s.repin();
  assert.match(s.run([row17.ITEM, 'show']).stderr, /exactly one EVIDENCE-DEGRADED-PORTAL line/);
});

test('OWNER-CELLS-ROW17 the degraded test must be on origin/dev at the commit the line records', () => {
  const s = row17.row17Fixture({ filled: false });
  const body = "import SubjectVersionsPage from './SubjectVersionsPage';\n";
  s.write(row17.STAND_IN, body);
  s.commit('the degraded test on a feature branch only');
  const branch = s.git('rev-parse', 'HEAD');
  const original = s.read(row17.DRAFT);
  const name = (line) => {
    s.write(row17.DRAFT, original.replace(row17.MISSING_LINE, line));
    s.repin();
  };
  const refuses = (reason) => {
    const before = s.state();
    for (const out of [s.run([row17.ITEM, 'show']), s.sign('ACCEPT')]) {
      assert.equal(out.status, 2, out.stdout + out.stderr);
      assert.match(out.stdout + out.stderr, INCOMPLETE);
      assert.match(out.stdout + out.stderr, reason);
    }
    assert.deepEqual(s.state(), before);
  };
  s.onDev(`${branch}^`);
  name(`- EVIDENCE-DEGRADED-PORTAL: \`${row17.STAND_IN}\``);
  refuses(/is MISSING or not one backticked/);
  name(row17.evidenceLine(row17.STAND_IN, branch));
  refuses(/is not an ancestor of origin\/dev/);
  s.git('update-ref', '-d', 'refs/remotes/origin/dev');
  refuses(/is not an ancestor of origin\/dev/);
  const side = s.git('commit-tree', 'HEAD^{tree}', '-p', 'HEAD', '-m', 'on dev, not in this branch');
  s.onDev(side);
  name(row17.evidenceLine(row17.STAND_IN, side));
  refuses(/is not in this branch/);
  s.onDev(branch);
  name(row17.evidenceLine(row17.STAND_IN, branch));
  s.write(row17.STAND_IN, `${body}// edited after that commit\n`);
  refuses(/differs from the bytes at/);
  s.write(row17.STAND_IN, body);
  const out = s.run([row17.ITEM, 'show']);
  assert.equal(out.status, 0, out.stderr);
  assert.match(out.stdout, /^Signable now: yes$/m);
});

test('OWNER-CELLS-ROW17 complete: show prints the receipt and both cells changes and writes nothing', () => {
  const s = row17.row17Fixture();
  const before = s.state();
  const out = s.run([row17.ITEM, 'show']);
  assert.equal(out.status, 0, out.stderr);
  assert.match(out.stdout, /^Signable now: yes$/m);
  for (const path of ROW17_FILES) assert.ok(out.stdout.includes(`Exact change at ${path}`), path);
  assert.match(out.stdout, /^\+1,PILOT_TEMPLATE_UNAPPROVED,ATOMIC_REQUIREMENT,BP-ACADEMIC-SUBJECT-001,/m);
  assert.match(out.stdout, /^\+  'BP-ACADEMIC-SUBJECT-001': OWNER_SETTLED_ALL_APPLIES,$/m);
  assert.match(out.stdout, /--- REJECT: type exactly 'REJECT OWNER CELLS ROW 17'/);
  assert.match(out.stdout, /SHOW COMPLETE: nothing changed/);
  assert.deepEqual(s.state(), before);
});

test('OWNER-CELLS-ROW17 ACCEPT makes one owner-signed commit: the receipt, the register and the code table', () => {
  const s = row17.row17Fixture();
  const head = s.git('rev-parse', 'HEAD');
  const draft = s.read(row17.DRAFT);
  const out = s.sign('ACCEPT');
  assert.equal(out.status, 0, out.stdout + out.stderr);
  assert.equal(s.git('rev-parse', 'HEAD^'), head);
  assert.equal(s.git('branch', '--show-current'), chicagoBranch());
  assert.deepEqual(s.git('diff-tree', '--no-commit-id', '--name-only', '-r', 'HEAD').split('\n').sort(),
    [...ROW17_FILES].sort());
  s.git('verify-commit', 'HEAD');
  assert.equal(s.git('status', '--porcelain=v1'), '');
  const receipt = s.read(row17.RECEIPT);
  assert.match(receipt, /^Status: ACCEPTED BY THE OWNER .+ — SIGNED \(document decision only; activates nothing for production\)\.$/m);
  assert.equal(receipt.replace(/^Status: ACCEPTED BY THE OWNER [^\n]*\n\nDraft status before the decision: DRAFT, NOT SIGNED\.$/m,
    'Status: DRAFT, NOT SIGNED.'), draft);
  s.git('apply', '--reverse', '--check', row17.PATCH);
  assert.match(s.run([row17.ITEM, 'show']).stdout, SIGNED);
  const again = s.sign('ACCEPT');
  assert.equal(again.status, 2);
  assert.match(again.stdout, /REFUSING: OWNER-CELLS-ROW17 is already signed by the owner/);
});

test('OWNER-CELLS-ROW17 REJECT writes the receipt only, and is offered while the line is MISSING', () => {
  const s = row17.row17Fixture({ filled: false });
  const before = s.state();
  const out = s.sign('REJECT');
  assert.equal(out.status, 0, out.stdout + out.stderr);
  assert.equal(s.git('diff-tree', '--no-commit-id', '--name-only', '-r', 'HEAD'), row17.RECEIPT);
  s.git('verify-commit', 'HEAD');
  assert.match(s.read(row17.RECEIPT), /^Status: REJECTED BY THE OWNER .+ — SIGNED/m);
  assert.deepEqual(s.state().slice(3), before.slice(3));
});

test('OWNER-CELLS-ROW17 refuses when the register moved since the draft, or the patch bytes changed', () => {
  const s = row17.row17Fixture();
  const register = s.read(row17.REGISTER);
  s.write(row17.REGISTER, `${register}\n`);
  s.commit('the register changed after the draft was bound');
  const before = s.state();
  const stale = s.sign('ACCEPT');
  assert.equal(stale.status, 2);
  assert.match(stale.stdout, /REFUSING: OWNER-CELLS-ROW17 is not signable: .*PRODUCT_REQUIREMENT_REGISTER\.csv \(before cells\.patch\) is [0-9a-f]{12}, the draft names [0-9a-f]{12}/);
  assert.match(s.run([row17.ITEM, 'show']).stdout, /^Signable now: NO:/m);
  assert.deepEqual(s.state(), before);
  s.write(row17.REGISTER, register);
  s.write(row17.PATCH, `${s.read(row17.PATCH)}\n`);
  s.commit('the patch changed after the draft was pinned');
  assert.match(s.run([row17.ITEM, 'show']).stderr, /cells\.patch bytes differ from the reviewed digest/);
});
