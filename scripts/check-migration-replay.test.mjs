// Spec for the fail-closed behaviour of scripts/check-migration-replay.sh
// (INV-DATA-001, gate [60]). Uses fake `docker` and `pnpm` binaries on PATH, so it
// needs no Docker daemon, never touches a real Supabase stack, and never reads .env.
import { mkdtempSync } from './test-temp-root.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { chmodSync, existsSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const SCRIPT = join(ROOT, 'scripts', 'check-migration-replay.sh');
const FILES = readdirSync(join(ROOT, 'supabase', 'migrations')).filter((f) => f.endsWith('.sql')).length;
const MIN_MIGRATION_FILES = 100;
if (FILES < MIN_MIGRATION_FILES) {
  throw new Error(`migration corpus floor: ${FILES} files, floor ${MIN_MIGRATION_FILES}`);
}

function fakeBin() {
  const dir = mkdtempSync(join(tmpdir(), 'replay-fakes-'));
  const sh = (name, body) => {
    writeFileSync(join(dir, name), `#!/usr/bin/env bash\n${body}\n`);
    chmodSync(join(dir, name), 0o755);
  };
  sh('docker', `
case "$1" in
  info) exit "\${FAKE_DOCKER_INFO_RC:-0}" ;;
  ps) printf '%s' "\${FAKE_PS:-}" ;;
  exec) printf '%s\\n' "\${FAKE_RECORDED:-$FAKE_WANT}" ;;
esac
exit 0`);
  sh('pnpm', `
[ "$1" = exec ] || exit 99
case "$2 $3" in
  "supabase stop") echo "$*" >>"$FAKE_LOG"; exit "\${FAKE_STOP_RC:-0}" ;;
  "supabase start")
    echo "$*" >>"$FAKE_LOG"
    i=0; while [ "$i" -lt "\${FAKE_APPLIED:-$FAKE_WANT}" ]; do echo "Applying migration m$i.sql..."; i=$((i+1)); done
    [ -n "\${FAKE_NO_SEED:-}" ] || echo "Seeding data from supabase/seed.sql..."
    exit "\${FAKE_START_RC:-0}" ;;
  *)
    echo "$*" >>"$FAKE_LOG"
    if [ -n "\${FAKE_PULL_DRIFT:-}" ]; then
      out=$(sed -n "s/.*schema: '\\(.*\\)',/\\1/p" "$6")
      printf 'datasource db {\\n  provider = "postgresql"\\n}\\n' >"$out"
      exit 0
    fi
    echo "pull reached" >&2; exit 1 ;;
esac`);
  return dir;
}

// spawnSync's default maxBuffer is 1 MiB. The unallow-listed pull prints a FORWARD line for
// every Prisma column (over 1 MiB since #623; 1,551,842 bytes on 2026-11-27), so the default
// buffer SIGTERMed the script before its DRIFT line (ENOBUFS). Give the child a bounded but
// ample buffer, and refuse any spawn error so a truncated run never reads as the script's output.
const RUN_MAX_BUFFER = 64 * 1024 * 1024;

function run(env = {}) {
  const bin = fakeBin();
  const log = join(bin, 'calls.log');
  writeFileSync(log, '');
  const r = spawnSync('bash', [SCRIPT], {
    cwd: ROOT,
    encoding: 'utf8',
    maxBuffer: RUN_MAX_BUFFER,
    env: { ...process.env, PATH: `${bin}:${process.env.PATH}`, FAKE_WANT: String(FILES), FAKE_LOG: log, BP_STACK_LOCK_DIR: join(bin, 'stack.lock'), ...env },
  });
  assert.equal(r.error, undefined, `check-migration-replay.sh did not run to completion: ${r.error?.code} (signal ${r.signal})`);
  return { ...r, out: `${r.stdout}${r.stderr}` };
}

test('fixture sanity: the repo has migration files to count', () => {
  assert.ok(FILES > 0);
});

test('Docker daemon down exits 2 and never reaches the replay', () => {
  const r = run({ FAKE_DOCKER_INFO_RC: '1' });
  assert.equal(r.status, 2, r.out);
  assert.match(r.out, /Docker daemon is not reachable/);
});

test('a failed pre-start stop exits 2 and never starts the stack', () => {
  const r = run({ FAKE_STOP_RC: '1' });
  assert.equal(r.status, 2, r.out);
  assert.match(r.out, /supabase stop --no-backup' failed/);
  assert.doesNotMatch(r.out, /replay ok/);
});

test('a DB container still running after stop exits 2', () => {
  const r = run({ FAKE_PS: 'abc123' });
  assert.equal(r.status, 2, r.out);
  assert.match(r.out, /still running after stop/);
  assert.doesNotMatch(r.out, /replay ok/);
});

test('exit-0 start with an empty log (0 applied) is a failure, not "replay ok"', () => {
  const r = run({ FAKE_APPLIED: '0' });
  assert.equal(r.status, 1, r.out);
  assert.match(r.out, new RegExp(`REPLAY FAILED: 0 'Applying migration' lines for ${FILES} migration files`));
  assert.doesNotMatch(r.out, /replay ok/);
});

test('a partial replay (fewer applied than files) is a failure', () => {
  const r = run({ FAKE_APPLIED: String(FILES - 1) });
  assert.equal(r.status, 1, r.out);
  assert.match(r.out, /REPLAY FAILED: /);
  assert.doesNotMatch(r.out, /replay ok/);
});

test('schema_migrations row count that disagrees with the files is a failure', () => {
  const r = run({ FAKE_RECORDED: '3' });
  assert.equal(r.status, 1, r.out);
  assert.match(r.out, /schema_migrations has '3' rows/);
  assert.doesNotMatch(r.out, /replay ok/);
});

test('exit-0 start whose log shows no seed.sql run is a failure', () => {
  const r = run({ FAKE_NO_SEED: '1' });
  assert.equal(r.status, 1, r.out);
  assert.match(r.out, /no 'Seeding data from \.\.\.seed\.sql' line/);
  assert.doesNotMatch(r.out, /replay ok/);
});

test('[db.seed] enabled = false in the config is a failure even if the log looks seeded', () => {
  const cfg = join(mkdtempSync(join(tmpdir(), 'replay-cfg-')), 'config.toml');
  writeFileSync(cfg, '[db.seed]\nenabled = false\n');
  const r = run({ BP_REPLAY_CONFIG: cfg });
  assert.equal(r.status, 1, r.out);
  assert.match(r.out, /\[db\.seed\] enabled='false'/);
  assert.doesNotMatch(r.out, /replay ok/);
});

test('a start that exits non-zero fails the replay', () => {
  const r = run({ FAKE_START_RC: '1' });
  assert.equal(r.status, 1, r.out);
  assert.match(r.out, /REPLAY FAILED \(supabase start\)/);
});

test('a complete replay proceeds to the Prisma pull', () => {
  const r = run();
  assert.match(r.out, new RegExp(`replay ok: ${FILES} migrations applied from empty`));
  assert.match(r.out, /prisma db pull failed/);
  assert.equal(r.status, 1, r.out); // fake prisma fails; the point is that it was reached
});

test('a held stack lock exits 2 and never stops the foreign stack', () => {
  const lock = join(mkdtempSync(join(tmpdir(), 'replay-lock-')), 'held.lock');
  mkdirSync(lock);
  const r = run({ BP_STACK_LOCK_DIR: lock });
  assert.equal(r.status, 2, r.out);
  assert.match(r.out, /another job owns the local Supabase stack/);
  assert.doesNotMatch(r.out, /replay ok/);
  assert.ok(existsSync(lock), 'a lock we do not own must not be removed');
});

test('the script releases the lock it took', () => {
  const lock = join(mkdtempSync(join(tmpdir(), 'replay-lock-')), 'own.lock');
  run({ BP_STACK_LOCK_DIR: lock });
  assert.ok(!existsSync(lock));
});

test('without /private/tmp the default lock lives under TMPDIR and is honoured', () => {
  const tmp = mkdtempSync(join(tmpdir(), 'replay-tmpdir-'));
  mkdirSync(join(tmp, 'bp-supabase-stack.lock'));
  const r = run({ BP_STACK_LOCK_DIR: '', BP_STACK_LOCK_BASE: join(tmp, 'no-such-dir'), TMPDIR: tmp });
  assert.equal(r.status, 2, r.out);
  assert.match(r.out, /bp-supabase-stack\.lock is held/);
  assert.ok(r.out.includes(tmp), r.out);
});

test('a pull whose drift is not allow-listed exits 1 with the DRIFT line (PIPESTATUS path)', () => {
  const r = run({ FAKE_PULL_DRIFT: '1' });
  assert.match(r.out, /^FORWARD missing_table public\./m, r.out);
  assert.match(r.out, /check-migration-replay: DRIFT/);
  assert.doesNotMatch(r.out, /rebuilt schema matches/);
  assert.equal(r.status, 1, r.out);
});
