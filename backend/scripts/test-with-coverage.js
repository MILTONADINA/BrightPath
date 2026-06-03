#!/usr/bin/env node
/**
 * Wrapper for `npm run test:cov` that runs Jest with coverage and then
 * regenerates `coverage-summary.json` from `coverage-final.json`.
 *
 * Why: Jest's `json-summary` reporter silently drops ~234 of 648
 * instrumented files in this project. The threshold gate is correct, but
 * the summary file is wrong. Rebuilding fixes the file without touching
 * Jest's threshold semantics.
 *
 * The rebuild always runs (even when Jest fails the threshold), so the
 * developer sees the true numbers either way. We propagate Jest's exit
 * code so CI fails when coverage is below threshold.
 */
const { spawnSync } = require('child_process');
const path = require('path');

const args = process.argv.slice(2);
const jestArgs = [
  '--coverage',
  '--testPathIgnorePatterns=\\.integration\\.spec\\.ts$',
  ...args,
];

const jestBin = path.resolve(
  __dirname,
  '..',
  'node_modules',
  'jest',
  'bin',
  'jest.js',
);
const jestResult = spawnSync(process.execPath, [jestBin, ...jestArgs], {
  stdio: 'inherit',
  cwd: path.resolve(__dirname, '..'),
});

const rebuildResult = spawnSync(
  process.execPath,
  [path.resolve(__dirname, 'rebuild-coverage-summary.js')],
  { stdio: 'inherit', cwd: path.resolve(__dirname, '..') },
);

const jestCode = jestResult.status ?? 1;
const rebuildCode = rebuildResult.status ?? 1;

if (jestCode !== 0) process.exit(jestCode);
process.exit(rebuildCode);
