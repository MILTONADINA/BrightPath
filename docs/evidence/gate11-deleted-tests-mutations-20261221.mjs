// Disposable, local-only wrong-return checks for the first twenty reviewed folds.
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { inventory } from './gate11-deleted-tests-audit-20261221.mjs';

const repo = process.cwd();
const require = createRequire(resolve('backend/package.json'));
const ts = require('typescript');
const jestBinary = require.resolve('jest/bin/jest');
const escape = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const methodFiles = {
  createSession: 'exams-sessions.controller.ts',
  findAllSessions: 'exams-sessions.controller.ts',
  findOneSession: 'exams-sessions.controller.ts',
  updateSession: 'exams-sessions.controller.ts',
  getStatistics: 'exams-sessions.controller.ts',
  createTimetableEntry: 'exams.controller.ts',
  getTimetable: 'exams.controller.ts',
  getSeating: 'exams.controller.ts',
  getStudentSeating: 'exams.controller.ts',
  assignInvigilator: 'exams-operations.controller.ts',
};
function validate(result, expectedNames) {
  assert.equal(result.exit, 1, result.output);
  const failed = result.report.testResults.flatMap((suite) => suite.assertionResults).filter((test) => test.status === 'failed');
  assert.deepEqual(failed.map((test) => test.fullName).sort(), [...expectedNames].sort());
  assert.equal(result.report.numFailedTests, expectedNames.length);
  assert.equal(result.report.numPassedTests, 0);
  assert.equal(result.report.numRuntimeErrorTestSuites, 0);
  for (const test of failed) assert.match(test.failureMessages.join('\n'), /expect\(.*\)\.(?:toBeInstanceOf|toThrow)/);
  return failed;
}
if (process.argv.includes('--selftest')) {
  const name = 'a selected folded row';
  const report = { numFailedTests: 1, numPassedTests: 0, numRuntimeErrorTestSuites: 0,
    testResults: [{ assertionResults: [{ fullName: name, status: 'failed', failureMessages: ['expect(received).toBeInstanceOf(expected)'] }] }] };
  validate({ exit: 1, output: '', report }, [name]);
  assert.throws(() => validate({ exit: 0, output: '', report }, [name]));
  assert.throws(() => validate({ exit: 1, output: '', report }, ['wrong selected row']));
  assert.throws(() => validate({ exit: 1, output: '', report: { ...report, numRuntimeErrorTestSuites: 1 } }, [name]));
  console.log('GATE11 FOLDED_MUTATION_SELFTEST PASS: expected named assertion failures admitted; wrong exit/name and runtime errors refused');
  process.exit(0);
}
const output = resolve(process.argv[2] || '');
assert.ok(output.startsWith(join(repo, 'docs/evidence/gate11-deleted-tests-')) && output.endsWith('.json'));
assert.ok(process.env.TMPDIR?.startsWith('/Users/milton/.hermes/cache/scratch'));
assert.ok(jestBinary.startsWith(join(repo, 'node_modules') + '/'));
const scratch = mkdtempSync(join(process.env.TMPDIR, 'gate11-deleted-'));
const evidence = { rule: 'First twenty FOLDED declarations in the first reviewed file (descending declaration loss), ordered by original source line; exclude construction-only declaration.', samples: [], extra: [], baseline: null };
function save() { writeFileSync(output, JSON.stringify(evidence, null, 2) + '\n'); }
function guard() {
  const result = spawnSync('python3', [join(process.env.HOME, 'Library/Application Support/BrightPath/tools/workers/mem-guard.py'), '--wait', '600'], { encoding: 'utf8' });
  console.log(result.stdout.trim());
  assert.equal(result.status, 0, result.stderr);
  assert.doesNotMatch(result.stdout, /HIGH/);
}
let runNumber = 0;
function jest(spec, pattern, coverage = false) {
  guard();
  const resultFile = join(scratch, `jest-${++runNumber}.json`);
  const args = [jestBinary, '--runTestsByPath', spec, '--maxWorkers=2', '--colors=false', '--json', '--outputFile', resultFile];
  if (pattern) args.push('--testNamePattern', pattern);
  if (coverage) args.push('--coverage', '--coverageDirectory', join(scratch, 'cov-base'), '--coverageReporters=json-summary', '--coverageReporters=text-summary',
    '--collectCoverageFrom=lab/**/*.ts', '--collectCoverageFrom=!**/*.spec.ts', '--collectCoverageFrom=!**/*.spec-helper.ts', '--collectCoverageFrom=!**/*.d.ts', '--coverageThreshold={}');
  const command = `nice -n 10 ${process.execPath} ${args.map((arg) => JSON.stringify(arg)).join(' ')}`;
  const child = spawnSync('nice', ['-n', '10', process.execPath, ...args], { cwd: join(scratch, 'backend'), encoding: 'utf8', maxBuffer: 16 * 1024 * 1024,
    env: { PATH: process.env.PATH, HOME: process.env.HOME, TMPDIR: process.env.TMPDIR, NODE_PATH: dirname(dirname(require.resolve('tslib/package.json'))) } });
  const output = child.stdout + child.stderr;
  const report = JSON.parse(readFileSync(resultFile, 'utf8'));
  return { command, exit: child.status, output, report, lastLine: output.trim().split('\n').at(-1), testsLine: output.split('\n').find((line) => /^Tests:/.test(line)) };
}
function mutate(file, method, run) {
  const original = readFileSync(file, 'utf8');
  const sf = ts.createSourceFile(file, original, ts.ScriptTarget.Latest, true);
  const matches = [];
  function visit(node) {
    if (ts.isMethodDeclaration(node) && node.name.getText(sf) === method) matches.push(node);
    ts.forEachChild(node, visit);
  }
  visit(sf);
  assert.equal(matches.length, 1, `unique method required: ${file}::${method}`);
  const body = matches[0].body;
  assert.ok(body);
  const replacement = 'return { wrong: true };';
  writeFileSync(file, original.slice(0, body.getStart(sf)) + `{ ${replacement} }` + original.slice(body.end));
  try { return { ...run(), source: file.slice(scratch.length + 1), method, replacement }; }
  finally { writeFileSync(file, original); assert.equal(readFileSync(file, 'utf8'), original); }
}
try {
  const archive = execFileSync('git', ['archive', '7f92c3c9d4', 'backend/src', 'backend/test/support', 'backend/test/request-fixture.ts', 'backend/package.json', 'backend/tsconfig.json'], { maxBuffer: 256 * 1024 * 1024 });
  execFileSync('tar', ['-xf', '-', '-C', scratch], { input: archive });
  symlinkSync(join(repo, 'backend/node_modules'), join(scratch, 'backend/node_modules'), 'dir');
  const first = inventory()[0];
  const selected = first.gone.filter((row) => row.calls.length > 0).slice(0, 20);
  assert.equal(selected.length, 20);
  const groups = Map.groupBy(selected, (row) => row.title.split(' ')[0]);
  for (const [method, oldRows] of groups) {
    assert.ok(methodFiles[method]);
    const names = oldRows.map((old) => `ExamsController missing / falsy / empty identity is refused before any service call ${method} — ${old.title.split(' — ')[1]} → ForbiddenException, nothing reached`);
    const result = mutate(join(scratch, 'backend/src/exams', methodFiles[method]), method, () => jest('src/exams/exams.controller.spec.ts', `^(?:${names.map(escape).join('|')})$`));
    const failed = validate(result, names);
    console.log(`GATE11 FOLDED_MUTATION ${method}: ${result.testsLine}`);
    for (const [index, old] of oldRows.entries()) {
      const failure = failed.find((row) => row.fullName === names[index]);
      const failingLine = failure.failureMessages.join('\n').split('\n').find((line) => /exams.controller.spec.ts:\d+:\d+/.test(line))?.trim();
      assert.ok(failingLine);
      evidence.samples.push({ oldTitle: old.title, oldLine: old.line, currentTitle: names[index], failingLine, ...result, report: undefined });
      console.log(`GATE11 FOLDED_ROW old_line=${old.line} ${old.title}: ${failingLine}`);
    }
    save();
  }
  // This is the original spec, once, for the identical focused coverage selector.
  const baseline = jest('src/lab/lab.controller.spec.ts', undefined, true);
  assert.equal(baseline.exit, 0, baseline.output);
  baseline.coverage = JSON.parse(readFileSync(join(scratch, 'cov-base/coverage-summary.json'), 'utf8')).total;
  delete baseline.report;
  evidence.baseline = baseline;
  console.log(`GATE11 LAB_BASELINE ${baseline.testsLine}`);
  console.log(`GATE11 LAB_BASELINE_STATEMENTS ${baseline.coverage.statements.pct}`);
  // Check one restored empty-user row without changing an assertion.
  writeFileSync(join(scratch, 'backend/src/lab/lab.controller.spec.ts'), readFileSync('backend/src/lab/lab.controller.spec.ts', 'utf8'));
  const name = 'LabController caller: user truly empty createEquipment is refused with 403 Tenant context required and never reaches the service';
  const restoredMutation = mutate(join(scratch, 'backend/src/lab/lab.controller.ts'), 'createEquipment', () => jest('src/lab/lab.controller.spec.ts', `^${escape(name)}$`));
  validate(restoredMutation, [name]);
  delete restoredMutation.report;
  evidence.extra.push(restoredMutation);
  console.log(`GATE11 RESTORED_ROW_MUTATION createEquipment: ${restoredMutation.testsLine}`);
  save();
  console.log(`GATE11 FOLDED_SAMPLE held=${evidence.samples.length}/20; wrong-return mutations only; original production bytes restored`);
} finally {
  rmSync(scratch, { recursive: true });
  console.log('GATE11 OWNED_SCRATCH_REMOVED');
}
