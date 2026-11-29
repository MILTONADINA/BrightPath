#!/usr/bin/env node

import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { readdir, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const advisory = 'GHSA-qwww-vcr4-c8h2';
const MIN_PORTAL_SOURCE_FILES = 2500;

/**
 * `--selftest` (INV-VERIFY-001): runs this very script against hostile and
 * clean fixture trees and fails unless each is classified as it must be. The
 * gate runs it before the real scan.
 */
function fixture(options) {
  const dir = mkdtempSync(resolve(tmpdir(), 'rsc-exposure-selftest-'));
  const src = resolve(dir, 'apps/portal/src');
  mkdirSync(src, { recursive: true });
  writeFileSync(
    resolve(dir, 'apps/portal/package.json'),
    JSON.stringify({ dependencies: options.dependencies ?? {} }),
  );
  writeFileSync(resolve(dir, 'apps/portal/vite.config.ts'), 'export default {};\n');
  for (let i = 0; i < (options.files ?? MIN_PORTAL_SOURCE_FILES); i += 1) {
    writeFileSync(resolve(src, `f${i}.ts`), 'export const x = 1;\n');
  }
  if (options.line) writeFileSync(resolve(src, 'hostile.ts'), `${options.line}\n`);
  return dir;
}

function runSelftest() {
  const cases = [
    ['a shrunken portal tree fails the floor', { files: 3 }, 1],
    ['an unstable RSC API use fails', { line: 'import { unstable_getRSCStream } from "x";' }, 1],
    ['the internal react-server entry fails', { line: 'import "react-router/react-server";' }, 1],
    ['a react-server-dom import fails', { line: 'import "react-server-dom-webpack";' }, 1],
    ['a react-server-dom dependency fails', { dependencies: { 'react-server-dom-webpack': '1' } }, 1],
    ['a clean full-size tree passes', {}, 0],
  ];
  const failures = [];
  for (const [name, options, expected] of cases) {
    const dir = fixture(options);
    try {
      const result = spawnSync(process.execPath, [fileURLToPath(import.meta.url), dir], { encoding: 'utf8' });
      if (result.status !== expected) failures.push(`${name} (exit ${result.status}, expected ${expected})`);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  }
  if (failures.length > 0) {
    for (const failure of failures) console.error(`rsc-exposure: SELFTEST FAIL ${failure}`);
    process.exit(1);
  }
  console.log(`rsc-exposure: SELFTEST PASS ${cases.length} hostile and clean fixtures classified`);
  process.exit(0);
}

if (process.argv.includes('--selftest')) runSelftest();

const repoRoot = resolve(process.argv[2] ?? process.cwd());
const portalRoot = resolve(repoRoot, 'apps/portal');

const affectedPatterns = [
  {
    label: 'React Router unstable RSC API',
    pattern:
      /\bunstable_(?:createCallServer|getRSCStream|matchRSCServerRequest|routeRSCServerRequest|RSC[A-Za-z0-9_]*)\b/,
  },
  {
    label: 'React Router internal React Server entry point',
    pattern: /react-router\/(?:internal\/react-server-client|react-server)/,
  },
  {
    label: 'React Server Components runtime',
    pattern: /react-server-dom-[a-z0-9-]+/,
  },
];

async function sourceFiles(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  const files = [];

  for (const entry of entries) {
    if (['coverage', 'dist', 'node_modules', 'playwright-report', 'test-results'].includes(entry.name)) {
      continue;
    }

    const path = resolve(directory, entry.name);
    if (entry.isDirectory()) {
      files.push(...(await sourceFiles(path)));
    } else if (/\.(?:[cm]?[jt]sx?|json)$/.test(entry.name)) {
      files.push(path);
    }
  }

  return files;
}

const manifestPath = resolve(portalRoot, 'package.json');
const manifest = JSON.parse(await readFile(manifestPath, 'utf8'));
const dependencyGroups = [
  manifest.dependencies ?? {},
  manifest.devDependencies ?? {},
  manifest.optionalDependencies ?? {},
];
const violations = [];
const portalSourceFiles = await sourceFiles(resolve(portalRoot, 'src'));

if (portalSourceFiles.length < MIN_PORTAL_SOURCE_FILES) {
  console.error(
    `FAIL: ${advisory} applicability guard scanned only ${portalSourceFiles.length} ` +
      `portal source files (floor ${MIN_PORTAL_SOURCE_FILES}); an empty or shrunken ` +
      'tree cannot prove the affected APIs are absent.',
  );
  process.exit(1);
}

for (const dependencies of dependencyGroups) {
  for (const dependency of Object.keys(dependencies)) {
    if (dependency.startsWith('react-server-dom-')) {
      violations.push(`${manifestPath}: RSC runtime dependency ${dependency}`);
    }
  }
}

for (const path of [resolve(portalRoot, 'vite.config.ts'), ...portalSourceFiles]) {
  const source = await readFile(path, 'utf8');
  const lines = source.split('\n');

  for (const { label, pattern } of affectedPatterns) {
    const lineIndex = lines.findIndex((line) => pattern.test(line));
    if (lineIndex >= 0) {
      violations.push(`${path}:${lineIndex + 1}: ${label}`);
    }
  }
}

if (violations.length > 0) {
  console.error(`FAIL: ${advisory} is no longer non-applicable; remove the audit exception:`);
  for (const violation of violations) console.error(`  ${violation}`);
  process.exit(1);
}

console.log(
  `PASS: ${advisory} applicability guard found no React Router RSC APIs or runtime dependencies ` +
    `(${portalSourceFiles.length} source files scanned)`,
);
