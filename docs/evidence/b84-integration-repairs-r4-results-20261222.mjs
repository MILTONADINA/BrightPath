// Summarise real Jest receipts; this never executes tests or regenerates a contract.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

const current = JSON.parse(readFileSync(process.argv[2], 'utf8'));
const base = JSON.parse(readFileSync(process.argv[3], 'utf8'));
const relative = (name) => name.slice(name.lastIndexOf('/src/') + 1);
console.log(`CURRENT_JEST suites_passed=${current.numPassedTestSuites} suites_failed=${current.numFailedTestSuites} tests_passed=${current.numPassedTests} tests_failed=${current.numFailedTests} tests_pending=${current.numPendingTests}`);
for (const suite of current.testResults) {
  if (!/rows15-22|fr-007|G5\.5|separation-of-duty|policy-current|policy\.controller|first-school-platform|response-projection-route-wide/.test(suite.name)) continue;
  const passed = suite.assertionResults.filter((test) => test.status === 'passed').length;
  const failed = suite.assertionResults.filter((test) => test.status === 'failed').length;
  assert.equal(failed, 0, suite.name);
  console.log(`FOCUSED_RESULT ${relative(suite.name)} passed=${passed} failed=${failed}`);
}
for (const suite of base.testResults) {
  const match = current.testResults.find((item) => relative(item.name) === relative(suite.name));
  assert.ok(match, suite.name);
  const failed = (item) => item.assertionResults.filter((test) => test.status === 'failed');
  assert.deepEqual(failed(match).map((test) => test.fullName), failed(suite).map((test) => test.fullName));
  for (const [index, test] of failed(match).entries()) {
    const normalize = (messages) => messages.join('\n').replaceAll(/\u001b\[[0-9;]*m/g, '')
      .replaceAll(suite.name, relative(suite.name))
      .replaceAll(match.name, relative(match.name));
    assert.equal(normalize(test.failureMessages), normalize(failed(suite)[index].failureMessages));
  }
  console.log(`INHERITED_RESULT ${relative(suite.name)} current_failed=${failed(match).length} base_failed=${failed(suite).length} failure_messages_equal=true`);
}
const tracked = execFileSync('git', ['diff', '--name-only', 'ed5937c163dd879a66040f635dde12784d15d041'], { encoding: 'utf8' }).trim().split('\n');
const untracked = execFileSync('git', ['ls-files', '--others', '--exclude-standard'], { encoding: 'utf8' }).trim().split('\n').filter(Boolean);
const lane = /^(backend\/src\/release-catalogue\/|backend\/release-catalogue-unmapped\.baseline$|backend\/src\/common\/separation-of-duty\.census\.spec\.ts$|backend\/src\/common\/guards\/release-operation-disabled\.census\.G5\.5\.spec\.ts$|supabase\/migrations\/tests\/preflight-g3-4\.helper\.mjs$|scripts\/run-preflight-g3-4-postgres\.mjs$|scripts\/tenancy-blindspot-triage\.md$|docs\/evidence\/b84-integration-repairs-r4-)/;
assert.deepEqual([...tracked, ...untracked].filter((file) => !lane.test(file)), []);
console.log(`LANE_CHECK tracked_changed=${tracked.length} untracked=${untracked.length} outside_lane=0`);
console.log('PASS real Jest receipt comparison and lane audit');
