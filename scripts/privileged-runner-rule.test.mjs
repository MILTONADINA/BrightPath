import assert from 'node:assert/strict';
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
