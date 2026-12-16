// Operations hardening contracts for the monitoring stack, the root compose files and the GitHub database
// backup workflow (security findings SEC-F7, SEC-F17, SEC-F23, SEC-F10, SEC-F11).
//   node --test scripts/sec-ops-hardening.test.mjs
// Test data only: deploy.sh runs in a temporary directory with stub docker/docker-compose/curl, and the
// workflow's encrypt step runs with a stub `age`. Nothing reaches a network or a real database.
import { mkdtempSync } from './test-temp-root.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync, chmodSync, statSync, existsSync, mkdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => readFileSync(join(ROOT, p), 'utf8');

// Compose files that carry monitoring or data services. Entry: path -> services allowed to publish on all
// interfaces (the production app container is the public entry point by design).
const COMPOSE = {
  'monitoring/docker-compose.yaml': new Set(),
  'docker-compose.production.yml': new Set(['app']),
  'docker-compose.yml': new Set(),
};

// Minimal line-based reader for the compose files above: service name -> { ports: [], env: [] }.
function composeServices(text) {
  const services = {};
  let inServices = false;
  let current = null;
  let list = null;
  for (const raw of text.split('\n')) {
    const line = raw.replace(/\s+#.*$/, '');
    if (/^services:\s*$/.test(line)) { inServices = true; continue; }
    if (/^\S/.test(line)) { inServices = false; current = null; continue; }
    if (!inServices) continue;
    const svc = line.match(/^ {2}([A-Za-z0-9_.-]+):\s*$/);
    if (svc) { current = services[svc[1]] = { ports: [], env: [] }; list = null; continue; }
    if (!current) continue;
    const key = line.match(/^ {4}([a-z_]+):/);
    if (key) { list = key[1] === 'ports' ? 'ports' : key[1] === 'environment' ? 'env' : null; continue; }
    const item = line.match(/^ {6}-\s*(.+?)\s*$/);
    if (item && list) current[list].push(item[1].replace(/^["']|["']$/g, ''));
  }
  return services;
}

test('SEC-F7/F17: monitoring and data services publish on 127.0.0.1 only', () => {
  for (const [file, publicOk] of Object.entries(COMPOSE)) {
    const services = composeServices(read(file));
    assert.ok(Object.keys(services).length >= 3, `${file}: parsed too few services`);
    let published = 0;
    for (const [name, svc] of Object.entries(services)) {
      for (const port of svc.ports) {
        published += 1;
        if (publicOk.has(name)) continue;
        assert.match(port, /^127\.0\.0\.1:\d+:\d+$/, `${file}: ${name} publishes ${port} on all interfaces`);
      }
    }
    assert.ok(published > 0, `${file}: no published ports parsed (reader broken?)`);
  }
});

test('SEC-F7: Grafana admin password and service secrets have no default value', () => {
  for (const file of Object.keys(COMPOSE)) {
    const text = read(file);
    const grafana = composeServices(text).grafana;
    assert.ok(grafana, `${file}: no grafana service`);
    const pw = grafana.env.find((e) => e.startsWith('GF_SECURITY_ADMIN_PASSWORD='));
    assert.ok(pw, `${file}: grafana admin password not configured`);
    assert.match(pw, /^GF_SECURITY_ADMIN_PASSWORD=\$\{GRAFANA_ADMIN_PASSWORD:\?[^}]+\}$/, `${file}: ${pw}`);
    const defaulted = text.match(/\$\{[A-Z_]*(PASSWORD|SECRET|MASTER_KEY|TOKEN)[A-Z_]*:-[^}]*\}/g) || [];
    assert.deepEqual(defaulted, [], `${file}: secret with a default value`);
  }
});

test('SEC-F17: Loki stays unauthenticated only behind a loopback-bound port', () => {
  const loki = read('monitoring/loki-config.yaml');
  const services = composeServices(read('monitoring/docker-compose.yaml'));
  if (/^auth_enabled:\s*false\s*$/m.test(loki)) {
    assert.deepEqual(services.loki.ports, ['127.0.0.1:3100:3100']);
  }
});

function stubBin(dir, log) {
  mkdirSync(dir, { recursive: true });
  for (const name of ['docker', 'docker-compose', 'curl']) {
    const p = join(dir, name);
    writeFileSync(p, `#!/bin/sh\necho "${name} $*" >> "${log}"\nexit 0\n`);
    chmodSync(p, 0o755);
  }
}

function runDeploy(cwd, bin) {
  // umask 022 mirrors a default login shell; stdin is closed, so the interactive prompt ends the run.
  return spawnSync('/bin/bash', ['-c', `umask 022; exec /bin/bash "$0"`, join(ROOT, 'monitoring/deploy.sh')], {
    cwd,
    env: { PATH: `${bin}:/usr/bin:/bin:/usr/sbin:/sbin`, HOME: cwd },
    input: '',
    encoding: 'utf8',
  });
}

test('SEC-F23: deploy.sh creates .env owner-only with a generated Grafana password', () => {
  const dir = mkdtempSync(join(tmpdir(), 'sec-f23-'));
  try {
    const log = join(dir, 'calls.log');
    stubBin(join(dir, 'bin'), log);
    runDeploy(dir, join(dir, 'bin'));
    const env = join(dir, '.env');
    assert.ok(existsSync(env), '.env not created');
    assert.equal(statSync(env).mode & 0o777, 0o600, `.env mode is ${(statSync(env).mode & 0o777).toString(8)}`);
    const pw = readFileSync(env, 'utf8').match(/^GRAFANA_ADMIN_PASSWORD=(.*)$/m);
    assert.ok(pw, 'no GRAFANA_ADMIN_PASSWORD in .env');
    assert.match(pw[1], /^[0-9a-f]{48}$/);
    assert.doesNotMatch(pw[1], /changeme/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('SEC-F23: deploy.sh refuses an existing .env readable by group or others', () => {
  const dir = mkdtempSync(join(tmpdir(), 'sec-f23-'));
  try {
    const log = join(dir, 'calls.log');
    stubBin(join(dir, 'bin'), log);
    writeFileSync(join(dir, '.env'), 'GRAFANA_ADMIN_PASSWORD=test-only\n');
    chmodSync(join(dir, '.env'), 0o644);
    const r = runDeploy(dir, join(dir, 'bin'));
    assert.notEqual(r.status, 0, 'deploy.sh accepted a world-readable .env');
    assert.match(r.stdout + r.stderr, /chmod 600 \.env/);
    const calls = existsSync(log) ? readFileSync(log, 'utf8') : '';
    assert.doesNotMatch(calls, /docker-compose (pull|up)/, 'stack started with a world-readable .env');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

// ---- backup workflow ------------------------------------------------------

const WORKFLOW = '.github/workflows/backup-database.yml';

function steps(text) {
  // Splits the job's steps on "      - name:" and returns [{ name, body }].
  return text.split(/\n(?= {6}- name: )/).slice(1).map((chunk) => ({
    name: chunk.match(/- name: (.*)/)[1].trim(),
    body: chunk,
  }));
}

function runScript(body) {
  const m = body.match(/\n {8}run: \|\n((?: {10}.*\n?|\s*\n)+)/);
  assert.ok(m, 'step has no run block');
  return m[1].split('\n').map((l) => l.replace(/^ {10}/, '')).join('\n');
}

test('SEC-F10/F11: only the age ciphertext is uploaded, after an encrypt step, with short retention', () => {
  const all = steps(read(WORKFLOW));
  const upIdx = all.findIndex((s) => /uses: actions\/upload-artifact@/.test(s.body));
  const encIdx = all.findIndex((s) => /\bage --encrypt --recipient\b/.test(s.body));
  assert.ok(upIdx >= 0, 'no upload step');
  assert.ok(encIdx >= 0 && encIdx < upIdx, 'no age encryption step before the upload');
  const uploads = all.filter((s) => /upload-artifact@/.test(s.body));
  assert.equal(uploads.length, 1, 'exactly one artifact upload');
  const up = all[upIdx].body;
  assert.match(up, /\n {10}path: \$\{\{ steps\.encrypt\.outputs\.encrypted_file \}\}\n/, 'upload path is not the ciphertext');
  assert.doesNotMatch(up, /backup_file/, 'upload references the plaintext file');
  assert.match(up, /if-no-files-found: error/);
  const days = Number((up.match(/retention-days: (\d+)/) || [])[1]);
  assert.ok(days >= 1 && days <= 7, `retention-days ${days} > 7`);
  assert.match(all[encIdx].body, /BACKUP_AGE_RECIPIENT: \$\{\{ vars\.BACKUP_AGE_RECIPIENT \}\}/);
  assert.match(all[encIdx].body, /\n {8}id: encrypt\n/);
});

function runEncryptStep(recipient) {
  const dir = mkdtempSync(join(tmpdir(), 'sec-f10-'));
  const enc = steps(read(WORKFLOW)).find((s) => /\bage --encrypt\b/.test(s.body));
  const file = 'brightpath-backup-2026-01-01.sql.gz';
  const script = runScript(enc.body).replaceAll('${{ steps.filename.outputs.backup_file }}', file);
  assert.doesNotMatch(script, /\$\{\{/, 'unresolved expression in the encrypt step');
  writeFileSync(join(dir, file), 'PLAINTEXT-PG-DUMP-MARKER\n');
  const bin = join(dir, 'bin');
  mkdirSync(bin);
  // Stub age: writes an age header plus a marker for the recipient; never copies the plaintext.
  writeFileSync(join(bin, 'age'), `#!/bin/bash
out=""; rcpt=""; prev=""
for a in "$@"; do [ "$prev" = --output ] && out="$a"; [ "$prev" = --recipient ] && rcpt="$a"; prev="$a"; done
printf 'age-encryption.org/v1\\n-> X25519 stub %s\\n' "$rcpt" > "$out"
`);
  chmodSync(join(bin, 'age'), 0o755);
  const out = join(dir, 'github_output');
  writeFileSync(out, '');
  const r = spawnSync('/bin/bash', ['-e', '-c', script], {
    cwd: dir,
    env: { PATH: `${bin}:/usr/bin:/bin`, GITHUB_OUTPUT: out, BACKUP_AGE_RECIPIENT: recipient },
    encoding: 'utf8',
  });
  return { dir, file, r, output: readFileSync(out, 'utf8') };
}

const TEST_RECIPIENT = 'age1' + 'q'.repeat(58);

test('SEC-F10/F11: without a recipient the dump is deleted and nothing is offered for upload', () => {
  for (const recipient of ['', 'not-a-key', TEST_RECIPIENT + ',age1x']) {
    const { dir, file, r, output } = runEncryptStep(recipient);
    try {
      assert.notEqual(r.status, 0, `encrypt step succeeded with recipient '${recipient}'`);
      assert.ok(!existsSync(join(dir, file)), 'plaintext dump left on disk');
      assert.ok(!existsSync(join(dir, `${file}.age`)), 'ciphertext produced without a valid recipient');
      assert.doesNotMatch(output, /encrypted_file=/);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  }
});

test('SEC-F10/F11: with a recipient only the .age file remains and is the upload path', () => {
  const { dir, file, r, output } = runEncryptStep(TEST_RECIPIENT);
  try {
    assert.equal(r.status, 0, r.stderr);
    assert.ok(!existsSync(join(dir, file)), 'plaintext dump left on disk');
    const ct = readFileSync(join(dir, `${file}.age`), 'utf8');
    assert.match(ct, /^age-encryption\.org\/v1\n/);
    assert.doesNotMatch(ct, /PLAINTEXT-PG-DUMP-MARKER/);
    assert.equal(output.trim(), `encrypted_file=${file}.age`);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

// Keeps the parser honest: a compose file the reader cannot see into must fail, not pass vacuously.
test('compose reader sees the services it checks', () => {
  const names = Object.keys(composeServices(read('monitoring/docker-compose.yaml')));
  for (const n of ['grafana', 'loki', 'prometheus', 'node-exporter']) assert.ok(names.includes(n), n);
  assert.ok(execFileSync('git', ['-C', ROOT, 'ls-files', WORKFLOW], { encoding: 'utf8' }).trim(), 'workflow not tracked');
});
