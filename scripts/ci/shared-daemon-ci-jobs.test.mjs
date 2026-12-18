// INV-VERIFY-224/225/226: the two container-starting CI jobs routed to the
// shared self-hosted runners own their containers, ports and database.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { chmodSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import test from 'node:test';

import { RUNNER_EXPRESSION } from '../privileged-runner-rule.mjs';
import { freePorts, LOCAL_BIND_SECTIONS, newProjectId, prepare, rewriteConfig } from './supabase-job-stack.mjs';

const ROOT = resolve(import.meta.dirname, '../..');
const read = (path) => readFileSync(join(ROOT, path), 'utf8');
const REPLAY = join(ROOT, 'scripts/ci/e2e-database-from-migrations.sh');
const MIGRATIONS = readdirSync(join(ROOT, 'supabase/migrations')).filter((f) => f.endsWith('.sql')).sort();

function scratch(t) {
  const dir = mkdtempSync(join(tmpdir(), 'bp-shared-daemon-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  return dir;
}

// ---- INV-VERIFY-225: job-private Supabase project ----

const PORT_KEYS = /^\s*[a-z_]*port\s*=\s*(\d+)/;
const portLines = (text) => text.split('\n').filter((line) => PORT_KEYS.test(line));

test('rewriteConfig replaces project_id and every uncommented port key, leaving comments alone', () => {
  const config = ['project_id = "BrightPath"', '[api]', 'port = 54321', '# port = 1', '[db]',
    'port = 54322', 'shadow_port = 54320', '[edge_runtime]', 'inspector_port = 8083 # debug'].join('\n');
  let next = 40000;
  const { text, ports } = rewriteConfig(config, 'bp-ci-abc123', () => next++);
  assert.deepEqual(ports, [40000, 40001, 40002, 40003]);
  assert.match(text, /^project_id = "bp-ci-abc123"$/m);
  assert.match(text, /^# port = 1$/m);
  assert.match(text, /^inspector_port = 40003 # debug$/m);
  for (const committed of ['54321', '54322', '54320', '8083']) assert.doesNotMatch(text, new RegExp(`= ${committed}\\b`));
});

test('rewriteConfig refuses an ambiguous project, no ports, duplicate ports and a bad id', () => {
  // Port keys sit in a local-bind section ([db]); a sectionless key is refused by the next test.
  assert.throws(() => rewriteConfig('[db]\nport = 1', 'bp-ci-abc123', () => 2), /exactly one project_id/);
  assert.throws(() => rewriteConfig('project_id = "a"\nproject_id = "b"\n[db]\nport = 1', 'bp-ci-abc123', () => 2),
    /exactly one project_id/);
  assert.throws(() => rewriteConfig('project_id = "a"', 'bp-ci-abc123', () => 2), /no port keys/);
  assert.throws(() => rewriteConfig('project_id = "a"\n[db]\nport = 1\nshadow_port = 2', 'bp-ci-abc123', () => 7),
    /not unique/);
  assert.throws(() => rewriteConfig('project_id = "a"\n[db]\nport = 1', 'BrightPath', () => 2), /invalid job project id/);
});

test('rewriteConfig refuses a port key outside the local-bind sections instead of rewriting it', () => {
  let next = 40000;
  const smtp = ['project_id = "BrightPath"', '[api]', 'port = 54321', '[auth.email.smtp]', 'host = "smtp.example.com"',
    'port = 587'].join('\n');
  assert.throws(() => rewriteConfig(smtp, 'bp-ci-abc123', () => next++), /outside the local-bind sections: \[auth\.email\.smtp\] port/);
  assert.throws(() => rewriteConfig('project_id = "a"\nport = 1\n[api]\nport = 2', 'bp-ci-abc123', () => next++),
    /\[\(top level\)\] port/);
  const committed = read('supabase/config.toml');
  let section = null;
  for (const line of committed.split('\n')) {
    const header = /^\s*\[([a-z0-9_.]+)\]/.exec(line);
    if (header) section = header[1];
    if (PORT_KEYS.test(line)) assert.ok(LOCAL_BIND_SECTIONS.includes(section), `[${section}] ${line.trim()} is a local bind`);
  }
});

test('every job gets a different random project id and distinct free ports', async () => {
  const ids = new Set(Array.from({ length: 50 }, () => newProjectId()));
  assert.equal(ids.size, 50);
  for (const id of ids) assert.match(id, /^bp-ci-[0-9a-f]{12}$/);
  const ports = await freePorts(8);
  assert.equal(new Set(ports).size, 8);
});

test('prepare writes a job-private copy of the committed config, migrations and seed', async (t) => {
  const dir = join(scratch(t), 'job');
  const result = await prepare(dir, { projectId: 'bp-ci-feedface01' });
  const committed = read('supabase/config.toml');
  const written = readFileSync(join(dir, 'supabase/config.toml'), 'utf8');
  assert.match(committed, /^project_id = "BrightPath"$/m);
  assert.match(written, /^project_id = "bp-ci-feedface01"$/m);
  assert.equal(portLines(written).length, portLines(committed).length);
  assert.ok(result.ports.length >= 5, 'db, shadow, api and the service ports are all rewritten');
  assert.equal(new Set(result.ports).size, result.ports.length);
  const strip = (text) => text.replace(/^project_id = .*$/m, '').replace(/^(\s*[a-z_]*port\s*=\s*)\d+/gm, '$1N');
  assert.equal(strip(written), strip(committed), 'only project_id and port values differ');
  assert.deepEqual(readdirSync(join(dir, 'supabase/migrations')).filter((f) => f.endsWith('.sql')).sort(), MIGRATIONS);
  assert.equal(readFileSync(join(dir, 'supabase/seed.sql'), 'utf8'), read('supabase/seed.sql'));
  await assert.rejects(prepare(dir), /workdir is not empty/);
});

test('the CLI accepts only `prepare <workdir>`', () => {
  for (const args of [[], ['stop', 'x'], ['prepare'], ['prepare', 'a', 'b']]) {
    const r = spawnSync(process.execPath, [join(ROOT, 'scripts/ci/supabase-job-stack.mjs'), ...args], { encoding: 'utf8' });
    assert.equal(r.status, 2, args.join(' '));
  }
});

// ---- INV-VERIFY-224: e2e database from the canonical DDL, on dynamic ports ----

function fakePsql(t, { version = '170012', existing = '0', failOn = '' } = {}) {
  const dir = scratch(t);
  const log = join(dir, 'psql.log');
  mkdirSync(join(dir, 'bin'));
  writeFileSync(join(dir, 'bin/psql'), `#!/bin/bash
args="$*"
grep -q -- '-v ON_ERROR_STOP=1' <<<"$args" || { echo "missing ON_ERROR_STOP" >&2; exit 9; }
case "$args" in
  *"SHOW server_version_num"*) echo "${version}" ;;
  *"FROM pg_class"*) echo "${existing}" ;;
  *" -f "*) f="\${args##* -f }"; echo "$f" >>"${log}"
    if [ -n "${failOn}" ] && [[ "$f" == *"${failOn}"* ]]; then echo "ERROR: planted" >&2; exit 3; fi ;;
esac
`);
  chmodSync(join(dir, 'bin/psql'), 0o755);
  const run = (env = {}, args = []) => spawnSync('bash', [REPLAY, ...args], {
    encoding: 'utf8',
    env: { PATH: `${join(dir, 'bin')}:${process.env.PATH}`, TMPDIR: dir, PGHOST: '127.0.0.1', PGPORT: '49152',
      PGUSER: 'brightpath_test', PGDATABASE: 'brightpath_test', ...env },
  });
  const applied = () => { try { return readFileSync(log, 'utf8').trim().split('\n'); } catch { return []; } };
  return { run, applied };
}

test('replay applies the bootstrap fixture, then every migration in order, fail-closed', (t) => {
  const { run, applied } = fakePsql(t);
  const r = run();
  assert.equal(r.status, 0, r.stderr);
  const files = applied();
  assert.match(files[0], /supabase\/migrations\/tests\/fixtures\/r124_finance_postgres_writer_bootstrap\.sql$/);
  assert.deepEqual(files.slice(1).map((f) => f.split('/').pop()), MIGRATIONS);
  assert.match(r.stdout, new RegExp(`^PASS: ${MIGRATIONS.length}/${MIGRATIONS.length} supabase migrations`, 'm'));
});

test('replay stops at the first failing migration and names it', (t) => {
  const target = MIGRATIONS[10];
  const { run, applied } = fakePsql(t, { failOn: target });
  const r = run();
  assert.equal(r.status, 1);
  assert.match(r.stderr, new RegExp(`REPLAY FAILED: ${target}`));
  assert.equal(applied().length, 12, 'fixture + 10 good + the failing one, nothing after');
});

test('replay refuses remote hosts, shared database names, other majors and non-empty databases', (t) => {
  const { run, applied } = fakePsql(t);
  for (const [env, message] of [
    [{ PGHOST: 'db.example.supabase.co' }, /PGHOST must be 127\.0\.0\.1 or localhost/],
    [{ PGHOST: '' }, /PGHOST must be/],
    [{ PGDATABASE: 'postgres' }, /PGDATABASE must be brightpath_test or bp_e2e_/],
    [{ PGPORT: '5432;x' }, /PGPORT must be a port number/],
  ]) {
    const r = run(env);
    assert.equal(r.status, 1, JSON.stringify(env));
    assert.match(r.stderr, message);
  }
  assert.equal(run({}, ['--force']).status, 1);
  assert.deepEqual(applied(), [], 'nothing was applied by a refused run');
  const old = fakePsql(t, { version: '160004' });
  assert.match(old.run().stderr, /PostgreSQL 17 is required/);
  const used = fakePsql(t, { existing: '3' });
  assert.match(used.run().stderr, /is not empty \(3 relations\)/);
  assert.deepEqual([...old.applied(), ...used.applied()], []);
});

const job = (workflow, id) => {
  const text = read(workflow);
  const start = text.indexOf(`\n  ${id}:\n`);
  assert.ok(start >= 0, `${workflow}#${id} exists`);
  const rest = text.slice(start + 1);
  const end = rest.slice(1).search(/\n {2}[a-z][a-z0-9-]*:\n/);
  return end < 0 ? rest : rest.slice(0, end + 1);
};

test('e2e-backend is routed, maps service ports dynamically and builds its database from supabase/migrations', () => {
  const body = job('.github/workflows/e2e-tests.yml', 'e2e-backend');
  const code = body.replace(/^\s*#.*$/gm, '');
  assert.ok(code.includes(`runs-on: ${RUNNER_EXPRESSION}`));
  const services = code.slice(code.indexOf('services:'), code.indexOf('\n    env:'));
  const mappings = [...services.matchAll(/^\s+- (\S+)$/gm)].map((m) => m[1]);
  assert.deepEqual(mappings, ['5432', '7700'], 'container ports only; the runner picks free host ports');
  assert.match(services, /image: postgres:17@sha256:[0-9a-f]{64}/);
  assert.match(services, /image: getmeili\/meilisearch:v[0-9.]+@sha256:[0-9a-f]{64}/);
  assert.match(code, /\$\{\{ job\.services\.postgres\.ports\[5432\] \}\}/);
  assert.match(code, /\$\{\{ job\.services\.meilisearch\.ports\[7700\] \}\}/);
  assert.match(code, />> "\$GITHUB_ENV"/);
  assert.doesNotMatch(code, /localhost:5432|127\.0\.0\.1:5432|:7700\b/, 'no fixed host port');
  assert.doesNotMatch(code, /prisma migrate deploy/);
  assert.match(code, /run: bash scripts\/ci\/e2e-database-from-migrations\.sh/);
  assert.ok(code.indexOf('e2e-database-from-migrations') < code.indexOf('prisma/seed.ts'));
  assert.ok(code.indexOf('prisma/seed.ts') < code.indexOf('npm run test:e2e'));
});

test('no workflow builds a CI database from the Prisma ledger instead of supabase/migrations', () => {
  const dir = join(ROOT, '.github/workflows');
  const files = readdirSync(dir).filter((f) => /\.ya?ml$/.test(f));
  assert.ok(files.length > 20, 'workflow corpus');
  const offenders = files.filter((f) =>
    /^\s*[^#\n]*\bprisma\s+(?:migrate\s+(?:deploy|dev|reset)|db\s+push)\b/m.test(readFileSync(join(dir, f), 'utf8')));
  assert.deepEqual(offenders, []);
});

test('generated-types-freshness is routed and owns a job-private Supabase project', () => {
  const body = job('.github/workflows/schema-validation.yml', 'generated-types-freshness');
  const code = body.replace(/^\s*#.*$/gm, '');
  assert.ok(code.includes(`runs-on: ${RUNNER_EXPRESSION}`));
  assert.match(code, /node scripts\/ci\/supabase-job-stack\.mjs prepare "\$workdir"/);
  for (const line of code.split('\n').filter((l) => /exec supabase /.test(l) && !/^\s*echo /.test(l))) {
    assert.match(line, /--workdir "\$BP_SUPABASE_WORKDIR"/, line.trim());
  }
  assert.match(code, /if: always\(\)\n\s+run: \|\n[^]*pnpm exec supabase stop --no-backup --workdir "\$BP_SUPABASE_WORKDIR"/);
  assert.doesNotMatch(code, /--linked|--project-ref|--db-url|supabase link|secrets\./);
});

// ---- INV-VERIFY-226: the runner image provides what the routed jobs call ----

test('the runner image installs postgresql-client-16 and its job-started hook requires psql', () => {
  const df = read('scripts/ops/runner/Dockerfile');
  const block = df.split('--no-install-recommends')[1].split('&&')[0];
  assert.ok(block.split('\n').map((l) => l.replace(/\\$/, '').trim()).includes('postgresql-client-16'));
  const hook = read('scripts/ops/runner/job-started.sh');
  const tools = /^for tool in (.+); do$/m.exec(hook);
  assert.ok(tools, 'hook tool loop');
  assert.ok(tools[1].split(/\s+/).includes('psql'));
  assert.match(read('scripts/ci/e2e-database-from-migrations.sh'), /command -v psql/);
});
