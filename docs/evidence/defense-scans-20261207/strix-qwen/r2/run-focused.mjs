import { spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { delimiter, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const evidence = dirname(fileURLToPath(import.meta.url));
const root = resolve(evidence, '../../../../..');
const backend = resolve(root, 'backend');
const specs = JSON.parse(readFileSync(resolve(evidence, 'focused-specs.json'), 'utf8'));
const args = [
  'jest',
  '--runTestsByPath',
  ...specs,
  '--maxWorkers=3',
  '--json',
  `--outputFile=${resolve(evidence, 'focused-final.json')}`,
];
const command = `EVIDENCE_COMMAND: cwd=backend; npx ${args.join(' ')}`;
console.log(command);
const result = spawnSync('npx', args, {
  cwd: backend,
  env: {
    ...process.env,
    NODE_PATH: [resolve(root, 'node_modules/.pnpm/tslib@2.8.1/node_modules'), process.env.NODE_PATH]
      .filter(Boolean)
      .join(delimiter),
  },
  encoding: 'utf8',
  maxBuffer: 50 * 1024 * 1024,
});
if (result.error) throw result.error;
const report = JSON.parse(readFileSync(resolve(evidence, 'focused-final.json'), 'utf8'));
const summary = `R2_FOCUSED_FINAL: exit=${result.status}; suites_passed=${report.numPassedTestSuites}; suites_failed=${report.numFailedTestSuites}; tests_passed=${report.numPassedTests}; tests_failed=${report.numFailedTests}; tests_pending=${report.numPendingTests}; runtime_error_suites=${report.numRuntimeErrorTestSuites}`;
const log = [command, result.stdout, result.stderr, summary]
  .join('\n')
  .split('\n')
  .map((line) => line.trimEnd())
  .join('\n')
  .trimEnd();
writeFileSync(resolve(evidence, 'focused-final.log'), `${log}\n`);
console.log(summary);
if (
  result.status !== 0 ||
  report.numPassedTests < 433 ||
  report.numFailedTests !== 0 ||
  report.numPendingTests !== 0 ||
  report.numRuntimeErrorTestSuites !== 0
) {
  process.exitCode = 1;
}
