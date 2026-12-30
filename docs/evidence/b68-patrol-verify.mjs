import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';

const load = (name) => JSON.parse(readFileSync(`docs/evidence/${name}`, 'utf8'));
const git = (...args) => execFileSync('git', args, { encoding: 'utf8' }).trim();
const ledger = load('b68-patrol-candidates.json');
const result = load('b68-patrol-results.json');
assert.equal(ledger.candidates.length, 2);
assert.equal(result.numTotalTestSuites, 2);
assert.equal(result.numFailedTestSuites, 2);
assert.equal(result.numRuntimeErrorTestSuites, 0);
assert.equal(result.numFailedTests, 5);
assert.equal(result.numPassedTests, 6);
assert.equal(result.numPendingTests, 0);
assert.equal(result.numTotalTests, 11);
for (const candidate of ledger.candidates) {
  const suites = result.testResults.filter((suite) =>
    suite.name.endsWith(candidate.test.replace('backend/', '/'))
  );
  assert.equal(suites.length, 1);
  const tests = suites[0].assertionResults;
  const failed = tests.filter((test) => test.status === 'failed');
  const passed = tests.filter((test) => test.status === 'passed');
  assert.equal(failed.length, candidate.expected_failed_tests);
  assert.equal(passed.length, candidate.expected_passed_controls);
  assert(failed.every((test) => test.fullName.includes(candidate.id)));
  assert(passed.every((test) => test.title.startsWith('control:')));
  const messages = failed
    .flatMap((test) => test.failureMessages)
    .join('\n')
    .replace(new RegExp(`${String.fromCharCode(27)}\\[[0-9;]*m`, 'g'), '');
  assert(failed.every((test) => test.failureMessages.some((message) => message.length > 0)));
  if (candidate.id === 'B68-C1') {
    assert(messages.includes('Received: "100.00"'));
    assert(messages.includes('"writes": 1'));
    console.log(
      'B68-C1: aid-blind provider-intent unit reproduced; 3 expected failures, 3 controls passed; shipped register empty'
    );
  } else {
    assert(messages.includes('"providerCalls": 2'));
    assert(messages.includes('"sibling": "completed"'));
    console.log(
      'B68-C2: legacy recovery and setup units admit overlapping provider calls; 2 expected failures, 3 controls passed; provider doubled'
    );
  }
}
const bindings = load('b68-patrol-source-binding.json');
assert.equal(bindings.length, 14);
for (const binding of bindings) {
  assert.equal(binding.checkout_blob, binding.review_target_blob, binding.path);
  assert.equal(git('hash-object', '--', binding.path), binding.checkout_blob);
  assert.equal(
    git('rev-parse', `${ledger.review_target}:${binding.path}`),
    binding.review_target_blob
  );
}
console.log(
  'B68_SOURCE_BINDING_PASS: 14 reviewed source/support files match PR 867 merge 2e45658698'
);
const permittedTests = new Set(ledger.candidates.map((candidate) => candidate.test));
const tracked = git('diff', '--name-only', ledger.execution_base).split('\n').filter(Boolean);
for (const path of tracked) {
  assert(path.startsWith('docs/') || permittedTests.has(path), path);
}
for (const candidate of ledger.candidates) {
  const text = readFileSync(candidate.test, 'utf8');
  assert(
    !/eslint\x2ddisable|@ts\x2dignore|@ts\x2dexpect-error|as\s+(?:any|never|unknown\s+as)|\.(?:skip|only)\s*\(/.test(
      text
    )
  );
}
console.log(
  'B68_SCOPE_PASS: tracked changes since 33d91f6398 are evidence or the two review specs; no production edits'
);
const review = load('b68-patrol-merge-review.json');
assert.equal(review.length, 13);
assert(review.every((entry) => entry.exit_code === 0));
const truncated = review.filter((entry) =>
  /OUTPUT TRUNCATED|bytes omitted|output truncated/i.test(entry.output)
);
console.log(
  `B68_MERGE_RECEIPTS: 13 commit records; ${truncated.length} tool-truncated records (final production patches reviewed separately)`
);
console.log(
  'B68_EXPECTED_RED_CONFIRMED: 5 security assertions failed; 6 controls passed; zero setup errors or pending tests'
);
console.log(
  'B68_DELIVERABLE: docs/evidence/defense-regression-review-b60-20261207.md; two local ledger candidates; external ledger not edited'
);
