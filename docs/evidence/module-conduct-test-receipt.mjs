// Reproducible receipt from real single-spec Jest logs; refuses incomplete/red data.
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
const [baseDir, headDir] = process.argv.slice(2);
if (!baseDir || !headDir) throw new Error('usage: module-conduct-test-receipt.mjs <base-coverage-dir> <head-coverage-dir>');
const perSpec = [], summaries = {};
for (const [phase, dir] of [['base', baseDir], ['head', headDir]]) {
  const summary = JSON.parse(readFileSync(join(dir, 'summary.json'), 'utf8'));
  assert.equal(summary.failed, 0);
  assert.ok(summary.files.length > 0, `${phase}: empty spec selector`);
  assert.equal(new Set(summary.files).size, summary.files.length, `${phase}: duplicate spec paths`);
  summaries[phase] = summary.summary;
  for (const [index, path] of summary.files.entries()) {
    const output = readFileSync(join(dir, `${index}.log`), 'utf8');
    assert.match(output, /^Test Suites: 1 passed, 1 total$/m, `${phase} ${path}`);
    assert.doesNotMatch(output, /^Tests:.*failed/m, `${phase} ${path}`);
    const args = ['nice', '-n', '10', 'pnpm', '--filter', 'backend', 'exec', 'jest', path.replace(/^backend\//, ''), '--maxWorkers=2',
      '--coverage', `--coverageDirectory=${join(dir, String(index))}`, '--coverageReporters=json', '--coverageReporters=text-summary',
      '--collectCoverageFrom=disciplinary/**/*.ts', '--collectCoverageFrom=!**/*.spec.ts', '--collectCoverageFrom=!**/*.spec-helper.ts',
      '--collectCoverageFrom=!**/*.d.ts', '--collectCoverageFrom=!**/*.repo-contract.test.ts', '--coverageThreshold={}'];
    if (path.endsWith('.repo-contract.test.ts')) args.push('--testRegex=.*\\.repo-contract\\.test\\.ts$');
    perSpec.push({ phase, command: args.map((arg) => JSON.stringify(arg)).join(' '), last_line: output.trimEnd().split('\n').at(-1),
      result_lines: output.split('\n').filter((line) => /^(Test Suites:|Tests:|Ran all test suites)/.test(line)) });
  }
}
writeFileSync('docs/evidence/module-conduct-test-results.json', JSON.stringify({
  environment: { NODE_PATH: join(process.cwd(), 'node_modules/.pnpm/tslib@2.8.1/node_modules') }, summaries, per_spec: perSpec,
}, null, 2) + '\n');
console.log(`CONDUCT TEST RECEIPT: base=${perSpec.filter((r) => r.phase === 'base').length} specs; head=${perSpec.filter((r) => r.phase === 'head').length} specs; failed=0`);
