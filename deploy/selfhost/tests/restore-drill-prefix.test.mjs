// Rehearsal D10: restore-drill.sh named its throwaway container `bp-restore-drill-…`, outside the
// one Compose project a practice job is authorized for. The name stem is now a validated input with
// the old default. A recording `docker` stub on PATH fails `run` at once, so nothing is started.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { chmodSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

function drill(prefix) {
  const dir = mkdtempSync(join(tmpdir(), 'bp-job-drill-prefix-'));
  writeFileSync(join(dir, 'docker'), `#!/usr/bin/env bash
printf '%s\\n' "$*" >> "${dir}/docker.log"
case "$1" in info) exit 0 ;; rm) exit 0 ;; *) exit 1 ;; esac
`);
  chmodSync(join(dir, 'docker'), 0o755);
  writeFileSync(join(dir, 'docker.log'), '');
  writeFileSync(join(dir, 'key'), 'test-key-not-used', { mode: 0o600 });
  writeFileSync(join(dir, 'brightpath-20261218T041324Z.tar.enc'), 'not an archive');
  const env = { PATH: `${dir}:/usr/bin:/bin:/usr/sbin:/sbin`, HOME: dir, TMPDIR: dir, BP_BACKUP_KEY_FILE: join(dir, 'key'),
    ...(prefix === undefined ? {} : { BP_DRILL_CONTAINER_PREFIX: prefix }) };
  const r = spawnSync('bash', ['deploy/selfhost/backup/restore-drill.sh', join(dir, 'brightpath-20261218T041324Z.tar.enc')],
    { env, encoding: 'utf8', input: '', timeout: 30000 });
  const calls = readFileSync(join(dir, 'docker.log'), 'utf8').trim().split('\n').filter(Boolean);
  const run = calls.find((c) => c.startsWith('run '));
  return { status: r.status, output: r.stdout + r.stderr, calls, name: run && /--name (\S+)/.exec(run)?.[1] };
}

test('default container name is unchanged for existing callers', () => {
  const r = drill(undefined);
  assert.notEqual(r.status, 0, 'the stub refuses run, so the drill stops');
  assert.match(r.name, /^bp-restore-drill-\d{14}-\d+$/);
});

test('a practice caller keeps the drill inside its own Compose project name space', () => {
  const r = drill('bp-job-p-c4f1-restore-drill');
  assert.match(r.name, /^bp-job-p-c4f1-restore-drill-\d{14}-\d+$/);
  assert.ok(r.calls.find((c) => c.startsWith('run ')).includes('--network none'), 'isolation unchanged');
});

test('a prefix that is not a container-name stem is refused before any docker call', () => {
  for (const prefix of ['-x', 'X', 'a b', '../x', 'x;rm', 'x/y', `a${'b'.repeat(63)}`, '$(id)']) {
    const r = drill(prefix);
    assert.equal(r.status, 1, prefix);
    assert.deepEqual(r.calls, [], prefix);
    assert.match(r.output, /BP_DRILL_CONTAINER_PREFIX must match/);
  }
});

test('runbook step 15 passes this run project as the drill prefix', () => {
  const runbook = readFileSync('docs/deployment/HOSTED_RUNBOOK.md', 'utf8');
  const project = /^const project = '([^']+)';$/m.exec(runbook)?.[1];
  assert.ok(project, 'Appendix A pins the project');
  const step15 = runbook.slice(runbook.indexOf('## 15. '), runbook.indexOf('## 16. '));
  const commands = [...step15.matchAll(/```sh\n([\s\S]*?)```/g)].flatMap((m) => m[1].split('\n'))
    .filter((line) => line.includes('restore-drill.sh'));
  assert.ok(commands.some((line) => line.startsWith(`BP_DRILL_CONTAINER_PREFIX=${project}-restore-drill `)), commands.join('\n'));
});
