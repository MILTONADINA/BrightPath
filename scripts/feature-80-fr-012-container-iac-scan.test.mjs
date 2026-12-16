// Feature 80 FR-012 / US-80.3 (BP-BLUEPRINT-0429-AC-001, INV-SEC-071, gate [81]):
// container and IaC scanning proves a non-empty tracked population and fails
// closed. A removed target, a zero population, an expired exception, an empty
// or missing report, a scanner error and an uncovered HIGH finding each FAIL
// the real CLI instead of printing a concealed success.
// Run: node --test scripts/feature-80-fr-012-container-iac-scan.test.mjs
import { mkdtempSync } from './test-temp-root.mjs';
import assert from 'node:assert/strict';
import { fixtureRestoreProof } from './revert-proof-fixture.mjs';
import { blockingFindings } from './check-container-iac-scan.mjs';

test('G6.2 IaC disk fixture rejects uncovered HIGH findings and restores', (t) => {
  fixtureRestoreProof(t, 'container-iac-scan',
    [{ id: 'fixture-rule', severity: 'HIGH' }], [],
    (findings) => blockingFindings(findings, [], 'HIGH', new Date('2026-11-10T12:00:00Z')));
});
import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import { EXPECTED_TARGETS, TRIVY_VERSION, classify, composeFindings, workflowFindings } from './check-container-iac-scan.mjs';

const SCRIPT = path.join(path.dirname(fileURLToPath(import.meta.url)), 'check-container-iac-scan.mjs');
const FUTURE = new Date(Date.now() + 30 * 86400000).toISOString();
const PAST = new Date(Date.now() - 86400000).toISOString();

const CONTENT = {
  dockerfile: 'FROM node:24-alpine\nUSER node\nHEALTHCHECK CMD true\n',
  compose: 'services:\n  app:\n    image: example/app:1.0.0\n',
  workflow: 'name: ci\non: [push]\njobs:\n  a:\n    runs-on: ubuntu-latest\n    steps:\n      - run: echo ok\n',
};

function git(root, ...args) {
  const r = spawnSync('git', ['-C', root, ...args], { encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr);
}

/** A git-tracked fixture tree holding every expected target unless told otherwise. */
function fixture({ exceptions = [], omit = [], files = {}, targets = EXPECTED_TARGETS, register = true } = {}) {
  const root = mkdtempSync(path.join(tmpdir(), 'bp80-fr012-iac-'));
  git(root, 'init', '-q');
  const write = (rel, text) => {
    mkdirSync(path.dirname(path.join(root, rel)), { recursive: true });
    writeFileSync(path.join(root, rel), text);
  };
  write('README.md', 'fixture\n');
  for (const t of targets) if (!omit.includes(t)) write(t, CONTENT[classify(t)]);
  for (const [rel, text] of Object.entries(files)) write(rel, text);
  if (register) write('security/supply-chain-exceptions.json', JSON.stringify({ version: 1, exceptions }));
  git(root, 'add', '--all');
  return root;
}

function dockerTargets(root) {
  const r = spawnSync('git', ['-C', root, 'ls-files'], { encoding: 'utf8' });
  return r.stdout.split('\n').filter((f) => f && classify(f) === 'dockerfile');
}

/** A Trivy config JSON report (SchemaVersion 2) covering every tracked Dockerfile. */
function trivyReport(root, { findings = {}, drop = [], extra = [], summary } = {}) {
  const Results = dockerTargets(root)
    .filter((t) => !drop.includes(t))
    .map((Target) => {
      const mis = findings[Target] ?? [];
      return {
        Target,
        Class: 'config',
        Type: 'dockerfile',
        MisconfSummary: summary ?? { Successes: 26, Failures: mis.length },
        Misconfigurations: mis.map(([ID, Severity]) => ({ ID, AVDID: `AVD-${ID}`, Severity, Status: 'FAIL', Title: ID })),
      };
    });
  return { SchemaVersion: 2, ArtifactType: 'filesystem', ArtifactName: '.', Results: [...Results, ...extra] };
}

function scan(root, report, status = '0') {
  const file = path.join(root, '.trivy-config.json');
  if (report !== undefined) writeFileSync(file, typeof report === 'string' ? report : JSON.stringify(report));
  const args = [SCRIPT, '--root', root, '--trivy-report', file, '--threshold', 'HIGH'];
  if (status !== null) args.push('--trivy-status', status);
  return spawnSync(process.execPath, args, { encoding: 'utf8' });
}

function assertFails(r, rule) {
  assert.equal(r.status, 1, `expected failure ${rule}; stdout=${r.stdout} stderr=${r.stderr}`);
  assert.match(r.stderr, rule instanceof RegExp ? rule : new RegExp(rule));
  assert.doesNotMatch(r.stdout, /PASS/);
}

test('FR-012 a complete, clean, non-empty scan passes and reports its population', () => {
  const root = fixture();
  const r = scan(root, trivyReport(root));
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, new RegExp(`container-iac-scan: PASS population=${EXPECTED_TARGETS.length} scanned=${EXPECTED_TARGETS.length}`));
});

test('US-80.3 a removed scanner target fails the gate', () => {
  const root = fixture({ omit: ['backend/Dockerfile'] });
  assertFails(scan(root, trivyReport(root)), 'TARGET_MISSING backend/Dockerfile');
  const noCompose = fixture({ omit: ['monitoring/docker-compose.yaml'] });
  assertFails(scan(noCompose, trivyReport(noCompose)), 'TARGET_MISSING monitoring/docker-compose.yaml');
});

test('US-80.3 a tracked Dockerfile the scanner never reported fails as not scanned', () => {
  const root = fixture();
  assertFails(scan(root, trivyReport(root, { drop: ['apps/portal/Dockerfile'] })), 'TARGET_NOT_SCANNED trivy:apps/portal/Dockerfile');
});

test('US-80.3 a zero scanned population is itself a failure', () => {
  const root = fixture({ targets: [] });
  const r = scan(root, { SchemaVersion: 2, Results: [] });
  assertFails(r, 'ZERO_POPULATION no tracked Dockerfile, compose file or workflow');
  assert.match(r.stderr, /ZERO_POPULATION no tracked dockerfile target/);
  const zeroChecks = fixture();
  assertFails(scan(zeroChecks, trivyReport(zeroChecks, { summary: { Successes: 0, Failures: 0 } })), 'ZERO_POPULATION trivy evaluated no checks');
});

test('US-80.3 an expired exception fails the gate even when it covers a finding', () => {
  const expired = { finding_id: 'trivy:DS-0002:backend/Dockerfile', owner: 'ops', compensation: 'rootless runtime', expires_at: PAST };
  const root = fixture({ exceptions: [expired] });
  const r = scan(root, trivyReport(root, { findings: { 'backend/Dockerfile': [['DS-0002', 'HIGH']] } }));
  assertFails(r, 'EXCEPTION_EXPIRED trivy:DS-0002:backend/Dockerfile');
  assert.match(r.stderr, /FINDING_ABOVE_THRESHOLD trivy:DS-0002:backend\/Dockerfile/);
});

test('US-80.3 an empty, unparsable or missing report fails rather than reading as clean', () => {
  const root = fixture();
  assertFails(scan(root, { SchemaVersion: 2, Results: [] }), 'EMPTY_REPORT');
  assertFails(scan(root, { SchemaVersion: 2 }), 'EMPTY_REPORT');
  assertFails(scan(root, ''), 'SCANNER_ERROR trivy report missing or unparsable');
  assertFails(scan(root, '{not json'), 'SCANNER_ERROR trivy report missing or unparsable');
  const missing = fixture();
  assertFails(scan(missing, undefined), 'SCANNER_ERROR trivy report missing or unparsable');
  assertFails(scan(root, { ...trivyReport(root), SchemaVersion: 1 }), 'SCANNER_ERROR trivy report SchemaVersion');
});

test('US-80.3 a non-zero or uncaptured scanner exit status is a scanner error', () => {
  const root = fixture();
  assertFails(scan(root, trivyReport(root), '1'), 'SCANNER_ERROR trivy exited 1');
  assertFails(scan(root, trivyReport(root), null), 'SCANNER_ERROR trivy exit status was not captured');
  assertFails(scan(root, trivyReport(root), 'x'), 'SCANNER_ERROR trivy exit status was not captured');
});

test('FR-012 an uncovered HIGH or CRITICAL finding fails; MEDIUM does not block; a live exception covers exactly one file', () => {
  const root = fixture();
  assertFails(scan(root, trivyReport(root, { findings: { 'backend/Dockerfile': [['DS-0002', 'HIGH']] } })), 'FINDING_ABOVE_THRESHOLD trivy:DS-0002:backend/Dockerfile \\(HIGH\\)');
  assertFails(scan(root, trivyReport(root, { findings: { Dockerfile: [['DS-0001', 'CRITICAL']] } })), 'FINDING_ABOVE_THRESHOLD trivy:DS-0001:Dockerfile');
  assert.equal(scan(root, trivyReport(root, { findings: { Dockerfile: [['DS-0013', 'MEDIUM'], ['DS-0026', 'LOW']] } })).status, 0);

  const live = { finding_id: 'trivy:DS-0002:backend/Dockerfile', owner: 'ops', compensation: 'rootless runtime', expires_at: FUTURE };
  const covered = fixture({ exceptions: [live] });
  assert.equal(scan(covered, trivyReport(covered, { findings: { 'backend/Dockerfile': [['DS-0002', 'HIGH']] } })).status, 0);
  // The same rule in a different file is not covered by that exception.
  assertFails(scan(covered, trivyReport(covered, { findings: { 'apps/portal/Dockerfile': [['DS-0002', 'HIGH']] } })), 'FINDING_ABOVE_THRESHOLD trivy:DS-0002:apps/portal/Dockerfile');
});

test('US-80.3 a live exception that covers a finding is named in the PASS output, never a silent pass', () => {
  const live = { finding_id: 'trivy:DS-0002:backend/Dockerfile', owner: 'platform-ops', compensation: 'local only', expires_at: FUTURE };
  const root = fixture({ exceptions: [live] });
  const r = scan(root, trivyReport(root, { findings: { 'backend/Dockerfile': [['DS-0002', 'HIGH']] } }));
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /container-iac-scan: EXCEPTION_LIVE trivy:DS-0002:backend\/Dockerfile \(HIGH\) owner=platform-ops expires_at=\S+ days_left=(29|30)\n/);
  assert.match(r.stdout, /PASS population=\d+ scanned=\d+ findings_below_threshold_or_excepted=1 excepted=1\n/);
  // A clean scan applies no exception and says so.
  const clean = fixture({ exceptions: [live] });
  const c = scan(clean, trivyReport(clean));
  assert.equal(c.status, 0, c.stderr);
  assert.doesNotMatch(c.stdout, /EXCEPTION_LIVE/);
  assert.match(c.stdout, /excepted=0\n/);
});

test('FR-012 an unknown severity never ranks below the threshold', () => {
  const root = fixture();
  assertFails(scan(root, trivyReport(root, { findings: { Dockerfile: [['DS-9999', 'UNKNOWN']] } })), 'SCANNER_ERROR severity UNKNOWN for trivy:DS-9999:Dockerfile');
});

test('FR-012 an untracked file in the report can neither satisfy coverage nor be judged', () => {
  const root = fixture();
  const report = trivyReport(root, { drop: ['backend/Dockerfile'] });
  report.Results.push({ Target: 'foreign/Dockerfile', Class: 'config', Type: 'dockerfile', MisconfSummary: { Successes: 1, Failures: 1 }, Misconfigurations: [{ ID: 'DS-0002', Severity: 'HIGH', Status: 'FAIL' }] });
  const r = scan(root, report);
  assertFails(r, 'TARGET_NOT_SCANNED trivy:backend/Dockerfile');
  assert.doesNotMatch(r.stderr, /foreign\/Dockerfile/);
});

test('FR-012 compose rules: docker socket, privileged, host namespaces and broad capabilities fail at HIGH', () => {
  const compose = [
    'services:',
    '  a:',
    '    privileged: true',
    '    volumes:',
    '      - /var/run/docker.sock:/var/run/docker.sock:ro',
    '    network_mode: host',
    '    cap_add:',
    '      - SYS_ADMIN',
    '  b:',
    '    # privileged: true is only a comment',
    '    cap_add: [NET_BIND_SERVICE]',
    '',
  ].join('\n');
  const rules = composeFindings('docker-compose.yml', compose).map((f) => f.rule);
  assert.deepEqual(rules, ['BP-IAC-C001', 'BP-IAC-C002', 'BP-IAC-C003', 'BP-IAC-C004']);
  const root = fixture({ files: { 'docker-compose.yml': compose } });
  assertFails(scan(root, trivyReport(root)), 'FINDING_ABOVE_THRESHOLD bp-iac:BP-IAC-C002:docker-compose.yml');
});

test('FR-012 workflow rules: a concealed `|| true`, continue-on-error and a pull_request_target head checkout fail', () => {
  const wf = [
    'on:',
    '  pull_request_target:',
    'jobs:',
    '  a:',
    '    steps:',
    '      # a comment mentioning `|| true` is not a step',
    '      - run: trivy config . || true',
    '      - run: echo scanned',
    '        continue-on-error: true',
    '      - uses: actions/checkout@v4',
    '        with:',
    '          ref: ${{ github.event.pull_request.head.sha }}',
    '      - run: COUNT=$(grep -c x f || true)',
    '',
  ].join('\n');
  const found = workflowFindings('.github/workflows/x.yml', wf).map((f) => `${f.rule}@${f.line}`);
  assert.deepEqual(found, ['BP-IAC-W001@7', 'BP-IAC-W002@9', 'BP-IAC-W003@12']);
  const root = fixture({ files: { '.github/workflows/security.yml': wf } });
  assertFails(scan(root, trivyReport(root)), 'FINDING_ABOVE_THRESHOLD bp-iac:BP-IAC-W001:.github/workflows/security.yml');
});

test('US-80.3 a removed exception register fails the gate', () => {
  const root = fixture({ register: false });
  assertFails(scan(root, trivyReport(root)), 'register .* missing or malformed');
});

test('FR-012 a BuildKit <Dockerfile>.dockerignore is not a Dockerfile target; the Dockerfile beside it still is', () => {
  assert.equal(classify('apps/portal/Dockerfile.e2e.dockerignore'), null);
  assert.equal(classify('Dockerfile.dockerignore'), null);
  assert.equal(classify('apps/portal/Dockerfile.e2e'), 'dockerfile');
  assert.equal(classify('scripts/ge-images/python.Dockerfile'), 'dockerfile');
  assert.equal(classify('Containerfile.prod'), 'dockerfile');
});

// Exercise the actual shell preflight, not a second implementation of the pin.
// Stop before its scan branch: these fixtures must never invoke a real scanner.
function versionGate(version) {
  const root = path.dirname(path.dirname(SCRIPT));
  const gates = readFileSync(path.join(root, 'scripts/ci-local-gates.sh'), 'utf8');
  const start = gates.indexOf('SC_TRIVY_WANT=');
  const end = gates.indexOf('\nelse\n  SC_TRIVY_DIR=', start);
  assert.ok(start >= 0 && end > start, 'actual Trivy version preflight must exist');
  return spawnSync('/bin/bash', ['-c', `
fail=0
trivy() {
  [ "$1" = --version ] || return 97
  printf 'Version: %s\n' "$BP_TRIVY_FIXTURE_VERSION"
}
${gates.slice(start, end)}
fi
exit "$fail"
`], { cwd: root, env: { ...process.env, BP_TRIVY_FIXTURE_VERSION: version }, encoding: 'utf8' });
}

test('INV-SEC-071 the reviewed Trivy 0.77.0 pin is accepted by the actual gate preflight', () => {
  assert.equal(TRIVY_VERSION, '0.77.0');
  const r = versionGate(TRIVY_VERSION);
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.doesNotMatch(r.stdout + r.stderr, /FAIL/);
});

test('INV-SEC-071 the actual gate rejects the old Trivy version before scanning', () => {
  const r = versionGate('0.71.2');
  assert.equal(r.status, 1, r.stdout + r.stderr);
  assert.match(r.stdout, /FAIL: trivy 0\.71\.2 found; the gate is pinned to 0\.77\.0\./);
});

test('INV-SEC-071 an unreported or newer Trivy version also fails the actual gate', () => {
  for (const version of ['', '0.77.1']) {
    const r = versionGate(version);
    assert.equal(r.status, 1, r.stdout + r.stderr);
    assert.match(r.stdout, /FAIL: trivy .* found; the gate is pinned to 0\.77\.0\./);
  }
});

test('INV-SEC-071 the scan uses a fresh gate-owned cache, never a downloaded check bundle', () => {
  const gates = readFileSync(path.join(path.dirname(SCRIPT), 'ci-local-gates.sh'), 'utf8');
  assert.match(gates, /SC_TRIVY_DIR=\$\(sc_scratch trivy-config\)/);
  assert.match(gates, /trivy --cache-dir "\$SC_TRIVY_DIR\/cache" config --skip-check-update --quiet --format json/);
});
