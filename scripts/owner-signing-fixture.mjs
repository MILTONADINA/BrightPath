// Isolated end-to-end fixtures for INV-VERIFY-050. Never use an owner's key or refs.
import { mkdtempSync } from './test-temp-root.mjs';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { cpSync, mkdirSync, readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const A4 = 'scripts/sign-adr007-amendment-4.py';
const OWNER = 'scripts/sign-owner-receipt.py';
const AMENDMENT = 'docs/architecture/ADR/ADR-007-AMENDMENT-4-RELEASE-CONTROL-RUNTIME.md';
const A5 = 'docs/architecture/ADR/ADR-007-AMENDMENT-5-PRE-PRINCIPAL-FIRST-SCHOOL.draft.md';
const env = Object.fromEntries(Object.entries(process.env).filter(([name]) =>
  !name.startsWith('GIT_') && !name.startsWith('CLAUDECODE') && !name.startsWith('CLAUDE_CODE_')));
env.PYTHONDONTWRITEBYTECODE = '1';
env.LC_ALL = 'C';
env.TZ = 'Pacific/Kiritimati'; // Branch dates must still use America/Chicago, not the host zone.

export function chicagoBranch() {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/Chicago', year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(new Date());
  const part = (name) => parts.find(({ type }) => type === name).value;
  return `feature/owner-signature-receipts-${part('year')}${part('month')}${part('day')}`;
}

// The tree may already carry the owner's real signature on a reviewed document. Fixtures sign the
// reviewed bytes: an unsigned draft in the tree as it stands; otherwise the parent of the newest
// commit that wrote an owner status line — a re-drafted, re-signed receipt re-drafts between its
// two signings, and the oldest match would return the superseded first draft.
export function reviewedBytes(repoRoot, path) {
  const working = readFileSync(join(repoRoot, path), 'utf8');
  if (!/^Status: .*BY THE OWNER .* SIGNED/m.test(working)) return working;
  const signed = execFileSync('git', ['log', '--format=%H', '-G', 'BY THE OWNER .* SIGNED', '--', path],
    { cwd: repoRoot, env, encoding: 'utf8' }).trim().split('\n').filter(Boolean)[0];
  return signed
    ? execFileSync('git', ['show', `${signed}^:${path}`], { cwd: repoRoot, env, encoding: 'utf8' })
    : working;
}

export function signingFixture(extraFiles = []) {
  const dir = realpathSync(mkdtempSync(join(tmpdir(), 'bp-owner-signing-')));
  const repo = join(dir, 'repo');
  mkdirSync(repo);
  const git = (...args) => execFileSync('git', args, { cwd: repo, env, encoding: 'utf8' }).trim();
  const keyPath = join(dir, 'test-key');
  execFileSync('/usr/bin/ssh-keygen', ['-q', '-t', 'ed25519', '-N', '', '-f', keyPath], { env });
  const publicPath = `${keyPath}.pub`;
  const fingerprint = execFileSync('/usr/bin/ssh-keygen', ['-l', '-E', 'sha256', '-f', publicPath],
    { env, encoding: 'utf8' }).trim().split(' ')[1];
  const allowed = join(dir, 'allowed-signers');
  writeFileSync(allowed, `owner ${readFileSync(publicPath, 'utf8')}`);
  git('init', '-q', '-b', 'feature/fixture-base');
  for (const [name, value] of Object.entries({
    'user.name': 'Milton Adina', 'user.email': 'MILTONADINA@users.noreply.github.com',
    'gpg.format': 'ssh', 'gpg.ssh.program': '/usr/bin/ssh-keygen',
    'user.signingkey': publicPath, 'commit.gpgsign': 'true', 'core.hooksPath': '/dev/null',
    'gpg.ssh.allowedSignersFile': allowed,
  })) git('config', name, value);
  for (const file of [A4, OWNER, AMENDMENT, A5, ...extraFiles]) {
    mkdirSync(join(repo, dirname(file)), { recursive: true });
    cpSync(join(root, file), join(repo, file));
  }
  // Every signed document is ceremonied at its reviewed bytes, never at the owner's signed result.
  for (const file of [A5, ...extraFiles]) writeFileSync(join(repo, file), reviewedBytes(root, file));
  mkdirSync(join(repo, 'backend'));
  git('add', '-A');
  git('commit', '-q', '-m', 'throwaway signed historical receipt');
  const historical = git('rev-parse', 'HEAD');
  // Only fixture trust anchors change. All signing, confirmation and verification code is real.
  const script = readFileSync(join(repo, A4), 'utf8')
    .replace(/^OWNER_FINGERPRINT = .+$/m, `OWNER_FINGERPRINT = "${fingerprint}"`)
    .replace(/^TRUST_R2 = .+$/m, `TRUST_R2 = "${historical}"`)
    .replace(/^TRUST_R4 = .+$/m, `TRUST_R4 = "${historical}"`);
  writeFileSync(join(repo, A4), script);
  git('add', '-A');
  git('commit', '-q', '-m', 'throwaway trust anchors');
  const base = git('rev-parse', 'HEAD');
  function sign(scriptPath, args, phrase) {
    // pty.fork gives the real script a controlling foreground terminal. The parent
    // supplies only the test phrase after the real /dev/tty confirmation appears.
    const driver = `import errno,os,pty,select,signal,sys,time
pid,fd=pty.fork()
if pid == 0:
    os.execvp('python3', ['python3', *sys.argv[1:]])
output=b''
sent=False
status=None
deadline=time.monotonic()+30
try:
    while time.monotonic() < deadline:
        ready,_,_=select.select([fd],[],[],0.1)
        if ready:
            try:
                chunk=os.read(fd,65536)
            except OSError as error:
                if error.errno != errno.EIO:
                    raise
                break
            if not chunk:
                break
            output+=chunk
            if not sent and b'Type ' in output and b'to sign only ' in output:
                os.write(fd,${JSON.stringify(`${phrase}\n`)}.encode())
                sent=True
        done,polled=os.waitpid(pid,os.WNOHANG)
        if done:
            status=polled
            break
    else:
        os.kill(pid,signal.SIGTERM)
        raise RuntimeError('throwaway signing fixture timed out')
finally:
    os.close(fd)
    if status is None:
        _,status=os.waitpid(pid,0)
sys.stdout.buffer.write(output)
sys.exit(os.waitstatus_to_exitcode(status))
`;
    return spawnSync('python3', ['-c', driver, join(repo, scriptPath), ...args, '--allowed-signers', allowed],
      { cwd: repo, env, encoding: 'utf8', timeout: 40000 });
  }
  function signedCommit(out, branch, paths) {
    assert.equal(out.status, 0, out.stdout + out.stderr);
    assert.match(out.stdout, /Not pushed, not merged, no pull request opened\./);
    assert.equal(git('branch', '--show-current'), branch, 'signed commit must land on the approved receipt branch');
    assert.equal(git('rev-parse', 'HEAD^'), base);
    assert.deepEqual(git('diff-tree', '--no-commit-id', '--name-only', '-r', 'HEAD').split('\n').sort(), paths.sort());
    git('verify-commit', 'HEAD');
    assert.equal(git('status', '--porcelain=v1'), '');
    assert.equal(git('remote'), '');
  }
  return { repo, git, base, allowed, sign, signedCommit };
}

export function receiptBranchCases(script, args, phrase, paths) {
  for (const scenario of ['new', 'current', 'equal', 'ancestor', 'detached']) {
    test(`signed receipt branch contract: ${scenario}`, () => {
      const s = signingFixture();
      let branch = chicagoBranch();
      if (scenario === 'current') {
        branch = 'feature/owner-signature-receipts-19990101';
        s.git('switch', '-c', branch);
      } else if (scenario === 'equal' || scenario === 'ancestor') {
        s.git('branch', branch, scenario === 'equal' ? 'HEAD' : 'HEAD^');
      } else if (scenario === 'detached') {
        s.git('update-ref', '--no-deref', 'HEAD', s.base);
      }
      const out = s.sign(script, args, phrase);
      s.signedCommit(out, branch, paths);
      if (scenario !== 'current') assert.equal(s.git('rev-parse', 'feature/fixture-base'), s.base);
    });
  }
  for (const scenario of ['unrelated', 'ahead']) {
    test(`signed receipt refuses ${scenario} dated branch without changing refs or files`, () => {
      const s = signingFixture();
      const branch = chicagoBranch();
      const parent = scenario === 'ahead' ? ['-p', s.base] : [];
      const other = s.git('commit-tree', 'HEAD^{tree}', ...parent, '-m', 'conflicting fixture history');
      s.git('branch', branch, other);
      const out = s.sign(script, args, phrase);
      assert.equal(out.status, 2, out.stdout + out.stderr);
      assert.match(out.stdout, /REFUSING: local branch feature\/owner-signature-receipts-\d{8} exists and is not an ancestor of HEAD/);
      assert.equal(s.git('branch', '--show-current'), 'feature/fixture-base');
      assert.equal(s.git('rev-parse', 'HEAD'), s.base);
      assert.equal(s.git('rev-parse', branch), other);
      assert.equal(s.git('status', '--porcelain=v1'), '');
    });
  }
}
