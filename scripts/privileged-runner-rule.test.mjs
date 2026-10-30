import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

import { HOSTED_EXEMPTIONS, RUNNER_EXPRESSION, localRunnerRoutingProblems, privilegedRunnerProblems } from './privileged-runner-rule.mjs';

const PATH = '.github/workflows/example.yml';

test('a workflow with no jobs fails the zero-job floor', () => {
  for (const workflow of [{ on: 'push', jobs: {} }, { on: 'push' }]) {
    assert.deepEqual(privilegedRunnerProblems(PATH, workflow), [
      `${PATH} walked 0 jobs; floor is 1, so no runner placement was proven`,
    ]);
  }
});

test('a workflow with a hosted job walks one job and passes the floor', () => {
  const workflow = { on: 'push', jobs: { build: { 'runs-on': 'ubuntu-latest', steps: [] } } };
  assert.deepEqual(privilegedRunnerProblems(PATH, workflow), []);
});

const wf = (jobs, on = { pull_request: null }) => new Map([['.github/workflows/example.yml', { on, jobs }]]);

test('routing: a non-privileged pull_request job on the runner expression passes', () => {
  assert.deepEqual(localRunnerRoutingProblems(wf({ a: { 'runs-on': RUNNER_EXPRESSION } })), []);
});

test('routing: a hard-coded ubuntu-latest non-privileged pull_request job fails', () => {
  const [error] = localRunnerRoutingProblems(wf({ a: { 'runs-on': 'ubuntu-latest' } }));
  assert.match(error, /example\.yml#a is non-privileged and runs on pull_request/);
});

test('routing: privileged, macos, push-only and not-on-PR jobs may stay hosted', () => {
  assert.deepEqual(localRunnerRoutingProblems(wf({
    secret: { 'runs-on': 'ubuntu-latest', env: { K: '${{ secrets.K }}' } },
    ios: { 'runs-on': 'macos-latest' },
    scan: { 'runs-on': 'ubuntu-latest', if: "github.event_name != 'pull_request'" },
  })), []);
  assert.deepEqual(localRunnerRoutingProblems(wf({ a: { 'runs-on': 'ubuntu-latest' } }, { push: null })), []);
});

test('routing: a matrix runs-on is not the routed expression', () => {
  assert.equal(localRunnerRoutingProblems(wf({ a: { 'runs-on': '${{ matrix.os }}' } })).length, 1);
});

test('routing: an exemption that is stale or now privileged is rejected', () => {
  const [path, id] = [...HOSTED_EXEMPTIONS.keys()][0].split('#');
  const routed = new Map([[path, { on: { pull_request: null }, jobs: { [id]: { 'runs-on': RUNNER_EXPRESSION } } }]]);
  assert.match(localRunnerRoutingProblems(routed)[0], /not hosted ubuntu-latest; remove the stale exemption/);
  const gone = new Map([[path, { on: { pull_request: null }, jobs: { other: { 'runs-on': RUNNER_EXPRESSION } } }]]);
  assert.match(localRunnerRoutingProblems(gone)[0], /no such job exists/);
  const privileged = new Map([[path, { on: { pull_request: null },
    jobs: { [id]: { 'runs-on': 'ubuntu-latest', environment: 'x' } } }]]);
  assert.match(localRunnerRoutingProblems(privileged)[0], /is privileged; remove the stale exemption/);
});

test('routing: an if that only starts with the not-pull_request test still runs on PRs and must be routed', () => {
  for (const cond of [
    "github.event_name != 'pull_request' || github.ref == 'refs/heads/main'",
    "${{ github.event_name != 'pull_request' || vars.X == '1' }}",
    "vars.X == '1' && github.event_name != 'pull_request'",
  ]) {
    const errors = localRunnerRoutingProblems(wf({ a: { 'runs-on': 'ubuntu-latest', if: cond } }));
    assert.equal(errors.length, 1, cond);
  }
  for (const cond of ["github.event_name != 'pull_request'", "${{ github.event_name != 'pull_request' }}"]) {
    assert.deepEqual(localRunnerRoutingProblems(wf({ a: { 'runs-on': 'ubuntu-latest', if: cond } })), [], cond);
  }
});

const [EXEMPT_PATH, EXEMPT_ID] = [...HOSTED_EXEMPTIONS.keys()][0].split('#');
const exemptWorkflow = (job, on = { pull_request: null }) => new Map([[EXEMPT_PATH, { on, jobs: { [EXEMPT_ID]: job } }]]);

test('routing: a listed exemption that is a hosted ubuntu-latest pull_request job passes cleanly', () => {
  const workflows = exemptWorkflow({ 'runs-on': 'ubuntu-latest' });
  assert.deepEqual(localRunnerRoutingProblems(workflows), []);
  assert.equal(localRunnerRoutingProblems(workflows, { complete: true }).length, HOSTED_EXEMPTIONS.size - 1);
});

test('routing: an exemption on a job that is not a pull_request job is stale', () => {
  const [error] = localRunnerRoutingProblems(exemptWorkflow({ 'runs-on': 'ubuntu-latest' }, { push: null }));
  assert.match(error, /is listed in HOSTED_EXEMPTIONS but is not a pull_request job; remove the stale exemption/);
  const guarded = exemptWorkflow({ 'runs-on': 'ubuntu-latest', if: "github.event_name != 'pull_request'" });
  assert.match(localRunnerRoutingProblems(guarded)[0], /but is not a pull_request job/);
});

test('routing: an exemption whose workflow file is gone is stale once the inventory is complete', () => {
  const none = new Map([['.github/workflows/other.yml', { on: { pull_request: null }, jobs: { a: { 'runs-on': RUNNER_EXPRESSION } } }]]);
  assert.deepEqual(localRunnerRoutingProblems(none), []);
  const errors = localRunnerRoutingProblems(none, { complete: true });
  assert.equal(errors.length, HOSTED_EXEMPTIONS.size);
  assert.match(errors[0], /its workflow file does not exist; remove the stale exemption/);
});

const callerOf = (uses, on = { pull_request: null }) => ({ on, jobs: { call: { uses } } });
const calleeOf = (runsOn) => ({ on: { workflow_call: null }, jobs: { work: { 'runs-on': runsOn } } });
const CALLEE = '.github/workflows/callee.yml';
const withCallee = (callee, uses = `./${CALLEE}`, on) => new Map([
  ['.github/workflows/caller.yml', callerOf(uses, on)], [CALLEE, callee],
]);

test('routing: a pull_request job that only calls a reusable workflow has its callee jobs routed', () => {
  assert.deepEqual(localRunnerRoutingProblems(withCallee(calleeOf(RUNNER_EXPRESSION))), []);
  const [error] = localRunnerRoutingProblems(withCallee(calleeOf('ubuntu-latest')));
  assert.match(error, /callee\.yml#work is called by pull_request job .*caller\.yml#call but its runs-on is not/);
  const nested = withCallee({ on: { workflow_call: null }, jobs: { hop: { uses: './.github/workflows/leaf.yml' } } });
  nested.set('.github/workflows/leaf.yml', calleeOf('ubuntu-latest'));
  assert.match(localRunnerRoutingProblems(nested)[0], /leaf\.yml#work is called by pull_request job .*callee\.yml#hop/);
});

test('routing: a remote or missing callee of a pull_request job cannot be proven routed', () => {
  for (const uses of ['octo/repo/.github/workflows/x.yml@v1', './.github/workflows/absent.yml']) {
    assert.match(localRunnerRoutingProblems(withCallee(calleeOf(RUNNER_EXPRESSION), uses))[0], /which cannot be inspected/);
  }
  assert.deepEqual(localRunnerRoutingProblems(withCallee(calleeOf('ubuntu-latest'), undefined, { push: null })), []);
});

test('routing: the not-pull_request test needs a balanced ${{ }} and single quotes', () => {
  const routed = (cond) => localRunnerRoutingProblems(wf({ a: { 'runs-on': 'ubuntu-latest', if: cond } })).length;
  assert.equal(routed("github.event_name != 'pull_request' }}"), 1);
  assert.equal(routed("${{ github.event_name != 'pull_request'"), 1);
  assert.equal(routed('github.event_name != "pull_request"'), 1);
  assert.equal(routed("  ${{   github.event_name != 'pull_request'   }}  "), 0);
});

test('routing: a macos-latest callee job is admitted, any other hosted callee job is not', () => {
  assert.deepEqual(localRunnerRoutingProblems(withCallee(calleeOf('macos-latest'))), []);
  assert.equal(localRunnerRoutingProblems(withCallee(calleeOf('ubuntu-latest'))).length, 1);
});

test('routing: a self-calling reusable workflow stops at the depth guard instead of overflowing', () => {
  const self = '.github/workflows/self.yml';
  const loop = new Map([[self, { on: { pull_request: null }, jobs: { again: { uses: `./${self}` } } }]]);
  assert.match(localRunnerRoutingProblems(loop)[0], /calls reusable workflows nested deeper than 8/);
  const privilegedLoop = new Map([[self, { on: { push: null }, jobs: { again: { environment: 'x', uses: `./${self}` } } }]]);
  assert.match(privilegedRunnerProblems(self, privilegedLoop.get(self), privilegedLoop).join('\n'),
    /nested deeper than 8/);
});

test('routing: a null job in a callee is skipped, its siblings are still checked', () => {
  const callee = { on: { workflow_call: null }, jobs: { hole: null, work: { 'runs-on': 'ubuntu-latest' } } };
  const errors = localRunnerRoutingProblems(withCallee(callee));
  assert.equal(errors.length, 1);
  assert.match(errors[0], /callee\.yml#work is called by pull_request job/);
});

test('routing: only pull_request is a pull_request job; a pull_request_target job is privileged, not routed', () => {
  assert.deepEqual(localRunnerRoutingProblems(wf({ a: { 'runs-on': 'ubuntu-latest' } }, { pull_request_target: null })), []);
  const [path, id] = [...HOSTED_EXEMPTIONS.keys()][0].split('#');
  const targeted = new Map([[path, { on: { pull_request_target: null }, jobs: { [id]: { 'runs-on': 'ubuntu-latest' } } }]]);
  assert.match(localRunnerRoutingProblems(targeted)[0], /is privileged; remove the stale exemption/);
});

test('routing: callee jobs are not routed as jobs of their own workflow', () => {
  const alone = new Map([[CALLEE, calleeOf('ubuntu-latest')]]);
  assert.deepEqual(localRunnerRoutingProblems(alone), []);
});

test('e2e-backend stays secret-free: no secrets context in the workflow, and it is a listed hosted exemption', () => {
  const path = '.github/workflows/e2e-tests.yml';
  const source = readFileSync(path, 'utf8');
  assert.doesNotMatch(source.replace(/^\s*#.*$/gm, ''), /\bsecrets\b/i);
  assert.ok(HOSTED_EXEMPTIONS.has(`${path}#e2e-backend`));
});
