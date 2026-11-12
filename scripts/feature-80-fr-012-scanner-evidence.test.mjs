// Feature 80 FR-012 (INV-SEC-067, gate [74]): scanner evidence proves a real,
// completed, non-empty scan; the workspace audit gates at HIGH; an advisory
// muted outside the register fails.
// Run: node --test scripts/feature-80-fr-012-scanner-evidence.test.mjs
import assert from 'node:assert/strict';
import test from 'node:test';

import {
  evaluateEvidence,
  mutedOutsideRegister,
  normalizeSeverity,
  pnpmAuditEvidence,
  unregisteredMutes,
} from './check-supply-chain-exceptions.mjs';

const NOW = new Date('2026-11-12T12:00:00Z');
const LIVE = { finding_id: 'GHSA-aaaa-bbbb-cccc', owner: 'security owner', compensation: 'route disabled', expires_at: '2026-12-31T00:00:00Z' };
const EXPIRED = { ...LIVE, expires_at: '2026-11-01T00:00:00Z' };

function report(advisories = {}, metadata = { totalDependencies: 120 }) {
  return { actions: [], advisories, muted: [], metadata };
}
const evidence = (r, status = 1, opts = {}) => pnpmAuditEvidence(r, status, { targetPresent: true, ...opts });

test('FR-012 a lowercase pnpm "high" advisory is normalised and blocks at HIGH', () => {
  const ev = evidence(report({ 1: { id: 1, github_advisory_id: 'GHSA-aaaa-bbbb-cccc', severity: 'high' } }));
  assert.deepEqual(ev.findings, [{ id: 'GHSA-aaaa-bbbb-cccc', severity: 'HIGH' }]);
  assert.equal(evaluateEvidence(ev, [], NOW).rule, 'FINDING_ABOVE_THRESHOLD');
  assert.equal(normalizeSeverity(' critical '), 'CRITICAL');
});

test('FR-012 a moderate advisory does not block the HIGH threshold', () => {
  const ev = evidence(report({ 2: { id: 2, github_advisory_id: 'GHSA-mmmm', severity: 'moderate' } }));
  assert.equal(evaluateEvidence(ev, [], NOW).pass, true);
});

test('FR-012 an exit status other than 0 or 1 is a scanner error', () => {
  assert.equal(evaluateEvidence(evidence(report(), 2), [], NOW).rule, 'SCANNER_ERROR');
  assert.equal(evaluateEvidence(evidence(report(), -1), [], NOW).rule, 'SCANNER_ERROR');
});

test('FR-012 an error-shaped, missing or advisory-less report is a scanner error, not clean', () => {
  assert.equal(evaluateEvidence(evidence({ error: { code: 'ENOTFOUND' } }, 1), [], NOW).rule, 'SCANNER_ERROR');
  assert.equal(evaluateEvidence(evidence(null, 0), [], NOW).rule, 'SCANNER_ERROR');
  assert.equal(evaluateEvidence(evidence({ metadata: { totalDependencies: 4 } }, 0), [], NOW).rule, 'SCANNER_ERROR');
});

test('FR-012 a zero scanned population fails', () => {
  assert.equal(evaluateEvidence(evidence(report({}, { totalDependencies: 0 }), 0), [], NOW).rule, 'ZERO_POPULATION');
  assert.equal(evaluateEvidence(evidence(report({}, {}), 0), [], NOW).rule, 'ZERO_POPULATION');
});

test('FR-012 a removed scanner target (no lockfile) fails', () => {
  const ev = pnpmAuditEvidence(report(), 0, { targetPresent: false });
  assert.equal(evaluateEvidence(ev, [], NOW).rule, 'TARGET_MISSING');
});

test('FR-012 an unrecognised severity never ranks below the threshold', () => {
  const ev = evidence(report({ 3: { id: 3, severity: 'severe' } }));
  assert.equal(evaluateEvidence(ev, [], NOW).rule, 'SCANNER_ERROR');
});

test('FR-012 a live register exception covers its finding; the numeric id is the fallback identity', () => {
  const ev = evidence(report({ 1: { id: 1, github_advisory_id: 'GHSA-aaaa-bbbb-cccc', severity: 'critical' } }));
  assert.equal(evaluateEvidence(ev, [LIVE], NOW).pass, true);
  assert.deepEqual(evidence(report({ 9: { id: 9, severity: 'low' } })).findings, [{ id: '9', severity: 'LOW' }]);
  assert.equal(evaluateEvidence(ev, [EXPIRED], NOW).rule, 'EXCEPTION_EXPIRED');
});

test('FR-012 an advisory muted in pnpm.auditConfig needs a live register entry', () => {
  const pkg = { pnpm: { auditConfig: { ignoreGhsas: ['GHSA-aaaa-bbbb-cccc'], ignoreCves: ['CVE-2026-0001'] } } };
  assert.deepEqual(mutedOutsideRegister(pkg), ['GHSA-aaaa-bbbb-cccc', 'CVE-2026-0001']);
  assert.deepEqual(unregisteredMutes(pkg, [], NOW), ['GHSA-aaaa-bbbb-cccc', 'CVE-2026-0001']);
  assert.deepEqual(unregisteredMutes(pkg, [LIVE], NOW), ['CVE-2026-0001']);
  assert.deepEqual(unregisteredMutes(pkg, [EXPIRED], NOW), ['GHSA-aaaa-bbbb-cccc', 'CVE-2026-0001']);
  assert.deepEqual(mutedOutsideRegister({}), []);
});
