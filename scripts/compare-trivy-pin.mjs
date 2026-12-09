#!/usr/bin/env node
// Bounded, replayable evidence for FR-012 / US-80.3 / INV-SEC-071.
// This is a historical comparison, not an exception register or a findings baseline.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  TRIVY_VERSION,
  enumeratePopulation,
  normalizeTrivySeverity,
  runCheck,
  trackedFiles,
} from './check-container-iac-scan.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const evidence = path.join(root, 'docs/evidence/trivy-pin-077-20261208');
const historicalSource = 'docs/evidence/gate-81-runner-exception-20261127.md';
const historical = readFileSync(path.join(root, historicalSource), 'utf8');
const recorded = historical.match(/only finding left\s+is `([^`]+)` \((HIGH|CRITICAL),/);
assert.ok(recorded, 'the historical finding must be read from its source, never assumed clean');
const oldScript = execFileSync('git', ['show', '57cf15c34e:scripts/check-container-iac-scan.mjs'], {
  cwd: root,
  encoding: 'utf8',
});
assert.match(oldScript, /export const TRIVY_VERSION = '0\.71\.2';/);
const ranks = ['LOW', 'MODERATE', 'HIGH', 'CRITICAL'];
const reports = {};
const findings = {};
for (const stage of ['before', 'after']) {
  reports[stage] = JSON.parse(readFileSync(path.join(evidence, `${stage}.json`), 'utf8'));
  assert.equal(reports[stage].SchemaVersion, 2);
  assert.equal(reports[stage].Trivy.Version, TRIVY_VERSION);
  findings[stage] = new Map();
  for (const result of reports[stage].Results) {
    assert.equal(result.Type, 'dockerfile');
    assert.equal(result.MisconfSummary.Successes + result.MisconfSummary.Failures, 27);
    for (const m of result.Misconfigurations ?? []) {
      assert.equal(m.Status, 'FAIL');
      assert.ok(ranks.includes(normalizeTrivySeverity(m.Severity)));
      findings[stage].set(`trivy:${m.ID}:${result.Target}`, normalizeTrivySeverity(m.Severity));
    }
  }
  assert.ok(findings[stage].has(recorded[1]), `recorded finding disappeared in ${stage}`);
  assert.ok(ranks.indexOf(findings[stage].get(recorded[1])) >= ranks.indexOf(recorded[2]));
}
const fixed = new Set([
  'trivy:DS-0013:apps/portal/Dockerfile.e2e',
  'trivy:DS-0013:scripts/ge-images/backend.Dockerfile',
]);
for (const id of fixed) assert.ok(findings.before.has(id), `missing pre-fix finding: ${id}`);
for (const [id, severity] of findings.before) {
  if (fixed.has(id)) {
    assert.equal(severity, 'MODERATE');
    assert.ok(!findings.after.has(id), `the small WORKDIR fix must resolve ${id}`);
  } else {
    assert.ok(findings.after.has(id), `unexplained disappearance: ${id}`);
    assert.ok(ranks.indexOf(findings.after.get(id)) >= ranks.indexOf(severity));
  }
}
for (const id of findings.after.keys()) assert.ok(findings.before.has(id), `new finding: ${id}`);
assert.equal(normalizeTrivySeverity('MEDIUM'), 'MODERATE');
const population = enumeratePopulation(trackedFiles(root));
for (const stage of ['before', 'after']) {
  assert.deepEqual(
    reports[stage].Results.map((r) => r.Target).sort(),
    [...population.dockerfile].sort()
  );
}
const result = runCheck([
  '--trivy-report',
  path.join(evidence, 'after.json'),
  '--trivy-status',
  '0',
]);
assert.deepEqual(result.errors, []);
assert.equal(result.population, result.scanned);
assert.equal(result.findings, findings.after.size, 'BP-IAC findings must also be accounted for');
const workflow = readFileSync(path.join(root, '.github/workflows/security.yml'), 'utf8');
const ciVersion = workflow.match(/^\s+TRIVY_VERSION=(\d+\.\d+\.\d+)$/m)?.[1];
console.log(
  `pin: canonical=${TRIVY_VERSION}; CI installer literal=${ciVersion ?? 'not a literal'}; workflow owner must align version, archive hashes and fresh cache`
);
console.log(
  `comparison: recorded 0.71.2 finding ${recorded[1]} (${recorded[2]}) -> 0.77.0 (${findings.after.get(recorded[1])}); renamed=0 missing=0 downgraded=0`
);
console.log(
  `comparison: schema=2 MEDIUM->MODERATE checks_per_dockerfile=27 population=${result.population} scanned=${result.scanned} dockerfiles=${population.dockerfile.length} compose=${population.compose.length} workflows=${population.workflow.length}`
);
console.log(
  `comparison: before_findings=${findings.before.size} after_findings=${findings.after.size} fixed_medium=${fixed.size} residual_low=${[...findings.after.values()].filter((s) => s === 'LOW').length} existing_high_exceptions=${result.applied.length}`
);
console.log(
  'comparison: historical raw 0.71.2 JSON is not retained here; preservation claim is limited to the recorded finding, not whole-bundle equivalence'
);
for (const [id, severity] of findings.after) console.log(`remaining: ${id} (${severity})`);
for (const file of [
  ...population.dockerfile,
  ...population.compose,
  ...population.workflow,
].sort()) {
  const before = execFileSync('git', ['show', `d95aae0fe8:${file}`], { cwd: root });
  const after = readFileSync(path.join(root, file));
  const hash = (bytes) => createHash('sha256').update(bytes).digest('hex');
  console.log(`input: ${file} before_sha256=${hash(before)} after_sha256=${hash(after)}`);
}
