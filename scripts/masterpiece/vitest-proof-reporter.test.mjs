import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync, realpathSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import Reporter from './vitest-proof-reporter.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, '../..');
const fixtureRoot = resolve(here, 'fixtures/vitest-proof');

function capture() {
  let output = '';
  const original = process.stdout.write;
  let reporter;
  try {
    process.stdout.write = chunk => { output += chunk; return true; };
    reporter = new Reporter();
  } finally {
    process.stdout.write = original;
  }
  return { reporter, rows: () => output.trim().split('\n').filter(Boolean).map(line => JSON.parse(line)) };
}

function entities() {
  const module = {
    type: 'module', id: 'module', moduleId: '/reviewed/test.mjs', project: { name: '' },
    state: () => 'passed', errors: () => [],
  };
  const suite = {
    type: 'suite', id: 'suite', parent: module, name: 'outer', fullName: 'outer',
    options: { mode: 'run' }, state: () => 'passed', errors: () => [],
  };
  const leaf = {
    type: 'test', id: 'leaf', module, parent: suite, name: 'selected', fullName: 'outer > selected',
    location: { line: 2, column: 3 }, options: { mode: 'run' },
    result: () => ({ state: 'passed' }),
    diagnostic: () => ({ startTime: 1, retryCount: 0, repeatCount: 0, flaky: false }),
  };
  module.children = { allSuites: () => [suite], allTests: () => [leaf] };
  return { module, suite, leaf };
}

function complete(reporter, module, leaf, reason = 'passed', unhandled = []) {
  reporter.onTestRunStart();
  reporter.onTestModuleStart(module);
  reporter.onTestCaseReady(leaf);
  reporter.onTestCaseResult(leaf);
  reporter.onTestModuleEnd(module);
  reporter.onTestRunEnd([module], unhandled, reason);
}

test('projects native facts and makes optional absence explicit', () => {
  const { reporter, rows } = capture();
  const { module, leaf } = entities();
  complete(reporter, module, leaf);
  assert.equal(rows().length, 1);
  const report = rows()[0];
  assert.deepEqual(report.run, {
    startCount: 1, endCount: 1, reason: 'passed', timeoutObserved: false,
    unhandledErrors: [], protocolErrors: [], consoleLogs: [],
  });
  assert.equal(report.modules[0].suites[0].location, null);
  assert.deepEqual(report.modules[0].tests[0], {
    id: 'leaf', parentId: 'suite', name: 'selected', ancestry: ['outer'], fullName: 'outer > selected',
    location: { line: 2, column: 3 }, state: 'passed', errors: [],
    options: { mode: 'run', fails: null, retry: null, repeats: null },
    diagnostic: { startTime: 1, retryCount: 0, repeatCount: 0, flaky: false },
    lifecycle: { readyCount: 1, resultCount: 1 },
  });
});

test('retains errors, parsed frames, causes, unhandled errors and interruption', () => {
  const { reporter, rows } = capture();
  const { module, leaf } = entities();
  const error = {
    name: 'AssertionError', message: 'sentinel',
    stacks: [{ file: '/reviewed/test.mjs', line: 3, column: 4 }],
    cause: { name: 'Error', message: 'runtime failure' },
  };
  leaf.result = () => ({ state: 'failed', errors: [error] });
  reporter.onProcessTimeout();
  reporter.onUserConsoleLog({ type: 'stderr', content: 'diagnostic' });
  complete(reporter, module, leaf, 'interrupted', [{ name: 'Error', message: 'unhandled' }]);
  const report = rows()[0];
  assert.equal(report.run.reason, 'interrupted');
  assert.equal(report.run.timeoutObserved, true);
  assert.equal(report.run.unhandledErrors[0].name, 'Error');
  assert.deepEqual(report.run.consoleLogs[0], {
    type: 'stderr', content: 'diagnostic', taskId: null, time: null, origin: null,
  });
  assert.deepEqual(report.modules[0].tests[0].errors[0], {
    name: 'AssertionError', message: 'sentinel', stack: null,
    stacks: [{ file: '/reviewed/test.mjs', line: 3, column: 4, method: null }],
    cause: { name: 'Error', message: 'runtime failure', stack: null, stacks: null, cause: null },
  });
});

test('missing diagnostics remain absent and retry configuration is not coerced', () => {
  const { reporter, rows } = capture();
  const { module, leaf } = entities();
  leaf.result = () => ({ state: 'skipped' });
  leaf.diagnostic = () => undefined;
  leaf.options = { mode: 'skip', fails: true, retry: { count: 2, delay: 1 }, repeats: 2 };
  complete(reporter, module, leaf);
  const row = rows()[0].modules[0].tests[0];
  assert.equal(row.diagnostic, null);
  assert.deepEqual(row.options, leaf.options);
  assert.deepEqual(row.lifecycle, { readyCount: 1, resultCount: 1 });
});

for (const kind of ['missing errors', 'cyclic cause', 'cyclic ancestry']) {
  test(`malformed native ${kind} cannot emit a complete passing report`, () => {
    const { reporter, rows } = capture();
    const { module, suite, leaf } = entities();
    if (kind === 'missing errors') leaf.result = () => ({ state: 'failed' });
    if (kind === 'cyclic cause') {
      const error = { name: 'Error' };
      error.cause = error;
      leaf.result = () => ({ state: 'failed', errors: [error] });
    }
    if (kind === 'cyclic ancestry') suite.parent = suite;
    assert.throws(() => complete(reporter, module, leaf), TypeError);
    assert.deepEqual(rows(), []);
  });
}

for (const callback of ['onTestModuleStart', 'onTestModuleEnd', 'onTestCaseReady', 'onTestCaseResult']) {
  test(`out-of-run ${callback} is retained as a protocol error`, () => {
    const { reporter, rows } = capture();
    const { module, leaf } = entities();
    reporter[callback](callback.includes('Module') ? module : leaf);
    complete(reporter, module, leaf);
    assert.ok(rows()[0].run.protocolErrors.includes('ENTITY_EVENT_OUTSIDE_ACTIVE_RUN'));
    assert.ok(rows()[0].run.protocolErrors.includes('DUPLICATE_OR_OUT_OF_ORDER_ENTITY_EVENT'));
  });
}

for (const callback of ['onTestRunStart', 'onTestRunEnd', 'onProcessTimeout', 'onUserConsoleLog',
  'onTestModuleStart', 'onTestModuleEnd', 'onTestCaseReady', 'onTestCaseResult',
  'onTestModuleQueued', 'onTestModuleCollected', 'onTestSuiteReady', 'onTestSuiteResult',
  'onHookStart', 'onHookEnd', 'onTestCaseAnnotate', 'onTestCaseArtifactRecord']) {
  test(`late ${callback} invalidates already emitted output`, () => {
    const { reporter, rows } = capture();
    const { module, leaf } = entities();
    complete(reporter, module, leaf);
    if (callback === 'onTestRunEnd') reporter[callback]([module], [], 'passed');
    else if (callback === 'onUserConsoleLog') reporter[callback]({ type: 'stderr', content: 'late' });
    else reporter[callback](callback.includes('Module') ? module : leaf);
    assert.ok(rows().length > 1);
    assert.ok(rows().some(row => typeof row.invalidation === 'string'));
  });
}

test('observed entities missing from final inventory invalidate output', () => {
  const { reporter, rows } = capture();
  const { module, leaf } = entities();
  module.children.allTests = () => [];
  complete(reporter, module, leaf);
  assert.ok(rows().some(row => row.invalidation === 'LIFECYCLE_ENTITY_MISSING_FROM_INVENTORY'));
});

test('late console invalidation precedes the inventory cap and malformed payload access', () => {
  const { reporter, rows } = capture();
  const { module, leaf } = entities();
  for (let index = 0; index < 10000; index++) reporter.onUserConsoleLog({ content: 'diagnostic' });
  complete(reporter, module, leaf);
  assert.equal(rows().length, 1);
  assert.equal(rows()[0].run.consoleLogs.length, 10000);
  assert.deepEqual(rows()[0].run.protocolErrors, []);
  assert.throws(() => reporter.onUserConsoleLog({ content: 'late' }), RangeError);
  assert.equal(rows().length, 2);
  assert.equal(rows()[1].invalidation, 'CONSOLE_EVENT_AFTER_REPORT');
  const second = capture();
  complete(second.reporter, module, leaf);
  assert.throws(() => second.reporter.onUserConsoleLog(null), TypeError);
  assert.equal(second.rows()[1].invalidation, 'CONSOLE_EVENT_AFTER_REPORT');
});

for (const phase of ['before module start', 'after module end', 'changed module']) {
  test(`test events ${phase} are rejected even with otherwise balanced counts`, () => {
    const { reporter, rows } = capture();
    const { module, leaf } = entities();
    reporter.onTestRunStart();
    if (phase !== 'before module start') reporter.onTestModuleStart(module);
    if (phase === 'after module end') reporter.onTestModuleEnd(module);
    reporter.onTestCaseReady(leaf);
    if (phase === 'changed module') {
      leaf.module = { ...module, id: 'other' };
      reporter.onTestModuleStart(leaf.module);
    }
    reporter.onTestCaseResult(leaf);
    if (phase === 'changed module') leaf.module = module;
    if (phase === 'before module start') reporter.onTestModuleStart(module);
    if (phase !== 'after module end') reporter.onTestModuleEnd(module);
    reporter.onTestRunEnd([module], [], 'passed');
    assert.ok(rows().at(-1).run.protocolErrors.includes(phase === 'changed module'
      ? 'TEST_MODULE_CHANGED' : 'TEST_EVENT_OUTSIDE_ACTIVE_MODULE'));
  });
}

for (const [label, value] of [
  ['infinite inversion', { fails: Infinity }], ['nonfinite retry', { retry: NaN }],
  ['nested infinite retry', { retry: { count: Infinity } }],
  ['custom serialization', { retry: { toJSON: () => null } }],
  ['hidden serialization', { retry: Object.defineProperty({}, 'toJSON', { value: () => null }) }],
  ['prototype serialization', { retry: new Date() }],
]) {
  test(`${label} cannot silently serialize as valid absence`, () => {
    const { reporter, rows } = capture();
    const { module, leaf } = entities();
    Object.assign(leaf.options, value);
    assert.throws(() => complete(reporter, module, leaf), TypeError);
    assert.deepEqual(rows(), []);
  });
}

function native(name, expectedProtocolErrors = []) {
  const run = spawnSync(process.execPath, [
    resolve(root, 'apps/portal/node_modules/vitest/vitest.mjs'), 'run', '--config', 'vitest.config.mjs',
    `--reporter=${resolve(here, 'vitest-proof-reporter.mjs')}`, '--includeTaskLocation',
    `--testNamePattern=^${name}$`,
  ], {
    cwd: fixtureRoot, env: { PATH: '/opt/homebrew/bin:/usr/bin:/bin', LANG: 'C.UTF-8', NO_COLOR: '1', TMPDIR: '/tmp' },
    encoding: 'utf8', timeout: 15000, maxBuffer: 1024 * 1024,
  });
  assert.ifError(run.error);
  assert.equal(run.signal, null);
  assert.equal(run.stderr, '');
  const report = JSON.parse(run.stdout);
  assert.equal(report.modules.length, 1);
  assert.deepEqual(report.run.protocolErrors, expectedProtocolErrors);
  assert.deepEqual(report.modules[0].lifecycle, { startCount: 1, endCount: 1 });
  assert.equal(report.modules[0].file, realpathSync(resolve(fixtureRoot, 'native.fixture.mjs')));
  return { run, report, module: report.modules[0], tests: report.modules[0].tests };
}

test('native nested GREEN keeps exact identity, skipped/empty suites and unstarted diagnostics', () => {
  const { run, report, module, tests } = native('outer inner green');
  assert.equal(run.status, 0);
  assert.equal(report.run.reason, 'passed');
  const selected = tests.filter(row => row.diagnostic !== null);
  assert.equal(selected.length, 1);
  assert.equal(selected[0].fullName, 'outer > inner > green');
  assert.deepEqual(selected[0].location, { line: 3, column: 5 });
  assert.deepEqual(selected[0].ancestry, ['outer', 'inner']);
  assert.equal(module.projectName, '');
  assert.equal(module.suites.find(row => row.name === 'empty skipped suite').state, 'skipped');
  assert.ok(tests.filter(row => row !== selected[0]).every(row => row.state === 'skipped' && row.errors.length === 0));
});

test('native assertion RED retains structured assertion class and exact parsed frame', () => {
  const { run, report, module, tests } = native('outer inner assertion red');
  assert.equal(run.status, 1);
  assert.equal(report.run.reason, 'failed');
  const selected = tests.find(row => row.name === 'assertion red');
  assert.equal(selected.state, 'failed');
  assert.equal(selected.errors[0].name, 'AssertionError');
  assert.ok(selected.errors[0].stacks.some(frame => frame.file === module.file && frame.line === 4));
});

test('native runtime assertion words do not become an assertion error class', () => {
  const { run, tests } = native('outer inner runtime red');
  assert.equal(run.status, 1);
  const selected = tests.find(row => row.name === 'runtime red');
  assert.equal(selected.errors[0].name, 'Error');
  assert.match(selected.errors[0].message, /AssertionError REVIEWED_ASSERTION/);
});

test('native unhandled rejection survives alongside the intended assertion failure', () => {
  const { run, report, tests } = native('outer inner unhandled red');
  assert.equal(run.status, 1);
  assert.equal(tests.find(row => row.name === 'unhandled red').errors[0].name, 'AssertionError');
  assert.equal(report.run.unhandledErrors.length, 1);
  assert.equal(report.run.unhandledErrors[0].name, 'Error');
  assert.equal(report.run.unhandledErrors[0].message, 'UNRELATED_RUNTIME_FAILURE');
});

test('native dynamic skip retains runnable mode even when Vitest erases diagnostics', () => {
  const { run, tests } = native('outer inner dynamic skip');
  assert.equal(run.status, 0);
  const selected = tests.find(row => row.name === 'dynamic skip');
  assert.equal(selected.state, 'skipped');
  assert.equal(selected.diagnostic, null);
  assert.equal(selected.options.mode, 'run');
  assert.ok(tests.filter(row => row !== selected).every(row => row.options.mode === 'skip'));
});

for (const name of ['retry', 'repeat', 'inverted failure']) {
  test(`native ${name} preserves disqualifying options/diagnostics despite exit zero`, () => {
    const { run, tests } = native(`outer inner ${name}`);
    assert.equal(run.status, 0);
    const selected = tests.find(row => row.name === name);
    assert.equal(selected.state, 'passed');
    if (name === 'retry') {
      assert.equal(selected.options.retry, 1);
      assert.equal(selected.diagnostic.retryCount, 1);
      assert.equal(selected.diagnostic.flaky, true);
    } else if (name === 'repeat') {
      assert.equal(selected.options.repeats, 1);
      assert.equal(selected.diagnostic.repeatCount, 1);
    } else assert.equal(selected.options.fails, true);
  });
}

for (const kind of ['setup', 'teardown']) {
  test(`native ${kind} failure retains suite-owned error`, () => {
    const { run, module } = native(`outer ${kind} failure selected`, kind === 'setup'
      ? ['DUPLICATE_OR_OUT_OF_ORDER_ENTITY_EVENT'] : []);
    assert.equal(run.status, 1);
    const suite = module.suites.find(row => row.name === `${kind} failure`);
    assert.equal(suite.state, 'failed');
    assert.equal(suite.errors[0].message, `${kind.toUpperCase()}_FAILURE`);
  });
}

test('native duplicate leaf names remain distinguished by ancestry and declaration', () => {
  const { run, tests } = native('outer inner duplicate leaf');
  assert.equal(run.status, 0);
  const duplicates = tests.filter(row => row.name === 'duplicate leaf');
  assert.equal(duplicates.length, 2);
  assert.equal(duplicates[0].state, 'passed');
  assert.equal(duplicates[1].state, 'skipped');
  assert.notEqual(duplicates[0].fullName, duplicates[1].fullName);
  assert.notDeepEqual(duplicates[0].location, duplicates[1].location);
});

test('native fixture is pinned to expected declaration lines for these regression assertions', () => {
  const lines = readFileSync(resolve(fixtureRoot, 'native.fixture.mjs'), 'utf8').split('\n');
  assert.match(lines[2], /test\('green'/);
  assert.match(lines[3], /expect\(1, 'REVIEWED_ASSERTION'\)/);
});
