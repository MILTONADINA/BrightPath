#!/usr/bin/env node

import {
  readdirSync,
  realpathSync,
} from 'node:fs';
import { spawnSync } from 'node:child_process';
import { dirname, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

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

    const portalPath = asPortalPath(absolutePath);
    if (!portalPath.startsWith('src/tests/e2e/')) {
      tests.push(portalPath);
    }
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
