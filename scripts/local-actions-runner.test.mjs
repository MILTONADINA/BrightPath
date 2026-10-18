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
