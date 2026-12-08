import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

// Render the executed Jest assertions, not a hand-maintained result count.
// This is a receipt reader, not a gate or finding-closure mechanism.
const result = JSON.parse(
  readFileSync(new URL('./b60-unconfirmed-20261208-results-final.json', import.meta.url), 'utf8')
);
assert.equal(result.numRuntimeErrorTestSuites, 0);
assert.equal(result.numPendingTests, 0);
assert.equal(result.testResults.length, 5);
let failed = 0;
let passed = 0;
for (const id of ['u1', 'u2', 'u3', 'u4', 'u5']) {
  const suite = result.testResults.find((entry) => entry.name.includes(`b60-unconfirmed-${id}-`));
  assert.ok(suite, `Missing ${id} suite`);
  const regressions = suite.assertionResults.filter((entry) => !entry.title.startsWith('control:'));
  const controls = suite.assertionResults.filter((entry) => entry.title.startsWith('control:'));
  assert.ok(regressions.length > 0 && controls.length > 0);
  assert.ok(
    regressions.every((entry) => entry.status === 'failed' && entry.failureMessages.length > 0)
  );
  assert.ok(controls.every((entry) => entry.status === 'passed'));
  failed += regressions.length;
  passed += controls.length;
  console.log(
    `${id.toUpperCase()} CONFIRMED: ${regressions.length} secure-outcome regression(s) failed; ${controls.length} control(s) passed.`
  );
}
assert.equal(failed, result.numFailedTests);
assert.equal(passed, result.numPassedTests);
assert.equal(failed + passed, result.numTotalTests);
const red = readFileSync(
  new URL('./b60-unconfirmed-20261208-red-final.txt', import.meta.url),
  'utf8'
);
assert.match(red, /JEST_EXIT=1/);
console.log(
  `REPRODUCERS: ${failed} failed, ${passed} passed, ${failed + passed} total; JEST_EXIT=1 (intentionally red).`
);
for (const [file, marker] of [
  ['controls', 'CONTROLS_EXIT=0'],
  ['narrow-typecheck-final', 'NARROW_TYPECHECK_EXIT=0'],
  ['lint-final', 'ESLINT_EXIT=0'],
  ['production-typecheck', 'PRODUCTION_TYPECHECK_EXIT=0'],
  ['spec-traceability', 'SPEC_TRACEABILITY_EXIT=0'],
  ['tenancy', 'TENANCY_EXIT=0'],
  ['openapi-breaking', 'OPENAPI_BREAKING_EXIT=0'],
  ['openapi-response-schemas', 'OPENAPI_RESPONSE_SCHEMAS_EXIT=0'],
  ['openapi-freshness', 'OPENAPI_FRESHNESS_EXIT=0'],
]) {
  const path = new URL(`./b60-unconfirmed-20261208-${file}.txt`, import.meta.url);
  const text = readFileSync(fileURLToPath(path), 'utf8');
  const actual = text.match(new RegExp(`${marker.split('=')[0]}=\\d+`))?.[0];
  console.log(`${file}: ${actual ?? 'NOT COMPLETED'}`);
  if (actual && actual !== marker) {
    for (const line of text.split('\n')) {
      if (line.includes('SIGTERM') || line.startsWith('FAIL:')) {
        console.log(line);
      }
    }
  }
}
