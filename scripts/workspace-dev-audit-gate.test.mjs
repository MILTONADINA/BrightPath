// INV-SEC-067, gate [77]: the workspace dev-dependency audit step.
// The local production audit cannot see a dev-only advisory (vite 7.3.7,
// GHSA-p4f5-76q4-ffq7, reached CI first), so this step audits ALL dependencies
// at HIGH (stricter than CI's `pnpm audit --audit-level=critical`). This test runs
// the gate's OWN shell text (the BEGIN/END block of scripts/ci-local-gates.sh)
// against a stub `pnpm` that prints a planted report, so a later edit that
// re-adds --prod, lowers the threshold or appends `|| true` turns it red.
// Run: node --test scripts/workspace-dev-audit-gate.test.mjs
import { mkdtempSync } from './test-temp-root.mjs';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { chmodSync, copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const GATES = readFileSync(path.join(HERE, 'ci-local-gates.sh'), 'utf8');
const BEGIN = '# BEGIN workspace dev-dependency audit';
const END = '# END workspace dev-dependency audit';

function gateBlock() {
  const start = GATES.indexOf(BEGIN);
  const end = GATES.indexOf(END);
  assert.ok(start >= 0 && end > start, 'gate [77] dev-dependency audit block markers are missing');
  return GATES.slice(start, end + END.length);
}

function scScratchDefinition() {
  const line = GATES.split('\n').find((l) => l.startsWith('sc_scratch() {'));
  assert.ok(line, 'sc_scratch helper missing from ci-local-gates.sh');
  const start = GATES.indexOf(line);
  return GATES.slice(start, GATES.indexOf('\n}\n', start) + 3);
}

const DEV_ONLY_PATH = 'apps/portal > @vitejs/plugin-react-swc@3.11.0 > vite@7.3.7';
const advisory = (id, severity, name) => ({
  [id]: {
    id,
    github_advisory_id: id,
    module_name: name,
    severity,
    findings: [{ version: '0.0.1', paths: [DEV_ONLY_PATH] }],
  },
});
const report = (advisories = {}) => ({ advisories, metadata: { totalDependencies: 2080, devDependencies: 1500 } });

/** Run the gate block with a stub pnpm that prints `stdout` and exits `status`. */
function runBlock({ stdout, status }) {
  const root = mkdtempSync(path.join(tmpdir(), 'bp-dev-audit-gate-'));
  mkdirSync(path.join(root, 'scripts'));
  mkdirSync(path.join(root, 'security'));
  mkdirSync(path.join(root, 'bin'));
  copyFileSync(path.join(HERE, 'check-supply-chain-exceptions.mjs'), path.join(root, 'scripts/check-supply-chain-exceptions.mjs'));
  writeFileSync(path.join(root, 'package.json'), JSON.stringify({ name: 'fixture' }));
  writeFileSync(path.join(root, 'pnpm-lock.yaml'), "lockfileVersion: '9.0'\n");
  writeFileSync(path.join(root, 'security/supply-chain-exceptions.json'), JSON.stringify({ version: 1, exceptions: [] }));
  writeFileSync(path.join(root, 'report.json'), stdout);
  const stub = path.join(root, 'bin/pnpm');
  writeFileSync(
    stub,
    `#!/bin/sh\nprintf '%s\\n' "$*" >> "${root}/pnpm-args.log"\ncat "${root}/report.json"\nexit ${status}\n`,
  );
  chmodSync(stub, 0o755);
  const script = `${scScratchDefinition()}\nfail=0\n${gateBlock()}\necho "GATE_FAIL=$fail"\n`;
  const r = spawnSync('bash', ['-c', script], {
    cwd: root,
    encoding: 'utf8',
    env: {
      PATH: `${path.join(root, 'bin')}:${path.dirname(process.execPath)}:/usr/bin:/bin`,
      TMPDIR: root,
    },
  });
  const args = readFileSync(path.join(root, 'pnpm-args.log'), 'utf8').trim();
  return { ...r, out: `${r.stdout}${r.stderr}`, args };
}

test('a planted dev-only CRITICAL advisory fails the gate', () => {
  const r = runBlock({ stdout: JSON.stringify(report(advisory('GHSA-p4f5-76q4-ffq7', 'critical', 'vite'))), status: 1 });
  assert.match(r.stdout, /GATE_FAIL=1/, r.out);
  assert.match(r.out, /FINDING_ABOVE_THRESHOLD pnpm-audit:GHSA-p4f5-76q4-ffq7/);
});

test('a clean full audit passes the gate', () => {
  const r = runBlock({ stdout: JSON.stringify(report()), status: 0 });
  assert.match(r.stdout, /GATE_FAIL=0/, r.out);
  assert.match(r.out, /supply-chain-exceptions: PASS/);
});

test('the step gates at HIGH: a planted dev-only HIGH advisory fails the gate', () => {
  const r = runBlock({ stdout: JSON.stringify(report(advisory('GHSA-7pqw-9j4j-h8q3', 'high', 'extract-zip'))), status: 1 });
  assert.match(r.stdout, /GATE_FAIL=1/, r.out);
  assert.match(r.out, /FINDING_ABOVE_THRESHOLD pnpm-audit:GHSA-7pqw-9j4j-h8q3/);
});

test('the threshold stays at HIGH: a MODERATE-only dev report passes', () => {
  const r = runBlock({ stdout: JSON.stringify(report(advisory('GHSA-moderate-0001', 'moderate', 'minimatch'))), status: 1 });
  assert.match(r.stdout, /GATE_FAIL=0/, r.out);
});

test('an unreachable registry fails closed (no offline pass)', () => {
  const offline = runBlock({ stdout: JSON.stringify({ error: { code: 'ENOTFOUND', summary: 'offline' } }), status: 1 });
  assert.match(offline.stdout, /GATE_FAIL=1/, offline.out);
  assert.match(offline.out, /SCANNER_ERROR pnpm-audit/);
  const crashed = runBlock({ stdout: '', status: 254 });
  assert.match(crashed.stdout, /GATE_FAIL=1/, crashed.out);
});

test('the step audits every dependency, not only production', () => {
  const r = runBlock({ stdout: JSON.stringify(report()), status: 0 });
  assert.equal(r.args, 'audit --json');
});

test('the block sits in gate [77], at HIGH, with no concealed success', () => {
  const block = gateBlock();
  const s77 = GATES.indexOf('hr; echo "[77]');
  const s78 = GATES.indexOf('hr; echo "[78]');
  const at = GATES.indexOf(BEGIN);
  assert.ok(s77 >= 0 && s77 < at && at < s78, 'dev-dependency audit must live inside gate [77]');
  assert.doesNotMatch(block, /\|\|\s*true/);
  assert.doesNotMatch(block, /pnpm audit[^\n]*--prod/);
  assert.match(block, /--threshold HIGH/);
  assert.doesNotMatch(block, /--threshold CRITICAL/);
  assert.match(block, /fail=1/);
});
