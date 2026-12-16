// Spec clause: scripts/ci/setup-flutter.sh puts the apps/flutter/.fvmrc-pinned
// Flutter SDK on PATH for the required "Local gates" job, because
// subosito/flutter-action cannot resolve any version on a linux-arm64 runner
// (the published release manifest has no linux-arm64 archive). These proofs
// run the real script against a local tagged git fixture, so no network and
// no real Flutter SDK are needed: every accept/reject branch of the script
// (cold install, cache reuse, pin-change fail-closed, channel-name pin,
// wrong reported version, missing pin, unstamped cache) is exercised here.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import {
  chmodSync,
  existsSync,
  mkdirSync,

  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { mkdtempSync } from '../test-temp-root.mjs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const SCRIPT = join(root, 'scripts', 'ci', 'setup-flutter.sh');

// The script derives its platform from uname; mirror that derivation so the
// assertions bind to the same directory the script writes.
const PLATFORM = `${process.platform === 'darwin' ? 'darwin' : 'linux'}-${
  process.arch === 'arm64' ? 'arm64' : 'x64'
}`;

function git(args, cwd) {
  const result = spawnSync('git', args, { cwd, encoding: 'utf8' });
  assert.equal(result.status, 0, `git ${args.join(' ')}: ${result.stderr}`);
  return result.stdout;
}

// A local "official source repository": one commit carrying bin/flutter that
// prints `reported`, tagged at exactly `version`.
function buildSourceRepo(version, reported = version) {
  const dir = mkdtempSync(join(tmpdir(), 'brightpath-setup-flutter-src-'));
  git(['init', '-q'], dir);
  mkdirSync(join(dir, 'bin'));
  writeFileSync(
    join(dir, 'bin', 'flutter'),
    `#!/bin/sh\nprintf 'Flutter ${reported} • channel stable • fixture\\n'\n`,
  );
  chmodSync(join(dir, 'bin', 'flutter'), 0o755);
  git(['add', '.'], dir);
  git(['-c', 'user.name=gate', '-c', 'user.email=gate@example.invalid', 'commit', '-q', '-m', 'fixture'], dir);
  git(['tag', version], dir);
  return dir;
}

function runScript({ fvmrc, cacheRoot, sourceUrl, githubPath }) {
  return spawnSync('bash', [SCRIPT, fvmrc], {
    encoding: 'utf8',
    env: {
      ...process.env,
      SETUP_FLUTTER_CACHE_ROOT: cacheRoot,
      SETUP_FLUTTER_SOURCE_URL: sourceUrl,
      GITHUB_PATH: githubPath,
    },
  });
}

function writeFvmrc(dir, version) {
  const path = join(dir, 'fvmrc.json');
  writeFileSync(path, `{
  "flutter": "${version}"
}
`);
  return path;
}

test('cold install clones the pinned tag, verifies it, stamps the cache and exports PATH', (t) => {
  const tmp = mkdtempSync(join(tmpdir(), 'brightpath-setup-flutter-'));
  t.after(() => rmSync(tmp, { recursive: true, force: true }));
  const source = buildSourceRepo('3.50.1');
  const cache = join(tmp, 'cache');
  const githubPath = join(tmp, 'github-path');
  writeFileSync(githubPath, '');

  const result = runScript({
    fvmrc: writeFvmrc(tmp, '3.50.1'),
    cacheRoot: cache,
    sourceUrl: source,
    githubPath,
  });

  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /^INSTALL: cloning Flutter 3\.50\.1 /m);
  assert.match(result.stdout, new RegExp(`^PASS: flutter --version reports 3\\.50\\.1 \\(pin 3\\.50\\.1, ${PLATFORM}\\) `, 'm'));
  assert.equal(
    readFileSync(join(cache, 'flutter-sdk', PLATFORM, '.brightpath-flutter-pin'), 'utf8').trim(),
    '3.50.1',
  );
  assert.ok(existsSync(join(cache, 'flutter-sdk', PLATFORM, 'bin', 'flutter')));
  assert.ok(
    readFileSync(githubPath, 'utf8').split('\n').includes(join(cache, 'flutter-sdk', PLATFORM, 'bin')),
    'the SDK bin directory must be appended to GITHUB_PATH',
  );
});

test('a second run reuses the cached SDK without touching the source repository', (t) => {
  const tmp = mkdtempSync(join(tmpdir(), 'brightpath-setup-flutter-'));
  t.after(() => rmSync(tmp, { recursive: true, force: true }));
  const source = buildSourceRepo('3.50.1');
  const cache = join(tmp, 'cache');
  const options = {
    fvmrc: writeFvmrc(tmp, '3.50.1'),
    cacheRoot: cache,
    githubPath: join(tmp, 'github-path'),
  };
  writeFileSync(options.githubPath, '');

  assert.equal(runScript({ ...options, sourceUrl: source }).status, 0);
  // An unreachable source proves the reuse path never clones again.
  const second = runScript({ ...options, sourceUrl: join(tmp, 'no-such-repo.git') });
  assert.equal(second.status, 0, second.stderr);
  assert.match(second.stdout, /^REUSE: cached Flutter 3\.50\.1 /m);
  assert.match(second.stdout, /^PASS: flutter --version reports 3\.50\.1 /m);
});

test('mutation: a different pin in the fvmrc fails closed against the stamped cache', (t) => {
  const tmp = mkdtempSync(join(tmpdir(), 'brightpath-setup-flutter-'));
  t.after(() => rmSync(tmp, { recursive: true, force: true }));
  const source = buildSourceRepo('3.50.1');
  const cache = join(tmp, 'cache');
  const options = {
    cacheRoot: cache,
    sourceUrl: source,
    githubPath: join(tmp, 'github-path'),
  };
  writeFileSync(options.githubPath, '');

  assert.equal(runScript({ ...options, fvmrc: writeFvmrc(tmp, '3.50.1') }).status, 0);
  const mutated = runScript({ ...options, fvmrc: writeFvmrc(tmp, '3.44.2') });
  assert.equal(mutated.status, 1);
  assert.match(mutated.stderr, /holds Flutter 3\.50\.1/);
  assert.match(mutated.stderr, /pins 3\.44\.2/);
});

test('a channel-name pin is rejected: the fvmrc must name an exact release', (t) => {
  const tmp = mkdtempSync(join(tmpdir(), 'brightpath-setup-flutter-'));
  t.after(() => rmSync(tmp, { recursive: true, force: true }));
  const result = runScript({
    fvmrc: writeFvmrc(tmp, 'stable'),
    cacheRoot: join(tmp, 'cache'),
    sourceUrl: buildSourceRepo('3.50.1'),
    githubPath: join(tmp, 'github-path'),
  });
  assert.equal(result.status, 1);
  assert.match(result.stderr, /exact Flutter release/);
});

test('an SDK reporting another version fails the version check', (t) => {
  const tmp = mkdtempSync(join(tmpdir(), 'brightpath-setup-flutter-'));
  t.after(() => rmSync(tmp, { recursive: true, force: true }));
  // Tagged 3.50.1, but the toolchain reports 3.49.0: the check must notice.
  const source = buildSourceRepo('3.50.1', '3.49.0');
  const result = runScript({
    fvmrc: writeFvmrc(tmp, '3.50.1'),
    cacheRoot: join(tmp, 'cache'),
    sourceUrl: source,
    githubPath: join(tmp, 'github-path'),
  });
  assert.equal(result.status, 1);
  assert.match(result.stderr, /reports 3\.49\.0 but the pin is 3\.50\.1/);
});

test('a missing pin file fails before anything is cloned', (t) => {
  const tmp = mkdtempSync(join(tmpdir(), 'brightpath-setup-flutter-'));
  t.after(() => rmSync(tmp, { recursive: true, force: true }));
  const result = runScript({
    fvmrc: join(tmp, 'absent.fvmrc'),
    cacheRoot: join(tmp, 'cache'),
    sourceUrl: buildSourceRepo('3.50.1'),
    githubPath: join(tmp, 'github-path'),
  });
  assert.equal(result.status, 1);
  assert.match(result.stderr, /pin file is missing/);
});

test('an unstamped cache directory fails closed instead of being adopted', (t) => {
  const tmp = mkdtempSync(join(tmpdir(), 'brightpath-setup-flutter-'));
  t.after(() => rmSync(tmp, { recursive: true, force: true }));
  const sdkDir = join(tmp, 'cache', 'flutter-sdk', PLATFORM);
  mkdirSync(sdkDir, { recursive: true });
  const result = runScript({
    fvmrc: writeFvmrc(tmp, '3.50.1'),
    cacheRoot: join(tmp, 'cache'),
    sourceUrl: buildSourceRepo('3.50.1'),
    githubPath: join(tmp, 'github-path'),
  });
  assert.equal(result.status, 1);
  assert.match(result.stderr, /exists but is unstamped/);
});
