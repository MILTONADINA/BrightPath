#!/usr/bin/env node

import { readdir, readFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const advisory = 'GHSA-qwww-vcr4-c8h2';
const repoRoot = resolve(process.argv[2] ?? process.cwd());
const portalRoot = resolve(repoRoot, 'apps/portal');
const MIN_PORTAL_SOURCE_FILES = 2500;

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
