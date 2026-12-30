// Read-only diagnostic using the repository's disposable, in-memory test signers.
// No owner key, real credential, hosted service or retained contract is touched.
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { createRequire } = require('node:module');
const { join, resolve } = require('node:path');
const backend = resolve(__dirname, '../../backend');
const backendRequire = createRequire(join(backend, 'package.json'));
process.env.TS_NODE_PROJECT = join(backend, 'tsconfig.json');
backendRequire('ts-node/register/transpile-only');
const cleanups = [];
// Supply only the suite-owned temp-root lifecycle used by this existing fixture.
global.afterAll = (cleanup) => cleanups.push(cleanup);
global.expect = (actual) => ({ toBe: (expected) => assert.equal(actual, expected) });
try {
  const { generatePractice } = backendRequire(join(backend, 'src/release-authority/testing/practice-generated-root.fixtures.ts'));
  const { admitProfileManifest } = backendRequire(join(backend, 'src/release-authority/manifest-admission.helper.ts'));
  const p = generatePractice('practice-contract-set', 'practice-local', true, true);
  const publication = JSON.parse(readFileSync(join(p.dir, 'publication-profile.signed.json'), 'utf8')).body;
  const cohort = JSON.parse(readFileSync(join(p.dir, 'school-profile.signed.json'), 'utf8')).body;
  const result = admitProfileManifest(p.sign(cohort), {
    policy: p.policy,
    policy_digest: p.policy_digest,
    target: p.policy.deployment_targets[0],
    catalogue_digest: p.catalogue_digest,
    catalogue_ids: new Set(Object.keys(p.baseline_contract.operation_dependencies)),
    profile_contract: JSON.parse(readFileSync(join(p.dir, 'profile-contract.json'), 'utf8')),
    now: new Date(),
  }, new Set([p.artifact_digest]), {
    manifest_digest: cohort.predecessor_digest,
    sequence: cohort.sequence - 1,
  }, publication);
  console.log(`PRACTICE_COHORT_ADMISSION ok=${result.ok} findings=${JSON.stringify(result.ok ? [] : result.findings)}`);
} finally {
  for (const cleanup of cleanups.reverse()) cleanup();
}
