// Feature 80 NODE-CASE tests for the supply-chain scripts (FR-007, FR-010,
// FR-011, FR-012, FR-013, FR-021, FR-022). Run: node --test scripts/feature-80-supply-chain.test.mjs
import { mkdtempSync } from './test-temp-root.mjs';
import assert from 'node:assert/strict';
import { fixtureRestoreProof } from './revert-proof-fixture.mjs';

test('G6.2 audit disk fixture rejects uncovered HIGH findings and restores', (t) => {
  const clean = { scanner: 'pnpm-audit', target_present: true, exit_status: 'OK',
    population_count: 1, threshold: 'HIGH', findings: [] };
  fixtureRestoreProof(t, 'supply-chain-exceptions',
    { ...clean, findings: [{ id: 'fixture-advisory', severity: 'HIGH' }] }, clean,
    (evidence) => {
      const result = evaluateEvidence(evidence, [], NOW);
      return result.pass ? [] : [result.rule];
    });
});
import { mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import test from 'node:test';

import { violations, looksSecret } from './check-public-secret-prefix.mjs';
import { scanSamples } from './secret-canary-scan.mjs';
import { evaluateEvidence, exceptionProblem } from './check-supply-chain-exceptions.mjs';
import { compareOverrides, flatten } from './check-override-consistency.mjs';
import { evaluateSbom, LOCKFILE_PROPERTY } from './sbom.mjs';
import { artifactDigest, verifyCandidate } from './build-provenance.mjs';

const NOW = new Date('2026-11-10T12:00:00Z');
const CANARY = 'bp-canary-7f3a9c2e1d4b8a6f';

test('FR-007 public prefixes: a secret-shaped VITE_ name fails, publishable keys pass', () => {
  assert.deepEqual(violations(['VITE_STORAGE_ENCRYPTION_KEY', 'VITE_SUPABASE_ANON_KEY', 'VITE_API_URL']), [
    'VITE_STORAGE_ENCRYPTION_KEY',
  ]);
  assert.equal(looksSecret('NEXT_PUBLIC_SERVICE_ROLE_KEY'), true);
  assert.equal(looksSecret('VITE_SENTRY_DSN'), false);
});

test('FR-010 canaries: raw and encoded canaries are found; empty populations fail', () => {
  const b64 = Buffer.from(CANARY).toString('base64');
  assert.equal(scanSamples([{ source: 'a.js', content: `x=${b64}` }], [CANARY]).pass, false);
  assert.equal(scanSamples([{ source: 'a.js', content: 'clean' }], [CANARY]).pass, true);
  assert.equal(scanSamples([], [CANARY]).pass, false);
  assert.equal(scanSamples([{ source: 'a.js', content: 'clean' }], ['short']).pass, false);
});

test('FR-011/FR-012 removed target, zero population and expired exception all fail', () => {
  const ev = { scanner: 'pnpm-audit', target_present: true, exit_status: 'OK', population_count: 12, findings: [], threshold: 'HIGH' };
  assert.equal(evaluateEvidence(ev, [], NOW).pass, true);
  assert.equal(evaluateEvidence({ ...ev, target_present: false }, [], NOW).rule, 'TARGET_MISSING');
  assert.equal(evaluateEvidence({ ...ev, population_count: 0 }, [], NOW).rule, 'ZERO_POPULATION');
  const expired = { finding_id: 'GHSA-1', owner: 'ops', compensation: 'waf rule', expires_at: '2026-11-01T00:00:00Z' };
  assert.equal(exceptionProblem(expired, NOW), 'EXCEPTION_EXPIRED');
  assert.equal(evaluateEvidence(ev, [expired], NOW).rule, 'EXCEPTION_EXPIRED');
  const high = { ...ev, findings: [{ id: 'GHSA-2', severity: 'HIGH' }] };
  assert.equal(evaluateEvidence(high, [], NOW).rule, 'FINDING_ABOVE_THRESHOLD');
  const live = { ...expired, finding_id: 'GHSA-2', expires_at: '2026-12-01T00:00:00Z' };
  assert.equal(evaluateEvidence(high, [live], NOW).pass, true);
});

test('FR-021 overrides: a package pinned differently in two manifests fails', () => {
  const r = compareOverrides({ root: { qs: '6.16.1' }, backend: flatten({ qs: '6.16.0', a: { b: '1' } }) });
  assert.equal(r.mismatches.length, 1);
  assert.equal(compareOverrides({ root: {}, backend: {} }).population, 0);
});

test('FR-022 SBOM: missing, wrong format, empty and lockfile mismatch fail', () => {
  const digest = 'a'.repeat(64);
  const good = {
    bomFormat: 'CycloneDX',
    specVersion: '1.5',
    components: [{ name: 'x' }],
    metadata: { properties: [{ name: LOCKFILE_PROPERTY, value: digest }] },
  };
  assert.equal(evaluateSbom(good, digest).pass, true);
  assert.equal(evaluateSbom(null, digest).rule, 'SBOM_MISSING');
  assert.equal(evaluateSbom({ ...good, specVersion: '1.4' }, digest).rule, 'SBOM_FORMAT');
  assert.equal(evaluateSbom({ ...good, components: [] }, digest).rule, 'SBOM_EMPTY');
  assert.equal(evaluateSbom(good, 'b'.repeat(64)).rule, 'SBOM_LOCKFILE_MISMATCH');
});

test('FR-013/FR-014 a rebuilt artifact with the same file names is rejected', () => {
  const base = mkdtempSync(path.join(tmpdir(), 'bp80-'));
  const tested = path.join(base, 'tested');
  const rebuilt = path.join(base, 'rebuilt');
  for (const [dir, body] of [[tested, 'v1'], [rebuilt, 'v2']]) {
    mkdirSync(path.join(dir, 'assets'), { recursive: true });
    writeFileSync(path.join(dir, 'index.html'), '<html></html>');
    writeFileSync(path.join(dir, 'assets', 'app.js'), body);
  }
  const rec = { ancestry: { branch: 'dev', is_ancestor: true }, artifact_digests: { portal: artifactDigest(tested) } };
  assert.equal(verifyCandidate(rec, 'portal', artifactDigest(tested)), null);
  assert.equal(verifyCandidate(rec, 'portal', artifactDigest(rebuilt)), 'ARTIFACT_DIGEST_MISMATCH');
  assert.equal(verifyCandidate({ ...rec, ancestry: { branch: 'feature/x', is_ancestor: true } }, 'portal', artifactDigest(tested)), 'ANCESTRY_UNPROVEN');
});
