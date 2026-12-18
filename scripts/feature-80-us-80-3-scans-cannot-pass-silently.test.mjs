// Feature 80 US-80.3 (BP-BLUEPRINT-0429-AC-001, INV-SEC-067, gate [77]):
// a removed scanner target or an expired exception fails the supply-chain gate
// rather than printing a concealed success, and a zero population is itself a
// failure. Exercises the real CLI against fixture roots.
// Run: node --test scripts/feature-80-us-80-3-scans-cannot-pass-silently.test.mjs
import { mkdtempSync } from './test-temp-root.mjs';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const SCRIPT = path.join(path.dirname(fileURLToPath(import.meta.url)), 'check-supply-chain-exceptions.mjs');
const FUTURE = new Date(Date.now() + 30 * 86400000).toISOString();
const PAST = new Date(Date.now() - 86400000).toISOString();

function fixture({ exceptions = [], pkg = { name: 'fixture' }, lockfile = true, register = true } = {}) {
  const root = mkdtempSync(path.join(tmpdir(), 'bp80-us803-'));
  writeFileSync(path.join(root, 'package.json'), JSON.stringify(pkg));
  if (lockfile) writeFileSync(path.join(root, 'pnpm-lock.yaml'), "lockfileVersion: '9.0'\n");
  if (register) {
    mkdirSync(path.join(root, 'security'));
    writeFileSync(path.join(root, 'security/supply-chain-exceptions.json'), JSON.stringify({ version: 1, exceptions }));
  }
  return root;
}

function audit(root, report, status = '0') {
  const file = path.join(root, 'pnpm-audit.json');
  writeFileSync(file, JSON.stringify(report));
  const args = [SCRIPT, '--root', root, '--pnpm-audit', file];
  if (status !== null) args.push('--audit-status', status);
  return spawnSync(process.execPath, args, { encoding: 'utf8' });
}

const CLEAN = { advisories: {}, metadata: { totalDependencies: 42 } };

function assertFails(r, rule) {
  assert.equal(r.status, 1, r.stderr);
  assert.match(r.stderr, new RegExp(rule));
  assert.doesNotMatch(r.stdout, /PASS/);
}

test('US-80.3 a real, complete, clean scan passes', () => {
  const r = audit(fixture(), CLEAN);
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /supply-chain-exceptions: PASS exceptions=0 evidence=1/);
});

test('US-80.3 an expired exception fails the gate', () => {
  const expired = { finding_id: 'GHSA-x', owner: 'ops', compensation: 'waf rule', expires_at: PAST };
  assertFails(audit(fixture({ exceptions: [expired] }), CLEAN), 'EXCEPTION_EXPIRED GHSA-x');
});

test('US-80.3 a removed scanner target fails the gate', () => {
  assertFails(audit(fixture({ lockfile: false }), CLEAN), 'TARGET_MISSING');
});

test('US-80.3 a zero scanned population is itself a failure', () => {
  assertFails(audit(fixture(), { advisories: {}, metadata: { totalDependencies: 0 } }), 'ZERO_POPULATION');
});

test('US-80.3 a removed register fails the gate', () => {
  assertFails(audit(fixture({ register: false }), CLEAN), 'register .* missing or malformed');
});

test('US-80.3 a scanner whose exit status was not captured cannot pass', () => {
  assertFails(audit(fixture(), CLEAN, null), 'SCANNER_ERROR');
  assertFails(audit(fixture(), CLEAN, '2'), 'SCANNER_ERROR');
});

test('US-80.3 a mute outside the register fails; a live register entry covers it', () => {
  const pkg = { pnpm: { auditConfig: { ignoreGhsas: ['GHSA-m'] } } };
  assertFails(audit(fixture({ pkg }), CLEAN), 'EXCEPTION_UNREGISTERED GHSA-m');
  const live = { finding_id: 'GHSA-m', owner: 'ops', compensation: 'not reachable', expires_at: FUTURE };
  assert.equal(audit(fixture({ pkg, exceptions: [live] }), CLEAN).status, 0);
});

test('US-80.3 an uncovered HIGH finding fails and a missing report is a scanner error', () => {
  const high = { advisories: { 1: { id: 1, github_advisory_id: 'GHSA-h', severity: 'high' } }, metadata: { totalDependencies: 9 } };
  assertFails(audit(fixture(), high, '1'), 'FINDING_ABOVE_THRESHOLD pnpm-audit:GHSA-h');
  const root = fixture();
  const r = audit(root, CLEAN);
  assert.equal(r.status, 0);
  rmSync(path.join(root, 'pnpm-audit.json'));
  const missing = spawnSync(process.execPath, [SCRIPT, '--root', root, '--pnpm-audit', path.join(root, 'pnpm-audit.json'), '--audit-status', '0'], { encoding: 'utf8' });
  assertFails(missing, 'SCANNER_ERROR');
});

test('US-80.3 a run with no scanner evidence fails unless it is explicitly register-only', () => {
  const root = fixture();
  const bare = spawnSync(process.execPath, [SCRIPT, '--root', root], { encoding: 'utf8' });
  assertFails(bare, 'ZERO_POPULATION no scanner evidence');
  const registerOnly = spawnSync(process.execPath, [SCRIPT, '--root', root, '--register-only'], { encoding: 'utf8' });
  assert.equal(registerOnly.status, 0, registerOnly.stderr);
});
