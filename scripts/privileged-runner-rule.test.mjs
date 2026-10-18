import assert from 'node:assert/strict';
import test from 'node:test';

import { privilegedRunnerProblems } from './privileged-runner-rule.mjs';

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
