import { test } from 'node:test';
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
  put('docker', docker);
  put('gh', gh);
  put('colima', 'exit 0');
  const env = {
    ...process.env,
    PATH: `${bin}:${process.env.PATH}`,
    BP_RUNNER_STATE: join(dir, 'state'),
    DOCKER_LOG: join(dir, 'docker.log'),
  };
  return { dir, env, state: join(dir, 'state') };
}

function bash(code, env) {
  return spawnSync('bash', ['-c', `source ${SCRIPT}; ${code}`], { env, encoding: 'utf8' });
}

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
    gh: 'sleep 2; echo tok',
  });
  const child = spawn('bash', [SCRIPT, 'supervise', '1'], { env: sb.env });
  await new Promise((r) => setTimeout(r, 700));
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
  const child = spawn('bash', [SCRIPT, 'supervise', '1'], { env: sb.env });
  let out = '';
  child.stdout.on('data', (d) => (out += d));
  child.stderr.on('data', (d) => (out += d));
  await new Promise((r) => setTimeout(r, 1500));
  child.kill('SIGTERM');
  await new Promise((r) => child.on('exit', r));
  assert.match(out, /CRASH-MARKER-XYZ/);
  assert.doesNotMatch(out, /\btok\b/);
});

const waitExit = (child) => new Promise((r) => child.on('exit', r));

test('registration token is in the docker environment, never in argv', async () => {
  const sb = sandbox({
    docker:
      'if [ "$1" = run ]; then echo "$@" >>"$DOCKER_LOG"; echo "ENV=$RUNNER_TOKEN" >>"$DOCKER_LOG.env"; fi; exit 0',
    gh: 'echo SECRET-TOKEN-QRS',
  });
  const child = spawn('bash', [SCRIPT, 'supervise', '1'], { env: sb.env });
  await new Promise((r) => setTimeout(r, 1500));
  child.kill('SIGTERM');
  await waitExit(child);
  const argv = readFileSync(sb.env.DOCKER_LOG, 'utf8');
  assert.match(argv, /-e RUNNER_TOKEN /);
  assert.doesNotMatch(argv, /SECRET-TOKEN-QRS/);
  assert.match(readFileSync(`${sb.env.DOCKER_LOG}.env`, 'utf8'), /ENV=SECRET-TOKEN-QRS/);
});

test('the per-job workdir is removed after the job', async () => {
  const sb = sandbox({
    docker:
      'if [ "$1" = run ]; then for a in "$@"; do case "$a" in RUNNER_WORKDIR=*) d="${a#RUNNER_WORKDIR=}"; echo "$d" >>"$DOCKER_LOG"; touch "$d/artifact";; esac; done; fi; exit 0',
    gh: 'echo tok',
  });
  const child = spawn('bash', [SCRIPT, 'supervise', '1'], { env: sb.env });
  await new Promise((r) => setTimeout(r, 1500));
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
  const child = spawn('bash', [SCRIPT, 'supervise', '1'], { env: sb.env });
  let err = '';
  child.stderr.on('data', (d) => (err += d));
  await new Promise((r) => setTimeout(r, 800));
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

test('pid files live in the state dir, outside the shared BASE', () => {
  const sb = sandbox({ docker: 'exit 0', gh: 'exit 0' });
  const r = bash('pidfile 1; echo "$BASE"', sb.env);
  const [pf, base] = r.stdout.trim().split('\n');
  assert.equal(pf, join(sb.state, 'supervisor-1.pid'));
  assert.equal(pf.startsWith(base), false);
});

test('supervisor_pid accepts a real supervise process', async () => {
  const sb = sandbox({ docker: 'exit 0', gh: 'sleep 20; echo tok' });
  const sup = spawn('bash', [SCRIPT, 'supervise', '1'], { env: sb.env });
  try {
    await new Promise((r) => setTimeout(r, 500));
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
  const child = spawn('bash', [SCRIPT, 'supervise', '1'], { env: sb.env });
  await new Promise((r) => setTimeout(r, 1200));
  const runPid = Number(readFileSync(`${sb.env.DOCKER_LOG}.pid`, 'utf8'));
  child.kill('SIGTERM');
  await waitExit(child);
  await new Promise((r) => setTimeout(r, 300));
  const alive = (() => {
    try {
      process.kill(runPid, 0);
      return true;
    } catch {
      return false;
    }
  })();
  if (alive) process.kill(runPid, 'SIGKILL');
  assert.equal(alive, false, 'docker run client outlived the supervisor');
});
