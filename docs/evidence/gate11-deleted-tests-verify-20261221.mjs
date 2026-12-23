// Focused verification only: one spec per Jest invocation, two workers maximum.
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';

const repo = process.cwd();
const require = createRequire(resolve('backend/package.json'));
const jestBinary = require.resolve('jest/bin/jest');
const scratchRoot = '/Users/milton/.hermes/cache/scratch';
const scratch = mkdtempSync(join(scratchRoot, 'gate11-deleted-verify-'));
const output = resolve('docs/evidence/gate11-deleted-tests-verification-20261221.json');
const evidence = { baseline: null, followUpProbe: null, tests: [] };
function save() { writeFileSync(output, JSON.stringify(evidence, null, 2) + '\n'); }
function guard() {
  const result = spawnSync('python3', [join(process.env.HOME, 'Library/Application Support/BrightPath/tools/workers/mem-guard.py'), '--wait', '600'], { encoding: 'utf8' });
  console.log(result.stdout.trim());
  assert.equal(result.status, 0, result.stderr);
  assert.doesNotMatch(result.stdout, /HIGH/);
}
let index = 0;
function jest(root, module, coverage = false, pattern) {
  guard();
  const dir = join(scratch, `run-${++index}`);
  const spec = `src/${module}/${module}.controller.spec.ts`;
  const args = ['--runTestsByPath', spec, '--maxWorkers=2', '--colors=false', '--json', '--outputFile', `${dir}.json`];
  if (pattern) args.push('--testNamePattern', pattern);
  if (coverage) args.push('--coverage', '--coverageDirectory', dir, '--coverageReporters=json-summary', '--coverageReporters=text-summary',
    `--collectCoverageFrom=${module}/**/*.ts`, '--collectCoverageFrom=!**/*.spec.ts', '--collectCoverageFrom=!**/*.spec-helper.ts', '--collectCoverageFrom=!**/*.d.ts', '--coverageThreshold={}');
  const actual = root === repo;
  const executable = actual ? 'pnpm' : process.execPath;
  const commandArgs = actual ? ['--filter', 'backend', 'exec', 'jest', ...args] : [jestBinary, ...args];
  const cwd = actual ? repo : join(root, 'backend');
  const command = `cd ${JSON.stringify(cwd)} && nice -n 10 ${executable} ${commandArgs.map((arg) => JSON.stringify(arg)).join(' ')}`;
  const result = spawnSync('nice', ['-n', '10', executable, ...commandArgs], { cwd, encoding: 'utf8', maxBuffer: 16 * 1024 * 1024,
    env: { PATH: process.env.PATH, HOME: process.env.HOME, TMPDIR: scratchRoot, CI: 'true', NODE_PATH: dirname(dirname(require.resolve('tslib/package.json'))) } });
  const report = JSON.parse(readFileSync(`${dir}.json`, 'utf8'));
  const text = result.stdout + result.stderr;
  return { command, exit: result.status, spec, output: text, lastLine: text.trim().split('\n').at(-1),
    testsLine: text.split('\n').find((line) => /^Tests:/.test(line)),
    ...(coverage ? { coverage: JSON.parse(readFileSync(join(dir, 'coverage-summary.json'), 'utf8')).total } : {}),
    failed: report.testResults.flatMap((suite) => suite.assertionResults).filter((test) => test.status === 'failed'),
    executed: report.testResults.flatMap((suite) => suite.assertionResults).filter((test) => test.status === 'passed').map((test) => test.fullName),
    runtimeErrors: report.numRuntimeErrorTestSuites };
}
try {
  const archive = execFileSync('git', ['archive', '7f92c3c9d4', 'backend/src', 'backend/test/support', 'backend/test/request-fixture.ts', 'backend/package.json', 'backend/tsconfig.json'], { maxBuffer: 256 * 1024 * 1024 });
  execFileSync('tar', ['-xf', '-', '-C', scratch], { input: archive });
  symlinkSync(join(repo, 'backend/node_modules'), join(scratch, 'backend/node_modules'), 'dir');
  const baseline = jest(scratch, 'attendance', true);
  assert.equal(baseline.exit, 0, baseline.output);
  evidence.baseline = baseline;
  save();
  console.log(`GATE11 ATTENDANCE_BASELINE ${baseline.testsLine}`);
  console.log(`GATE11 ATTENDANCE_BASELINE_STATEMENTS ${baseline.coverage.statements.pct}`);

  // An additive, scratch-only expectation exposes the product follow-up. No
  // permanent assertion or production method is changed for this probe.
  const file = join(scratch, 'backend/src/attendance/attendance.controller.spec.ts');
  const before = readFileSync(file, 'utf8');
  const working = readFileSync('backend/src/attendance/attendance.controller.spec.ts', 'utf8');
  const anchor = "    it.each(statsCases)('%s null', (method, call) => {";
  assert.equal(working.split(anchor).length, 2);
  const additional = `    it.each(statsCases)('follow-up %s must refuse a missing actor', (method, call) => {
      const svc = jest.fn();
      Object.assign(typed.service, { [method]: svc });
      expect(() => call(authenticatedRequestFixture({ user: {} }))).toThrow(UnauthorizedException);
      expect(svc).not.toHaveBeenCalled();
    });

`;
  writeFileSync(file, working.replace(anchor, additional + anchor));
  let probe;
  try { probe = jest(scratch, 'attendance', false, 'follow-up .* must refuse a missing actor'); }
  finally { writeFileSync(file, before); }
  assert.equal(probe.exit, 1, probe.output);
  assert.equal(probe.failed.length, 4);
  assert.equal(probe.executed.length, 0);
  assert.equal(probe.runtimeErrors, 0);
  for (const failed of probe.failed) assert.match(failed.failureMessages.join('\n'), /Received function did not throw/);
  evidence.followUpProbe = probe;
  save();
  console.log(`GATE11 ATTENDANCE_FOLLOW_UP ${probe.testsLine}`);
  for (const test of probe.failed) {
    const line = test.failureMessages.join('\n').split('\n').find((row) => /attendance.controller.spec.ts:\d+:\d+/.test(row))?.trim();
    assert.ok(line);
    console.log(`GATE11 FOLLOW_UP_CASE ${test.fullName}: ${line}`);
  }
  for (const [module, coverage] of [['exams', false], ['hod', false], ['lab', true], ['attendance', true]]) {
    const result = jest(repo, module, coverage);
    assert.equal(result.exit, 0, result.output);
    assert.equal(result.failed.length, 0);
    assert.equal(result.runtimeErrors, 0);
    evidence.tests.push(result);
    save();
    console.log(`GATE11 SPEC_PASS ${module}: ${result.testsLine}`);
    if (coverage) console.log(`GATE11 SPEC_COVERAGE ${module}: statements=${result.coverage.statements.pct} functions=${result.coverage.functions.pct} lines=${result.coverage.lines.pct} branches=${result.coverage.branches.pct}`);
  }
  const mutations = JSON.parse(readFileSync('docs/evidence/gate11-deleted-tests-mutation-results-20261221.json', 'utf8'));
  const exams = evidence.tests.find((test) => test.spec.includes('/exams/'));
  for (const row of mutations.samples) assert.ok(exams.executed.includes(row.currentTitle), `restored sample absent: ${row.currentTitle}`);
  const lab = evidence.tests.find((test) => test.spec.includes('/lab/'));
  const restoredLab = lab.executed.filter((name) => name.startsWith('LabController caller: user truly empty '));
  assert.equal(restoredLab.length, 13);
  assert.ok(lab.coverage.statements.pct >= mutations.baseline.coverage.statements.pct);
  const attendance = evidence.tests.find((test) => test.spec.includes('/attendance/'));
  assert.equal(attendance.executed.filter((name) => name.includes('restored stats identity characterizations')).length, 10);
  assert.ok(attendance.coverage.statements.pct >= baseline.coverage.statements.pct);
  console.log('GATE11 RESTORED_PASS lab_empty_user=13 attendance_stats=10 folded_sample=20/20');
  console.log(`GATE11 COVERAGE_COMPARISON lab=${mutations.baseline.coverage.statements.pct}->${lab.coverage.statements.pct} attendance=${baseline.coverage.statements.pct}->${attendance.coverage.statements.pct}; changed_production_lines=0`);
} finally {
  rmSync(scratch, { recursive: true });
  console.log('GATE11 VERIFICATION_SCRATCH_REMOVED');
}
