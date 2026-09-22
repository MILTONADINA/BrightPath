import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import Original from './vitest-proof-reporter.mjs';

const source = readFileSync(new URL('./vitest-proof-reporter.mjs', import.meta.url), 'utf8');

function setup(Reporter) {
  let output = '';
  const originalWrite = process.stdout.write;
  let reporter;
  try {
    process.stdout.write = text => { output += text; return true; };
    reporter = new Reporter();
  } finally { process.stdout.write = originalWrite; }
  const module = {
    type: 'module', id: 'm', moduleId: '/reviewed/test.mjs', project: { name: '' },
    state: () => 'passed', errors: () => [],
  };
  const leaf = {
    id: 't', parent: module, module, name: 'selected', fullName: 'selected',
    options: { mode: 'run' }, location: { line: 1, column: 1 },
    result: () => ({ state: 'passed' }),
    diagnostic: () => ({ startTime: 1, retryCount: 0, repeatCount: 0, flaky: false }),
  };
  module.children = { allSuites: () => [], allTests: () => [leaf] };
  const finish = (unhandled = []) => {
    reporter.onTestModuleEnd(module);
    reporter.onTestRunEnd([module], unhandled, 'passed');
  };
  return { reporter, module, leaf, finish, rows: () => output.trim().split('\n').filter(Boolean).map(JSON.parse) };
}

function begin(state) {
  state.reporter.onTestRunStart();
  state.reporter.onTestModuleStart(state.module);
  state.reporter.onTestCaseReady(state.leaf);
  state.reporter.onTestCaseResult(state.leaf);
}

const checks = [
  {
    name: 'lossless serialization',
    needle: 'JSON.stringify(jsonSafe(value))', replacement: 'JSON.stringify(value)',
    check(Reporter) {
      const state = setup(Reporter);
      state.leaf.options.fails = Infinity;
      begin(state);
      assert.throws(() => state.finish(), TypeError);
      assert.deepEqual(state.rows(), []);
    },
  },
  {
    name: 'module interval',
    needle: "if (!module || module.startCount !== 1 || module.endCount !== 0) this.#invalid('TEST_EVENT_OUTSIDE_ACTIVE_MODULE');",
    replacement: 'void module;',
    check(Reporter) {
      const state = setup(Reporter);
      state.reporter.onTestRunStart();
      state.reporter.onTestCaseReady(state.leaf);
      state.reporter.onTestCaseResult(state.leaf);
      state.reporter.onTestModuleStart(state.module);
      state.finish();
      assert.ok(state.rows()[0].run.protocolErrors.includes('TEST_EVENT_OUTSIDE_ACTIVE_MODULE'));
    },
  },
  {
    name: 'late invalidation',
    needle: "if (this.#ends > 0) this.#emit({ reporter: 'brightpath-vitest-proof', invalidation: reason });",
    replacement: 'void reason;',
    check(Reporter) {
      const state = setup(Reporter);
      begin(state);
      state.finish();
      state.reporter.onProcessTimeout();
      assert.equal(state.rows().length, 2);
      assert.equal(state.rows()[1].invalidation, 'TIMEOUT_AFTER_REPORT');
    },
  },
  {
    name: 'auxiliary late callback',
    needle: 'onHookStart() { this.#auxiliaryEvent(); }', replacement: 'onHookStart() {}',
    check(Reporter) {
      const state = setup(Reporter);
      begin(state);
      state.finish();
      state.reporter.onHookStart();
      assert.equal(state.rows().length, 2);
      assert.equal(state.rows()[1].invalidation, 'AUXILIARY_EVENT_OUTSIDE_ACTIVE_RUN');
    },
  },
  {
    name: 'unhandled error projection',
    needle: "unhandledErrors: array(unhandledErrors, 'unhandled errors').map(error => errorRecord(error)),",
    replacement: 'unhandledErrors: [],',
    check(Reporter) {
      const state = setup(Reporter);
      begin(state);
      state.finish([{ name: 'Error', message: 'UNRELATED_RUNTIME_FAILURE' }]);
      assert.equal(state.rows()[0].run.unhandledErrors.length, 1);
      assert.equal(state.rows()[0].run.unhandledErrors[0].message, 'UNRELATED_RUNTIME_FAILURE');
    },
  },
];

for (const { name, needle, replacement, check } of checks) {
  test(`mutation proof: ${name} passes original and detects omitted guard`, async () => {
    assert.equal(source.split(needle).length, 2, 'mutation target must be unique');
    check(Original);
    const mutatedSource = source.replace(needle, replacement);
    const { default: Mutant } = await import(`data:text/javascript;base64,${Buffer.from(mutatedSource).toString('base64')}`);
    assert.throws(() => check(Mutant), assert.AssertionError);
    check(Original);
  });
}
