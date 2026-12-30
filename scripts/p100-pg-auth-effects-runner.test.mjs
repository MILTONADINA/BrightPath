import assert from 'node:assert/strict';
import test from 'node:test';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { floors, validateReport } from './run-p100-pg-auth-effects.mjs';
const root = dirname(dirname(fileURLToPath(import.meta.url)));
function fixture() {
  const results = [...floors].map(([file, count]) => ({
    name: join(root, 'backend', file),
    status: 'passed',
    assertionResults: Array.from({ length: count }, (_, index) => ({
      status: 'passed',
      fullName: `${file} case ${index}`,
    })),
  }));
  const total = results.reduce((sum, suite) => sum + suite.assertionResults.length, 0);
  return {
    success: true,
    numTotalTests: total,
    numPassedTests: total,
    numFailedTests: 0,
    numPendingTests: 0,
    numTodoTests: 0,
    numRuntimeErrorTestSuites: 0,
    numFailedTestSuites: 0,
    numPassedTestSuites: 2,
    numTotalTestSuites: 2,
    testResults: results,
  };
}
test('complete, individually floored report is admitted', () => {
  assert.equal(validateReport(fixture(), 0), 53);
});
for (const [name, mutate] of [
  ['failed process despite green JSON', (r) => [r, 9]],
  ['false success', (r) => [{ ...r, success: false }, 0]],
  ['skipped tests', (r) => [{ ...r, numPendingTests: 1 }, 0]],
  ['todo tests', (r) => [{ ...r, numTodoTests: 1 }, 0]],
  ['runtime error', (r) => [{ ...r, numRuntimeErrorTestSuites: 1 }, 0]],
  ['failed test', (r) => [{ ...r, numFailedTests: 1 }, 0]],
  ['missing PostgreSQL suite', (r) => [{ ...r, testResults: r.testResults.slice(1) }, 0]],
  [
    'duplicate/wrong suite',
    (r) => [{ ...r, testResults: [r.testResults[1], r.testResults[1]] }, 0],
  ],
  [
    'admission-only suite',
    (r) => {
      r.testResults[0].assertionResults.length = 1;
      return [r, 0];
    },
  ],
  [
    'shrinking cases',
    (r) => {
      r.testResults[1].assertionResults.pop();
      return [r, 0];
    },
  ],
  [
    'skipped assertion with green totals',
    (r) => {
      r.testResults[0].assertionResults[0].status = 'pending';
      return [r, 0];
    },
  ],
  ['invented declared total', (r) => [{ ...r, numTotalTests: 9000 }, 0]],
  ['invented declared passes', (r) => [{ ...r, numPassedTests: 9000 }, 0]],
])
  test(`rejects ${name}`, () => {
    const [report, status] = mutate(fixture());
    assert.throws(() => validateReport(report, status));
  });
