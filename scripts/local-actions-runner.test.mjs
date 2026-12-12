import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { chmodSync, mkdtempSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

// BP_TEST_SCRIPT lets a reviewer point the spec at another copy of the script.
const SCRIPT = process.env.BP_TEST_SCRIPT || resolve('scripts/ops/local-actions-runner.sh');

function sandbox({ docker, gh }) {
  const dir = mkdtempSync(join(tmpdir(), 'bp-runner-spec-'));
  const bin = join(dir, 'bin');
  spawnSync('mkdir', ['-p', bin, join(dir, 'state')]);
  const put = (name, body) => {
    const f = join(bin, name);
    writeFileSync(f, `#!/bin/bash\n${body}\n`);
    chmodSync(f, 0o755);
  };
  // The script creates/removes job workdirs through a throwaway `docker run
  // --entrypoint sh ... -c <script> vm_sh <args>`; run that script locally.
  const vmShim =
    'for a in "$@"; do if [ "$a" = --entrypoint ]; then while [ "$1" != -c ]; do shift; done; shift; exec sh -c "$@"; fi; done\n';
  // Every docker/gh invocation is recorded (docker.log.all / docker.log.gh.all).
  put('docker', 'echo "$@" >>"$DOCKER_LOG.all"\n' + vmShim + docker);
  put('gh', 'echo "$@" >>"$DOCKER_LOG.gh.all"\n' + gh);
  // df reports BP_TEST_DF_KB (default 200 GiB) as the Available column; once a
  // build-cache prune was logged it reports BP_TEST_DF_AFTER_KB if set. The values
  // `fail` and `garbage` simulate a df that errors / prints no integer.
  put(
    'df',
    'v="${BP_TEST_DF_KB:-209715200}"\n' +
      'if [ -n "$BP_TEST_DF_AFTER_KB" ] && grep -q "builder prune" "$DOCKER_LOG.all" 2>/dev/null; then v="$BP_TEST_DF_AFTER_KB"; fi\n' +
      'case "$v" in fail) exit 1;; garbage) echo nonsense; exit 0;; esac\n' +
      'echo "Filesystem 1024-blocks Used Available Capacity Mounted on"\n' +
      'echo "/dev/vda1 1 1 $v 1% /"',
  );
  put('colima', 'exit 0');
  const env = {
    ...process.env,
    PATH: `${bin}:${process.env.PATH}`,
    BP_RUNNER_STATE: join(dir, 'state'),
    BP_RUNNER_BASE: join(dir, 'base'),
    DOCKER_LOG: join(dir, 'docker.log'),
  };
  return { dir, env, state: join(dir, 'state') };
}

function bash(code, env) {
  return spawnSync('bash', ['-c', `source ${SCRIPT}; ${code}`], { env, encoding: 'utf8' });
}

test('BP_RUNNER_BASE overrides the default workdir root (on the VM disk)', () => {
  const sb = sandbox({ docker: 'exit 0', gh: 'exit 0' });
  const r = bash('echo "$BASE"', sb.env);
  assert.equal(r.stdout.trim(), join(sb.dir, 'base'));
  const d = bash('echo "$BASE"', { ...sb.env, BP_RUNNER_BASE: '' });
  assert.equal(d.stdout.trim(), '/var/lib/bp-runner');
});

test('supervisor_pid rejects a non-numeric or negative pid file', () => {
  const sb = sandbox({ docker: 'exit 0', gh: 'exit 0' });
  writeFileSync(join(sb.state, 'supervisor-1.pid'), '-1\n');
  const r = bash('supervisor_pid 1 && echo ACCEPTED || echo REJECTED', sb.env);
  assert.match(r.stdout, /REJECTED/);
});

test('supervisor_pid rejects a live pid that is not the supervisor', () => {
  const sb = sandbox({ docker: 'exit 0', gh: 'exit 0' });
  const victim = spawn('sleep', ['30']);
  try {
    writeFileSync(join(sb.state, 'supervisor-1.pid'), `${victim.pid}\n`);
    const r = bash('supervisor_pid 1 && echo ACCEPTED || echo REJECTED', sb.env);
    assert.match(r.stdout, /REJECTED/);
  } finally {
    victim.kill();
  }
});

test('stop survives docker ps failing (VM down) and still cleans up', () => {
  const sb = sandbox({ docker: 'exit 1', gh: 'exit 0' });
  const r = spawnSync('bash', [SCRIPT, 'stop'], { env: sb.env, encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /no runner supervisor or container was running/);
});

test('a TERM during token minting never starts a container', async () => {
  const sb = sandbox({
    docker: 'echo "$@" >>"$DOCKER_LOG"; exit 0',
    gh: 'touch "$DOCKER_LOG.gh-started"; sleep 2; echo tok',
  });
  const child = spawnTracked([SCRIPT, 'supervise', '1'], sb.env);
  await waitFor(() => existsSync(`${sb.env.DOCKER_LOG}.gh-started`), 'token mint to start');
  child.kill('SIGTERM');
  await new Promise((r) => child.on('exit', r));
  const log = existsSync(sb.env.DOCKER_LOG) ? readFileSync(sb.env.DOCKER_LOG, 'utf8') : '';
  assert.doesNotMatch(log, /^run /m);
});

test('container output reaches the supervisor log, not /dev/null', async () => {
  const sb = sandbox({
    docker: 'if [ "$1" = run ]; then echo CRASH-MARKER-XYZ; exit 1; fi; exit 0',
    gh: 'echo tok',
  });
  const child = spawnTracked([SCRIPT, 'supervise', '1'], sb.env);
  let out = '';
  child.stdout.on('data', (d) => (out += d));
  child.stderr.on('data', (d) => (out += d));
  await waitFor(() => /CRASH-MARKER-XYZ/.test(out), 'container output in the supervisor log');
  child.kill('SIGTERM');
  await new Promise((r) => child.on('exit', r));
  assert.match(out, /CRASH-MARKER-XYZ/);
  assert.doesNotMatch(out, /\btok\b/);
});

// Poll a condition instead of sleeping a fixed time: stays correct on a loaded host.
async function waitFor(cond, what, timeoutMs = 15000) {
  const end = Date.now() + timeoutMs;
  while (Date.now() < end) {
    if (cond()) return;
    await new Promise((r) => setTimeout(r, 25));
  }
  assert.fail(`timed out waiting for ${what}`);
}
const fileHas = (f, re) => () => existsSync(f) && re.test(readFileSync(f, 'utf8'));

// Every supervisor a test starts runs in its own process group, every exit wait is bounded, and all groups
// are killed after the file: a regressed script must FAIL its tests, never hang the suite. (2026-12-11: with the
// disk guard call removed, timed-out tests left supervisor subshells looping and the file never finished.)
const groups = new Set();
function spawnTracked(args, env) {
  const child = spawn('bash', args, { env, detached: true });
  groups.add(child.pid);
  return child;
}
const killGroup = (pid) => {
  try {
    process.kill(-pid, 'SIGKILL');
  } catch {
    // the group is already gone
  }
};
after(() => groups.forEach(killGroup));
const waitExit = (child, ms = 20000) =>
  new Promise((resolve, reject) => {
    if (child.exitCode !== null || child.signalCode !== null) return resolve(child.exitCode);
    const timer = setTimeout(() => {
      killGroup(child.pid);
      reject(new Error(`supervisor ${child.pid} did not exit within ${ms} ms`));
    }, ms);
    child.once('exit', (code) => {
      clearTimeout(timer);
      resolve(code);
    });
  });

test('registration token is in the docker environment, never in argv', async () => {
  const sb = sandbox({
    docker:
      'if [ "$1" = run ]; then echo "$@" >>"$DOCKER_LOG"; echo "ENV=$RUNNER_TOKEN" >>"$DOCKER_LOG.env"; fi; exit 0',
    gh: 'echo SECRET-TOKEN-QRS',
  });
  const child = spawnTracked([SCRIPT, 'supervise', '1'], sb.env);
  await waitFor(fileHas(`${sb.env.DOCKER_LOG}.env`, /ENV=SECRET-TOKEN-QRS/), 'docker run to be logged');
  child.kill('SIGTERM');
  await waitExit(child);
  const argv = readFileSync(sb.env.DOCKER_LOG, 'utf8');
  assert.match(argv, /-e RUNNER_TOKEN /);
  // An ephemeral runner must never self-update mid-job (the job is then lost).
  assert.match(argv, /-e DISABLE_AUTO_UPDATE=1 /);
  assert.doesNotMatch(argv, /SECRET-TOKEN-QRS/);
  assert.match(readFileSync(`${sb.env.DOCKER_LOG}.env`, 'utf8'), /ENV=SECRET-TOKEN-QRS/);
});

test('the per-job workdir is removed after the job', async () => {
  const sb = sandbox({
    docker:
      'if [ "$1" = run ]; then for a in "$@"; do case "$a" in RUNNER_WORKDIR=*) d="${a#RUNNER_WORKDIR=}"; echo "$d" >>"$DOCKER_LOG"; touch "$d/artifact";; esac; done; fi; exit 0',
    gh: 'echo tok',
  });
  const child = spawnTracked([SCRIPT, 'supervise', '1'], sb.env);
  await waitFor(fileHas(sb.env.DOCKER_LOG, /\S/), 'the job workdir to be logged');
  child.kill('SIGTERM');
  await waitExit(child);
  const dirs = readFileSync(sb.env.DOCKER_LOG, 'utf8').trim().split('\n');
  assert.ok(dirs.length >= 1 && dirs[0].length > 0);
  for (const d of dirs) assert.equal(existsSync(d), false, d);
});

test('next_backoff doubles and caps at 300', () => {
  const sb = sandbox({ docker: 'exit 0', gh: 'exit 0' });
  const r = bash('next_backoff 5; next_backoff 10; next_backoff 160; next_backoff 300', sb.env);
  assert.equal(r.stdout.trim().split('\n').join(','), '10,20,300,300');
});

test('a failing token mint backs off and leaves no workdir behind', async () => {
  const sb = sandbox({ docker: 'echo "$@" >>"$DOCKER_LOG"; exit 0', gh: 'exit 1' });
  const child = spawnTracked([SCRIPT, 'supervise', '1'], sb.env);
  let err = '';
  child.stderr.on('data', (d) => (err += d));
  await waitFor(() => /retry in 5s/.test(err), 'the backoff message');
  child.kill('SIGTERM');
  await waitExit(child);
  assert.match(err, /could not mint a registration token; retry in 5s/);
  const log = existsSync(sb.env.DOCKER_LOG) ? readFileSync(sb.env.DOCKER_LOG, 'utf8') : '';
  assert.doesNotMatch(log, /^run /m);
});

test('stop deregisters stale offline bp-local runners', () => {
  const sb = sandbox({
    docker: 'exit 0',
    gh: 'echo "$@" >>"$DOCKER_LOG.gh"; case "$*" in *DELETE*) exit 0;; esac; echo 4242',
  });
  const r = spawnSync('bash', [SCRIPT, 'stop'], { env: sb.env, encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /deregistered stale runner 4242/);
  assert.match(readFileSync(`${sb.env.DOCKER_LOG}.gh`, 'utf8'), /-X DELETE repos\/.*\/actions\/runners\/4242/);
});

test('pid files live in the host state dir, outside the VM workdir root BASE', () => {
  const sb = sandbox({ docker: 'exit 0', gh: 'exit 0' });
  const r = bash('pidfile 1; echo "$BASE"', sb.env);
  const [pf, base] = r.stdout.trim().split('\n');
  assert.equal(pf, join(sb.state, 'supervisor-1.pid'));
  assert.equal(pf.startsWith(base), false);
});

test('supervisor_pid accepts a real supervise process', async () => {
  const sb = sandbox({ docker: 'exit 0', gh: 'touch "$DOCKER_LOG.gh-started"; sleep 20; echo tok' });
  const sup = spawnTracked([SCRIPT, 'supervise', '1'], sb.env);
  try {
    await waitFor(() => existsSync(`${sb.env.DOCKER_LOG}.gh-started`), 'token mint to start');
    writeFileSync(join(sb.state, 'supervisor-1.pid'), `${sup.pid}\n`);
    const r = bash('supervisor_pid 1 && echo ACCEPTED || echo REJECTED', sb.env);
    assert.match(r.stdout, /ACCEPTED/);
  } finally {
    sup.kill('SIGKILL');
  }
});

test('TERM between the stopping check and container creation leaves no docker run behind', async () => {
  // docker run is still starting (container not created); docker stop finds nothing.
  const sb = sandbox({
    docker: 'if [ "$1" = run ]; then echo $$ >"$DOCKER_LOG.pid"; exec sleep 30; fi; exit 0',
    gh: 'echo tok',
  });
  const child = spawnTracked([SCRIPT, 'supervise', '1'], sb.env);
  await waitFor(() => existsSync(`${sb.env.DOCKER_LOG}.pid`) && /\d/.test(readFileSync(`${sb.env.DOCKER_LOG}.pid`, 'utf8')), 'docker run to start');
  const runPid = Number(readFileSync(`${sb.env.DOCKER_LOG}.pid`, 'utf8'));
  child.kill('SIGTERM');
  await waitExit(child);
  const isAlive = () => {
    try {
      process.kill(runPid, 0);
      return true;
    } catch {
      return false;
    }
  };
  try {
    await waitFor(() => !isAlive(), 'the docker run client to exit', 3000);
  } finally {
    if (isAlive()) process.kill(runPid, 'SIGKILL');
  }
});

// Run supervise inside a sourced shell so the spec can shadow `kill` / `docker`.
function inShell(sb, prelude) {
  return spawnTracked(['-c', `source ${SCRIPT}; ${prelude}; supervise 1`], sb.env);
}

test('TERM during a later iteration never signals the previous job pid', async () => {
  const sb = sandbox({
    docker: 'if [ "$1" = run ]; then echo $$ >>"$DOCKER_LOG.pid"; fi; exit 0',
    gh: 'n="$DOCKER_LOG.n"; if [ -e "$n" ]; then touch "$n.second"; sleep 3; fi; touch "$n"; echo tok',
  });
  const klog = `${sb.env.DOCKER_LOG}.kill`;
  const child = inShell(sb, `kill() { echo "$*" >>"${klog}"; builtin kill "$@"; }`);
  await waitFor(() => existsSync(`${sb.env.DOCKER_LOG}.n.second`), 'the second token mint');
  child.kill('SIGTERM');
  await waitExit(child);
  const oldPid = readFileSync(`${sb.env.DOCKER_LOG}.pid`, 'utf8').trim().split('\n')[0];
  const kills = existsSync(klog) ? readFileSync(klog, 'utf8') : '';
  assert.doesNotMatch(kills, new RegExp(`-TERM ${oldPid}\\b`), kills);
});

test('TERM landing right after the docker run fork still stops the supervisor', async () => {
  const sb = sandbox({ docker: 'exit 0', gh: 'echo tok' });
  const pidf = `${sb.env.DOCKER_LOG}.pid`;
  // The backgrounded docker run signals its supervisor immediately, so on_term
  // can run before the parent records child=$!: no child, no container yet.
  const child = inShell(
    sb,
    `docker() { if [ "$1" = run ] && [[ "$*" != *--entrypoint* ]]; then builtin kill -TERM $$; exec sh -c 'echo $$ >"${pidf}"; exec sleep 30'; fi; command docker "$@"; }`,
  );
  const exited = await Promise.race([
    waitExit(child).then(() => true),
    new Promise((r) => setTimeout(() => r(false), 5000)),
  ]);
  try {
    process.kill(Number(readFileSync(pidf, 'utf8')), 'SIGKILL');
  } catch {}
  if (!exited) child.kill('SIGKILL');
  assert.equal(exited, true, 'supervisor hung in wait after TERM');
});

test('help prints only the header comment and documents every env override', () => {
  const r = spawnSync('bash', [SCRIPT, 'help'], { encoding: 'utf8' });
  assert.equal(r.status, 0);
  assert.doesNotMatch(r.stdout, /set -euo pipefail/);
  assert.doesNotMatch(r.stdout, /\n\n$/);
  for (const v of ['BP_RUNNER_STATE', 'BP_RUNNER_BASE', 'BP_RUNNER_VM', 'BP_RUNNER_VM_CPUS', 'BP_RUNNER_VM_MEMORY', 'BP_RUNNER_MIN_FREE_GB']) {
    assert.match(r.stdout, new RegExp(v));
  }
});

test('runbook lists every apt package the Dockerfile installs', () => {
  const df = readFileSync(resolve('scripts/ops/runner/Dockerfile'), 'utf8');
  const doc = readFileSync(resolve('docs/ops/LOCAL_ACTIONS_RUNNER.md'), 'utf8');
  const block = df.split('--no-install-recommends')[1].split('&&')[0];
  const pkgs = block.split('\n').map((l) => l.replace(/\\$/, '').trim()).filter((l) => /^[a-z0-9][a-z0-9+.-]*$/.test(l));
  assert.ok(pkgs.length >= 15);
  for (const p of pkgs) assert.ok(doc.includes('`' + p + '`'), `runbook missing ${p}`);
});

test('image ships a digest-pinned system Node 22 ahead of the base Node 18', () => {
  // pnpm/action-setup runs before setup-node and its @pnpm/exe installer crashes on Node 18.
  const df = readFileSync(resolve('scripts/ops/runner/Dockerfile'), 'utf8');
  assert.match(df, /^FROM node:22\.[0-9]+\.[0-9]+-bookworm-slim@sha256:[0-9a-f]{64} AS node$/m);
  assert.match(df, /^COPY --from=node \/usr\/local\/bin\/node \/usr\/local\/bin\/node$/m);
  assert.match(df, /node --version \| grep -q '\^v22\\\.'/);
  assert.match(df, /^COPY --from=node \/usr\/local\/lib\/node_modules \/usr\/local\/lib\/node_modules$/m);
  assert.match(df, /ln -sf \.\.\/lib\/node_modules\/npm\/bin\/npm-cli\.js \/usr\/local\/bin\/npm/);
  assert.match(df, /ln -sf \.\.\/lib\/node_modules\/npm\/bin\/npx-cli\.js \/usr\/local\/bin\/npx/);
  assert.match(df, /ln -sf \.\.\/lib\/node_modules\/corepack\/dist\/corepack\.js \/usr\/local\/bin\/corepack/);
  assert.match(df, /&& npm --version$/m);
  assert.ok(df.indexOf('FROM node:') < df.indexOf('FROM myoung34/github-runner@sha256:'));
});

// ensure_vm: colima stub whose `ssh` prints a realistic /proc/mounts: the VM's own
// disk plus one virtiofs line per given share (sshExit simulates an unreachable VM).
function vmSandbox(shares, start = 'exit 0', sshExit = 0) {
  const sb = sandbox({ docker: 'exit 0', gh: 'exit 0' });
  const f = join(sb.dir, 'bin', 'colima');
  const table = ['/dev/vda1 / ext4 rw,relatime 0 0', 'proc /proc proc rw 0 0']
    .concat(shares ? shares.split('\n').map((s) => `mount0 ${s} virtiofs rw,relatime 0 0`) : [])
    .join('\n');
  writeFileSync(
    f,
    `#!/bin/bash\necho \"$@\" >>\"$DOCKER_LOG.colima\"\ncase \"$1\" in ssh) [ ${sshExit} = 0 ] || exit ${sshExit}; printf '%s\\n' '${table}';; start) ${start};; esac\nexit 0\n`,
  );
  chmodSync(f, 0o755);
  return sb;
}

test('ensure_vm accepts a VM with no host share', () => {
  const sb = vmSandbox('');
  const r = bash('ensure_vm && echo OK', sb.env);
  assert.match(r.stdout, /OK/, r.stderr);
});

test('ensure_vm refuses ANY host share, including the old BASE-only share', () => {
  for (const shares of ['/private/tmp/bp-runner', '/Users/milto', '/private/tmp/bp-runner\n/Users/milto']) {
    const sb = vmSandbox(shares);
    const r = bash('ensure_vm; echo "rc=$?"', sb.env);
    assert.doesNotMatch(r.stdout, /rc=0/);
    assert.match(r.stderr, /refusing: .* has host shares .* expected none/);
    assert.match(r.stderr, /recreate it without shares/);
  }
});

test('ensure_vm refuses when the VM mount table cannot be read', () => {
  const sb = vmSandbox('', 'exit 0', 1);
  const r = bash('ensure_vm; echo "rc=$?"', sb.env);
  assert.doesNotMatch(r.stdout, /rc=0/);
  assert.match(r.stderr, /refusing: cannot read the .* VM mount table/);
});

test('a new VM is created without any --mount share', () => {
  const sb = vmSandbox('', 'exit 1');
  // status fails (exit 1 is only for start); make status fail via a dedicated stub
  const f = join(sb.dir, 'bin', 'colima');
  writeFileSync(
    f,
    '#!/bin/bash\necho "$@" >>"$DOCKER_LOG.colima"\ncase "$1" in status) exit 1;; esac\nexit 0\n',
  );
  chmodSync(f, 0o755);
  bash('ensure_vm', sb.env);
  const log = readFileSync(`${sb.env.DOCKER_LOG}.colima`, 'utf8');
  assert.match(log, /^start .*--mount none/m);
  assert.doesNotMatch(log, /--mount \//);
});

test('INV-VERIFY-050 names the supervisor spec job, its test and the script', () => {
  const spec = readFileSync(resolve('docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md'), 'utf8');
  const wf = readFileSync(resolve('.github/workflows/code-quality-gates.yml'), 'utf8');
  const jobName = /^\s+name: (Runner supervisor spec)$/m.exec(wf);
  assert.ok(jobName, 'code-quality-gates.yml lost the Runner supervisor spec job');
  const clause = spec.slice(spec.indexOf('### INV-VERIFY-050'));
  for (const needle of [jobName[1], 'scripts/ops/local-actions-runner.sh', 'scripts/local-actions-runner.test.mjs']) {
    assert.ok(clause.includes(needle), `INV-VERIFY-050 does not name ${needle}`);
  }
});

test('vm_rmdir refuses a directory the VM cannot see (walked-entries floor)', () => {
  const sb = sandbox({ docker: 'exit 0', gh: 'exit 0' });
  const missing = join(sb.dir, 'no-such-dir');
  const r = bash(`vm_rmdir "${missing}" || echo "rc=$?"`, sb.env);
  assert.match(r.stdout, /rc=1/);
  assert.match(r.stderr, /vm_rmdir: walked 0 entries under .*no-such-dir; floor is 1/);
});

test('vm_rmdir removes an existing directory and its contents', () => {
  const sb = sandbox({ docker: 'exit 0', gh: 'exit 0' });
  const dir = join(sb.dir, 'job');
  spawnSync('mkdir', ['-p', join(dir, 'sub')]);
  writeFileSync(join(dir, 'sub', 'artifact'), 'x');
  const r = bash(`vm_rmdir "${dir}"; echo "rc=$?"`, sb.env);
  assert.match(r.stdout, /rc=0/);
  assert.equal(existsSync(dir), false);
});

test('stop removes a stale supervisor pid file with rm -f semantics', () => {
  const sb = sandbox({ docker: 'exit 1', gh: 'exit 0' });
  const pidfile = join(sb.state, 'supervisor-7.pid');
  writeFileSync(pidfile, '999999\n');
  const findLog = join(sb.dir, 'find.log');
  const findShim = join(sb.dir, 'bin', 'find');
  writeFileSync(findShim, `#!/bin/bash\necho "$@" >> "${findLog}"\nexec /usr/bin/find "$@"\n`);
  chmodSync(findShim, 0o755);
  const r = spawnSync('bash', [SCRIPT, 'stop'], { env: sb.env, encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr);
  assert.equal(existsSync(pidfile), false);
  assert.equal(existsSync(findLog), false, 'stop must not shell out to find for pidfiles');
  assert.match(readFileSync(SCRIPT, 'utf8'), /^\s+rm -f "\$f"$/m);
});

// Disk guard: a slot holds (no token, no container) while the VM disk is low.
const readLog = (sb, suffix) => {
  const f = `${sb.env.DOCKER_LOG}${suffix}`;
  return existsSync(f) ? readFileSync(f, 'utf8') : '';
};
async function superviseUntil(sb, re, what) {
  const child = spawnTracked([SCRIPT, 'supervise', '1'], sb.env);
  let err = '';
  child.stderr.on('data', (d) => (err += d));
  try {
    await waitFor(() => re.test(err), what);
  } finally {
    child.kill('SIGTERM');
    await waitExit(child);
  }
  return err;
}
const LOW_KB = '10485760'; // 10 GiB
const HIGH_KB = '104857600'; // 100 GiB
const noRunnerStarted = (log) => assert.doesNotMatch(log, /--name bp-runner-1/);

test('disk guard: low disk that reclaim cannot fix mints no token, starts nothing, prunes safely', async () => {
  const sb = sandbox({ docker: 'exit 0', gh: 'echo tok' });
  sb.env.BP_TEST_DF_KB = LOW_KB;
  const err = await superviseUntil(sb, /holding/, 'the hold message');
  assert.match(err, /slot 1: VM disk 10 GB free < 25 GB; holding/);
  const log = readLog(sb, '.all');
  assert.match(log, /^ps -a --filter status=exited --format/m);
  assert.doesNotMatch(log, /container prune/);
  assert.match(log, /^image prune -f$/m);
  assert.match(log, /^builder prune -f --max-used-space 3GB$/m);
  assert.doesNotMatch(log, /volume prune|system prune|image prune .*-a|--all/);
  noRunnerStarted(log);
  assert.equal(readLog(sb, '.gh.all'), '', 'no registration token may be minted');
});

test('disk guard: low disk that reclaim fixes lets the job proceed', async () => {
  const sb = sandbox({ docker: 'exit 0', gh: 'echo tok' });
  sb.env.BP_TEST_DF_KB = LOW_KB;
  sb.env.BP_TEST_DF_AFTER_KB = HIGH_KB;
  const child = spawnTracked([SCRIPT, 'supervise', '1'], sb.env);
  await waitFor(() => /--name bp-runner-1/.test(readLog(sb, '.all')), 'the job container to start');
  child.kill('SIGTERM');
  await waitExit(child);
  const log = readLog(sb, '.all');
  assert.ok(log.indexOf('builder prune') < log.indexOf('--name bp-runner-1'), 'reclaim runs before the job');
  assert.match(readLog(sb, '.gh.all'), /registration-token/);
  assert.doesNotMatch(log, /volume prune|system prune|image prune .*-a/);
});

test('disk guard: healthy disk runs no prune at all', async () => {
  const sb = sandbox({ docker: 'exit 0', gh: 'echo tok' });
  const child = spawnTracked([SCRIPT, 'supervise', '1'], sb.env);
  await waitFor(() => /--name bp-runner-1/.test(readLog(sb, '.all')), 'the job container to start');
  child.kill('SIGTERM');
  await waitExit(child);
  assert.doesNotMatch(readLog(sb, '.all'), /prune/);
});

test('disk guard: unmeasurable free space holds (fails closed) with no token', async () => {
  for (const bad of ['fail', 'garbage']) {
    const sb = sandbox({ docker: 'exit 0', gh: 'echo tok' });
    sb.env.BP_TEST_DF_KB = bad;
    const err = await superviseUntil(sb, /holding/, `the hold message for ${bad}`);
    assert.match(err, /slot 1: cannot measure VM disk free space; holding/);
    noRunnerStarted(readLog(sb, '.all'));
    assert.equal(readLog(sb, '.gh.all'), '', bad);
    assert.doesNotMatch(readLog(sb, '.all'), /volume prune|system prune|image prune .*-a/);
  }
});

test('disk guard: an invalid BP_RUNNER_MIN_FREE_GB is rejected at startup, a valid one is honoured', async () => {
  for (const bad of ['abc', '0', '-5', '2.5', '25GB', '99999999999999999999', '1000000']) {
    const sb = sandbox({ docker: 'exit 0', gh: 'echo tok' });
    sb.env.BP_RUNNER_MIN_FREE_GB = bad;
    // timeout: a regressed validator would otherwise start a real supervise loop and hang.
    const r = spawnSync('bash', [SCRIPT, 'supervise', '1'], { env: sb.env, encoding: 'utf8', timeout: 5000, killSignal: 'SIGKILL' });
    assert.equal(r.status, 2, bad);
    assert.match(r.stderr, /BP_RUNNER_MIN_FREE_GB must be a positive integer/, bad);
    assert.equal(readLog(sb, '.gh.all'), '', bad);
    assert.equal(readLog(sb, '.all'), '', bad);
  }
  // 10 GiB free is below the default 25 but above an explicit 5: proceeds, no prune.
  const sb = sandbox({ docker: 'exit 0', gh: 'echo tok' });
  sb.env.BP_TEST_DF_KB = LOW_KB;
  sb.env.BP_RUNNER_MIN_FREE_GB = '5';
  const child = spawnTracked([SCRIPT, 'supervise', '1'], sb.env);
  await waitFor(() => /--name bp-runner-1/.test(readLog(sb, '.all')), 'the job container to start');
  child.kill('SIGTERM');
  await waitExit(child);
  assert.doesNotMatch(readLog(sb, '.all'), /prune/);
});

// Fail fast: a regressed guard must fail by assertion, never hang CI.
const GUARD_TIMEOUT = { timeout: 60000 };

test('disk guard: only containers that FINISHED over 10 minutes ago are removed', GUARD_TIMEOUT, async () => {
  const stub =
    'case "$1" in\n' +
    'ps) printf "oldfin\\nnewfin\\nbadts\\n"; exit 0;;\n' +
    'inspect) case "$4" in oldfin) echo 2020-01-01T00:00:00.123456789Z;; newfin) date -u +%Y-%m-%dT%H:%M:%S.000000000Z;; *) echo garbage;; esac; exit 0;;\n' +
    'esac\nexit 0';
  const sb = sandbox({ docker: stub.replace(/\\n/g, '\n'), gh: 'echo tok' });
  sb.env.BP_TEST_DF_KB = LOW_KB;
  await superviseUntil(sb, /holding/, 'the hold message');
  const log = readLog(sb, '.all');
  assert.match(log, /^rm oldfin$/m);
  assert.doesNotMatch(log, /rm .*(newfin|badts)/);
  assert.doesNotMatch(log, /container prune|rm -f/);
});

test('disk guard: a held slot backs off 5s then 10s, never busy-loops', GUARD_TIMEOUT, async () => {
  const sb = sandbox({ docker: 'exit 0', gh: 'echo tok' });
  sb.env.BP_TEST_DF_KB = LOW_KB;
  const sleepLog = join(sb.dir, 'sleep.log');
  const shim = join(sb.dir, 'bin', 'sleep');
  writeFileSync(shim, `#!/bin/bash\necho "$1" >>"${sleepLog}"\nexec /bin/sleep 0.05\n`);
  chmodSync(shim, 0o755);
  await superviseUntil(sb, /holding[\s\S]*holding[\s\S]*holding/, 'three hold messages');
  const sleeps = readFileSync(sleepLog, 'utf8').trim().split('\n');
  assert.deepEqual(sleeps.slice(0, 3), ['5', '10', '20']);
});

test('disk guard: TERM while the guard reclaims stops promptly, no backoff sleep, no token (hold path)', GUARD_TIMEOUT, async () => {
  const sb = sandbox({
    docker: 'case "$1 $2" in "builder prune") touch "$DOCKER_LOG.reclaiming"; /bin/sleep 2;; esac; exit 0',
    gh: 'echo tok',
  });
  sb.env.BP_TEST_DF_KB = LOW_KB;
  const child = spawnTracked([SCRIPT, 'supervise', '1'], sb.env);
  await waitFor(() => existsSync(`${sb.env.DOCKER_LOG}.reclaiming`), 'the reclaim to start');
  const t0 = Date.now();
  child.kill('SIGTERM');
  await waitExit(child);
  assert.ok(Date.now() - t0 < 4000, `exit took ${Date.now() - t0}ms (a 5s backoff sleep ran)`);
  assert.equal(readLog(sb, '.gh.all'), '');
});

test('disk guard: TERM while the guard reclaims never mints a token (pass path)', GUARD_TIMEOUT, async () => {
  const sb = sandbox({
    docker: 'case "$1 $2" in "builder prune") touch "$DOCKER_LOG.reclaiming"; /bin/sleep 1;; esac; exit 0',
    gh: 'echo tok',
  });
  sb.env.BP_TEST_DF_KB = LOW_KB;
  sb.env.BP_TEST_DF_AFTER_KB = HIGH_KB;
  const child = spawnTracked([SCRIPT, 'supervise', '1'], sb.env);
  await waitFor(() => existsSync(`${sb.env.DOCKER_LOG}.reclaiming`), 'the reclaim to start');
  child.kill('SIGTERM');
  await waitExit(child);
  assert.equal(readLog(sb, '.gh.all'), '', 'no token for a slot that is shutting down');
  noRunnerStarted(readLog(sb, '.all'));
});
