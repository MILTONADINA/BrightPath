// INV-SEC-087 regression: non-root local jobs cannot provision OS packages.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { test } from 'node:test';
import { runInNewContext } from 'node:vm';
import { mkdtempSync } from '../test-temp-root.mjs';
import { collectSources } from '../check-agent-runner-permissions.mjs';
import { refreshedInventory } from './refresh-runner-permission-hashes.mjs';

const helper = resolve('scripts/ci/install-playwright-chromium.sh');
const forbidden = /\bsudo\b|\bapt-get\b|\bapt\s|--with-deps\b|\binstall-deps\b/;

function problems(workflow) {
  const errors = [];
  for (const [id, job] of Object.entries(workflow.jobs ?? {})) {
    // Matrix and object labels can also resolve to bp-local.
    const routing = JSON.stringify([job['runs-on'], job.strategy]);
    if (!/bp-local|vars\.BP_LINUX_RUNNER/.test(routing)) continue;
    for (const [index, step] of (job.steps ?? []).entries()) {
      if (typeof step.run === 'string' && forbidden.test(step.run)) errors.push(`${id} step ${index}: ${step.run}`);
    }
  }
  return errors;
}

function imageProblems(dockerfile, lockfile) {
  const versions = [...new Set([...lockfile.matchAll(/^ {2}playwright@(\d+\.\d+\.\d+):$/gm)].map((m) => m[1]))];
  assert.equal(versions.length, 1, 'one locked Playwright version must govern the image');
  const instructions = dockerfile.replace(/^#.*$/gm, '').replace(/\\\n\s*/g, ' ').split('\n').map((line) => line.trim().replace(/\s+/g, ' ')).join('\n');
  const run = `RUN npx -y playwright@${versions[0]} install-deps chromium && apt-get clean && find /var/lib/apt/lists -type f -delete`;
  const errors = [];
  if (!instructions.split('\n').includes(run)) errors.push('missing locked Playwright dependency install and apt cleanup');
  const installAt = instructions.indexOf(run);
  if (/^USER /m.test(instructions.slice(0, installAt))) errors.push('dependency install must precede non-root USER');
  if (!/^USER 1001:121\s*$/.test(instructions.trim().split('\n').at(-1))) errors.push('final USER changed');
  return errors;
}

const image = () => readFileSync('scripts/ops/runner/Dockerfile', 'utf8');
const lock = () => readFileSync('pnpm-lock.yaml', 'utf8');

test('every parsed local-runner workflow run step is free of root-only commands', () => {
  const names = readdirSync('.github/workflows').filter((name) => /\.ya?ml$/.test(name));
  assert.ok(names.length > 0, 'workflow scan must not be empty');
  const parsed = spawnSync('ruby', ['-rjson', '-rpsych', '-e',
    'STDOUT.write(JSON.generate(JSON.parse(STDIN.read).map { |s| Psych.safe_load(s, aliases: false) }))'], {
    input: JSON.stringify(names.map((name) => readFileSync(join('.github/workflows', name), 'utf8'))), encoding: 'utf8',
  });
  assert.equal(parsed.status, 0, parsed.stderr);
  let walked = 0;
  const errors = JSON.parse(parsed.stdout).flatMap((workflow, i) => {
    walked += Object.values(workflow.jobs ?? {}).filter((job) => /bp-local|vars\.BP_LINUX_RUNNER/.test(JSON.stringify(job))).length;
    return problems(workflow).map((error) => `${names[i]}: ${error}`);
  });
  assert.ok(walked > 0, 'must walk local-runner jobs');
  assert.deepEqual(errors, []);
});

test('class guard refuses every forbidden command for label, expression and matrix routing', () => {
  for (const command of ['sudo true', 'apt-get update', 'apt install x', 'playwright install --with-deps chromium', 'playwright install-deps chromium']) {
    for (const routing of [
      { 'runs-on': ['self-hosted', 'bp-local'] },
      { 'runs-on': '${{ fromJSON(vars.BP_LINUX_RUNNER) }}' },
      { 'runs-on': { labels: ['bp-local'] } },
      { 'runs-on': '${{ matrix.runner }}', strategy: { matrix: { runner: ['bp-local', 'ubuntu-latest'] } } },
    ]) assert.equal(problems({ jobs: { build: { ...routing, steps: [{ run: command }] } } }).length, 1, command);
  }
});

test('hosted-only jobs and helper calls are admitted', () => {
  assert.deepEqual(problems({ jobs: {
    hosted: { 'runs-on': 'ubuntu-latest', steps: [{ run: 'sudo apt-get update' }] },
    local: { 'runs-on': ['bp-local'], steps: [{ run: 'bash scripts/ci/install-playwright-chromium.sh marketing' }, { uses: 'example/action' }] },
  } }), []);
});

test('runner image installs locked Playwright OS deps before the unchanged final USER', () => {
  assert.deepEqual(imageProblems(image(), lock()), []);
});

test('image guard refuses version drift, commented install, missing cleanup and early USER', () => {
  const original = image();
  const version = /^ {2}playwright@(\d+\.\d+\.\d+):$/m.exec(lock())[1];
  for (const changed of [
    original.replace(`RUN npx -y playwright@${version}`, 'RUN npx -y playwright@0.0.1'),
    original.replace('RUN npx -y playwright@', '# RUN npx -y playwright@'),
    original.replace('install-deps chromium \\\n    && apt-get clean', 'install-deps chromium \\\n    && true'),
    original.replace('RUN npx -y playwright@', 'USER 1001:121\nRUN npx -y playwright@'),
  ]) assert.ok(imageProblems(changed, lock()).length > 0);
  const upgradedLock = lock().replaceAll(`playwright@${version}:`, 'playwright@0.0.1:');
  assert.notEqual(upgradedLock, lock());
  assert.ok(imageProblems(original, upgradedLock).length > 0, 'a lockfile upgrade requires an image update');
});

function sandbox({ uid = '1001', sudo = 1, ldd = 0, missing = false, shell = true, install = 0 } = {}, args = ['marketing']) {
  const dir = mkdtempSync(join(tmpdir(), 'bp-chromium-spec-'));
  const bin = join(dir, 'bin');
  const shellRoot = join(dir, 'chromium_headless_shell-1248');
  mkdirSync(bin);
  mkdirSync(shellRoot);
  if (shell) writeFileSync(join(shellRoot, 'chrome-headless-shell'), 'fixture');
  const log = join(dir, 'argv.jsonl');
  const put = (name, body) => writeFileSync(join(bin, name), `#!/bin/bash\n${body}\n`, { mode: 0o755 });
  put('id', `echo ${uid}`);
  put('sudo', `printf '%s\\n' "$*" >> "$SUDO_LOG"; exit ${sudo}`);
  // A transport stub captures every argv field that crosses from bash to pnpm.
  put('pnpm', `"$REAL_NODE" -e 'require("node:fs").appendFileSync(process.env.ARGV_LOG, JSON.stringify(process.argv.slice(1))+"\\n")' -- "$@"
if [[ "$4" == node ]]; then printf '%s' "$SHELL_ROOT"; else exit ${install}; fi`);
  put('ldd', `printf '%s\\n' "$*" > "$LDD_LOG"; echo '${missing ? 'libtest.so => not found' : 'libtest.so => /lib/libtest.so'}'; exit ${ldd}`);
  const result = spawnSync('bash', [helper, ...args], { encoding: 'utf8', env: {
    ...process.env, PATH: `${bin}:${process.env.PATH}`, REAL_NODE: process.execPath,
    ARGV_LOG: log, SUDO_LOG: join(dir, 'sudo.log'), LDD_LOG: join(dir, 'ldd.log'), SHELL_ROOT: shellRoot,
  } });
  const calls = result.status === 2 ? [] : readFileSync(log, 'utf8').trim().split('\n').map((line) => JSON.parse(line));
  return { result, calls, dir, shellRoot };
}

test('root installs with dependencies and preserves the exact filter argv', () => {
  const { result, calls } = sandbox({ uid: '0' }, ['@brightpath/portal']);
  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual(calls, [['--filter', '@brightpath/portal', 'exec', 'playwright', 'install', '--with-deps', 'chromium']]);
});

test('passwordless sudo uses hosted install-with-dependencies', () => {
  const { result, calls, dir } = sandbox({ sudo: 0 });
  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual(calls, [['--filter', 'marketing', 'exec', 'playwright', 'install', '--with-deps', 'chromium']]);
  assert.equal(readFileSync(join(dir, 'sudo.log'), 'utf8'), '-n true\n');
});

test('non-root installs browsers only and checks the exact installed shell with ldd', () => {
  const { result, calls, dir, shellRoot } = sandbox();
  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual(calls[0], ['--filter', 'marketing', 'exec', 'playwright', 'install', 'chromium']);
  assert.deepEqual(calls[1].slice(0, 5), ['--filter', 'marketing', 'exec', 'node', '-e']);
  let resolved = '';
  runInNewContext(calls[1][5], {
    require: (name) => {
      assert.equal(name, '@playwright/test');
      return { chromium: { executablePath: () => '/cache/chromium-1248/chrome-linux64/chrome' } };
    },
    process: { stdout: { write: (value) => { resolved += value; } } },
  });
  assert.equal(resolved, '/cache/chromium_headless_shell-1248');
  assert.equal(readFileSync(join(dir, 'ldd.log'), 'utf8').trim(), join(shellRoot, 'chrome-headless-shell'));
  assert.match(result.stdout, /PASS: installed Chromium headless shell/);
});

test('missing shared libraries fail loudly without attempting escalation', () => {
  const { result, calls } = sandbox({ missing: true });
  assert.equal(result.status, 1);
  assert.match(result.stderr, /runner image lacks Chromium OS dependencies/);
  assert.equal(calls.length, 2);
});

test('failed dependency validation is fatal', () => {
  const { result } = sandbox({ ldd: 1 });
  assert.equal(result.status, 1);
  assert.match(result.stderr, /cannot validate Chromium dependencies/);
});

test('missing installed headless shell is fatal', () => {
  const { result } = sandbox({ shell: false });
  assert.equal(result.status, 1);
  assert.match(result.stderr, /headless shell not found uniquely/);
});

test('bad arguments and failed browser downloads propagate nonzero exit status', () => {
  assert.equal(sandbox({}, []).result.status, 2);
  assert.equal(sandbox({}, ['']).result.status, 2);
  const { result, calls } = sandbox({ install: 7 });
  assert.equal(result.status, 7);
  assert.equal(calls.length, 1);
});

test('permission hash generator changes only provenance and refuses permission changes', () => {
  const dir = mkdtempSync(join(tmpdir(), 'bp-runner-hashes-'));
  for (const [name, text] of Object.entries(collectSources(process.cwd()))) {
    mkdirSync(dirname(join(dir, name)), { recursive: true });
    writeFileSync(join(dir, name), text);
  }
  const target = join(dir, 'docs/security/agent-runner-permissions.json');
  mkdirSync(dirname(target), { recursive: true });
  const original = JSON.parse(readFileSync('docs/security/agent-runner-permissions.json', 'utf8'));
  const reviewedHash = original.sources[0].sha256;
  original.sources[0].sha256 = 'a'.repeat(64);
  writeFileSync(target, JSON.stringify(original));
  const refreshed = JSON.parse(refreshedInventory(dir, 'a'.repeat(40)));
  assert.equal(refreshed.sourceCommit, 'a'.repeat(40));
  assert.equal(refreshed.sources[0].sha256, reviewedHash);
  assert.deepEqual({ ...refreshed, sourceCommit: original.sourceCommit, sources: original.sources }, original);
  const hostile = { ...original, reviewStatus: 'authorized' };
  writeFileSync(target, JSON.stringify(hostile));
  assert.throws(() => refreshedInventory(dir, 'a'.repeat(40)), /boundary:/);
  writeFileSync(target, JSON.stringify({ ...original, sources: original.sources.slice(1) }));
  assert.throws(() => refreshedInventory(dir, 'a'.repeat(40)), /source path changes require independent review/);
});
