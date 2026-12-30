#!/usr/bin/env node

import {
  chmodSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { dirname, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * `--selftest` (INV-VERIFY-001): runs this script against throwaway portal
 * trees whose stand-in Vitest binary lists a chosen set of files, and fails
 * unless each hostile discovery is rejected and the faithful one accepted.
 */
function runSelftest() {
  const self = fileURLToPath(import.meta.url);
  const tests = ['src/a.test.ts', 'src/tests/b.test.tsx'];
  const cases = [
    ['a discovery that lists every test passes', tests, 'list', 0],
    ['a discovery missing a test fails', tests.slice(1), 'list', 1],
    ['a discovery listing an unexpected file fails', [...tests, 'src/ghost.test.ts'], 'list', 1],
    ['an empty test inventory fails', [], 'list', 1],
    ['a Vitest that exits non-zero fails', tests, 'exit', 1],
    ['a Vitest that prints no JSON fails', tests, 'text', 1],
  ];
  const failures = [];
  for (const [name, listed, mode, want] of cases) {
    const dir = realpathSync(mkdtempSync(resolve(tmpdir(), 'vitest-discovery-selftest-')));
    try {
      const portal = resolve(dir, 'apps/portal');
      mkdirSync(resolve(portal, 'src/tests'), { recursive: true });
      mkdirSync(resolve(portal, 'node_modules/.bin'), { recursive: true });
      const onDisk = name.startsWith('an empty') ? [] : tests;
      for (const file of onDisk) writeFileSync(resolve(portal, file), '');
      const json = JSON.stringify(listed.map((file) => resolve(portal, file)));
      const body = { list: `echo '${json}'`, exit: 'exit 3', text: 'echo not-json' }[mode];
      const binary = resolve(portal, 'node_modules/.bin/vitest');
      writeFileSync(binary, `#!/bin/sh\n${body}\n`);
      chmodSync(binary, 0o755);
      const result = spawnSync(process.execPath, [self, dir], { encoding: 'utf8' });
      if (result.status !== want) failures.push(`${name} (exit ${result.status}, expected ${want})`);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  }
  if (failures.length > 0) {
    for (const failure of failures) console.error(`vitest-discovery: SELFTEST FAIL ${failure}`);
    process.exit(1);
  }
  console.log(`vitest-discovery: SELFTEST PASS ${cases.length} hostile and clean discoveries classified`);
  process.exit(0);
}

if (process.argv[2] === '--selftest') runSelftest();

const scriptDirectory = dirname(fileURLToPath(import.meta.url));
const repoRoot = realpathSync(resolve(process.argv[2] ?? scriptDirectory, process.argv[2] ? '.' : '..'));
const portalRoot = resolve(repoRoot, 'apps/portal');
const sourceRoot = resolve(portalRoot, 'src');
const vitestBinary = resolve(portalRoot, 'node_modules/.bin/vitest');

function asPortalPath(absolutePath) {
  return relative(portalRoot, absolutePath).split(sep).join('/');
}

function collectExpectedTests(directory) {
  const tests = [];

  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const absolutePath = resolve(directory, entry.name);
    if (entry.isDirectory()) {
      tests.push(...collectExpectedTests(absolutePath));
      continue;
    }

    if (!entry.isFile() || !/\.test\.tsx?$/.test(entry.name)) {
      continue;
    }

    tests.push(asPortalPath(absolutePath));
  }

  return tests;
}

const result = spawnSync(
  vitestBinary,
  ['list', '--filesOnly', '--json'],
  {
    cwd: portalRoot,
    encoding: 'utf8',
    env: { ...process.env, CI: 'true' },
  },
);

if (result.error) {
  console.error(`FAIL: could not run Vitest discovery: ${result.error.message}`);
  process.exit(1);
}
if (result.status !== 0) {
  console.error(`FAIL: Vitest discovery exited ${result.status}`);
  process.stderr.write(result.stderr);
  process.stdout.write(result.stdout);
  process.exit(1);
}

let listed;
try {
  listed = JSON.parse(result.stdout);
} catch (error) {
  console.error(`FAIL: Vitest discovery did not return JSON: ${error.message}`);
  process.stdout.write(result.stdout);
  process.exit(1);
}

const expected = collectExpectedTests(sourceRoot).sort();
const discovered = listed
  .map((item) => (typeof item === 'string' ? item : item.file))
  .filter(Boolean)
  .map((path) => asPortalPath(path))
  .sort();

const expectedSet = new Set(expected);
const discoveredSet = new Set(discovered);
const missing = expected.filter((path) => !discoveredSet.has(path));
const unexpected = discovered.filter((path) => !expectedSet.has(path));

if (expected.length === 0) {
  console.error('FAIL: portal source inventory contains no Vitest test files');
  process.exit(1);
}
if (missing.length || unexpected.length) {
  console.error('FAIL: Vitest discovery does not match the portal test inventory');
  for (const path of missing) {
    console.error(`  missing: ${path}`);
  }
  for (const path of unexpected) {
    console.error(`  unexpected: ${path}`);
  }
  process.exit(1);
}

const colocated = expected.filter((path) => !path.startsWith('src/tests/')).length;
console.log(
  `PASS: Vitest discovers all ${expected.length} portal tests `
    + `(${colocated} colocated outside src/tests)`,
);
