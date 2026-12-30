import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

// Verifies an EXPECTED RED review artifact, never a passing security gate.
const root = fileURLToPath(new URL('../../', import.meta.url));
const readJson = (name) =>
  JSON.parse(readFileSync(new URL(name, import.meta.url), 'utf8'));
const git = (...args) =>
  execFileSync('git', args, { cwd: root, encoding: 'utf8' }).trim();
const ledger = readJson('b65-patrol-candidates.json');
const result = readJson('b65-patrol-results.json');
assert.equal(result.success, false);
assert.equal(result.numTotalTestSuites, 3);
assert.equal(result.numFailedTestSuites, 3);
assert.equal(result.numTotalTests, 12);
assert.equal(result.numFailedTests, 6);
assert.equal(result.numPassedTests, 6);
assert.equal(result.numPendingTests, 0);
assert.equal(result.numRuntimeErrorTestSuites, 0);
assert.equal(ledger.candidates.length, 3);
for (const candidate of ledger.candidates) {
  const suites = result.testResults.filter((suite) =>
    suite.name.endsWith(candidate.test.replace('backend/', '/')),
  );
  assert.equal(suites.length, 1, candidate.id);
  const assertions = suites[0].assertionResults;
  const failed = assertions.filter((test) => test.status === 'failed');
  const passed = assertions.filter((test) => test.status === 'passed');
  assert.equal(failed.length, candidate.expected_failed_tests, candidate.id);
  assert.equal(passed.length, 2, candidate.id);
  for (const test of failed) {
    assert(test.fullName.includes(candidate.id));
    assert(test.failureMessages.length > 0);
  }
  console.log(
    `${candidate.id}: ${failed.length} expected failing regressions; ${passed.length} controls passed`,
  );
  const observedPatterns = {
    'B65-C1': /^\+\s+"amountPaid": "100\.00",$/,
    'B65-C2': /^\+\s+"headroom": "100\.00",$/,
    'B65-C3': /^\+\s+"outcome": "reserved",$/,
  };
  const observed = failed
    .flatMap((test) => test.failureMessages)
    .flatMap((message) => message.split('\n'))
    .map((line) => line.replace(/\u001b\[[0-9;]*m/g, '').trim())
    .find((line) => observedPatterns[candidate.id].test(line));
  assert(observed, `${candidate.id} has no expected observed failure value`);
  console.log(`${candidate.id} observed: ${observed}`);
}
const sources = [
  'backend/src/boarding/boarding-exeat.service.ts',
  'backend/src/boarding/mess-bill-payment-state.ts',
  'backend/src/boarding/boarding-range-validation.ts',
  'backend/src/boarding/boarding-organization-scope.helper.ts',
  'backend/src/boarding/boarding-mess.controller.ts',
  'backend/src/boarding/dto/boarding.dto.ts',
  'backend/src/common/exact-money.decorator.ts',
  'backend/src/record-boundaries/finance/finance-writeoff-headroom.helper.ts',
  'backend/src/record-boundaries/finance/finance-writeoff-write.helper.ts',
  'backend/src/record-boundaries/finance/finance-writeoff-policy.helper.ts',
  'backend/src/finance/provider-operation-reservation.helper.ts',
  'backend/src/finance/exact-decimal.helper.ts',
  'backend/src/finance/provider-invoice-payability.ts',
  'backend/src/finance/invoice-status.ts',
];
for (const source of sources) {
  assert.equal(
    git('hash-object', '--', source),
    git('rev-parse', `${ledger.review_target}:${source}`),
    source,
  );
}
console.log(
  `B65_SOURCE_BINDING_PASS: ${sources.length} reviewed production files match PR 863 merge 53b0e70476`,
);
const tracked = git('diff', '--name-only', ledger.execution_base).split('\n');
const untracked = git('ls-files', '--others', '--exclude-standard').split('\n');
const permittedSpecs = new Set(ledger.candidates.map((entry) => entry.test));
for (const path of [...tracked, ...untracked].filter(Boolean)) {
  assert(path.startsWith('docs/') || permittedSpecs.has(path), path);
}
console.log('B65_SCOPE_PASS: only review specs and docs differ from a634c8accd');
console.log('B65_EXPECTED_RED_CONFIRMED: 6 security assertions failed; 6 controls passed; no runtime setup failures');
