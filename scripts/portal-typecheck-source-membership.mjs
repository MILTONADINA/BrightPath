#!/usr/bin/env node
/** Exact portal source-membership guard for `tsc --listFilesOnly`. */
import { lstatSync, readFileSync, readdirSync, realpathSync } from 'node:fs';
import { dirname, isAbsolute, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const SCRIPT_DIR = dirname(fileURLToPath(import.meta.url));
export const REPO_ROOT = resolve(SCRIPT_DIR, '..');

/**
 * These are the only tracked src TypeScript files intentionally absent from
 * tsconfig.app.json's program. Every exception must exist and remain absent;
 * once it compiles in the app project, the stale exception fails the gate.
 */
export const REVIEWED_SOURCE_EXCEPTIONS = new Map([
  [
    'apps/portal/src/tests/webhooks/stripe-webhook.test.ts',
    'compiled with zero errors by tsconfig.stripe-webhook.json',
  ],
  [
    'apps/portal/src/integrations/supabase/client.ts',
    'generated (never hand-edited); compiled with zero errors by tsconfig.supabase-client.json, a noEmit program, because the composite app project cannot serialize its inferred declaration type (TS7056)',
  ],
]);

function portablePath(value) {
  return value.replaceAll('\\', '/');
}

function walkTypeScriptFiles(directory, repoRoot, files) {
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const absolute = join(directory, entry.name);
    if (entry.isSymbolicLink()) {
      throw new Error(
        `portal source inventory contains a forbidden symlink: ${portablePath(relative(repoRoot, absolute))}`,
      );
    } else if (entry.isDirectory()) {
      walkTypeScriptFiles(absolute, repoRoot, files);
    } else if (entry.isFile() && /\.(?:[cm]?ts|tsx)$/.test(entry.name)) {
      files.add(portablePath(relative(repoRoot, absolute)));
    }
  }
}

function portalE2eInventoryRoot(repoRoot) {
  const files = new Set();
  const e2eRoot = resolve(repoRoot, 'apps/portal/e2e');
  if (lstatSync(e2eRoot).isSymbolicLink()) {
    throw new Error('portal E2E inventory root must not be a symlink');
  }
  walkTypeScriptFiles(e2eRoot, repoRoot, files);
  const playwright = resolve(repoRoot, 'apps/portal/playwright.config.ts');
  if (lstatSync(playwright).isSymbolicLink()) {
    throw new Error('portal Playwright config must not be a symlink');
  }
  files.add(portablePath(relative(repoRoot, playwright)));
  return files;
}

export function portalE2eInventory(repoRoot = REPO_ROOT) {
  return portalE2eInventoryRoot(repoRoot);
}

export function portalSourceInventory(repoRoot = REPO_ROOT) {
  const files = new Set();
  const sourceRoot = resolve(repoRoot, 'apps/portal/src');
  if (lstatSync(sourceRoot).isSymbolicLink()) {
    throw new Error('portal source inventory root must not be a symlink');
  }
  walkTypeScriptFiles(sourceRoot, repoRoot, files);
  return files;
}

function normalizeListedPath(rawPath, repoRoot) {
  let absolute;
  if (isAbsolute(rawPath)) {
    absolute = resolve(rawPath);
  } else if (portablePath(rawPath).startsWith('apps/portal/')) {
    absolute = resolve(repoRoot, rawPath);
  } else {
    absolute = resolve(repoRoot, 'apps/portal', rawPath);
  }
  return portablePath(relative(repoRoot, absolute));
}

export function compiledPortalSources(listFilesOutput, repoRoot = REPO_ROOT) {
  const files = new Set();
  for (const rawLine of listFilesOutput.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!/\.(?:[cm]?ts|tsx)$/.test(line)) continue;
    const normalized = normalizeListedPath(line, repoRoot);
    if (normalized.startsWith('apps/portal/src/')) files.add(normalized);
  }
  return files;
}

export function compiledPortalE2eSources(listFilesOutput, repoRoot = REPO_ROOT) {
  const files = new Set();
  for (const rawLine of listFilesOutput.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!/\.(?:[cm]?ts|tsx)$/.test(line)) continue;
    const normalized = normalizeListedPath(line, repoRoot);
    if (
      normalized.startsWith('apps/portal/e2e/') ||
      normalized === 'apps/portal/playwright.config.ts'
    ) files.add(normalized);
  }
  return files;
}

export function verifyPortalE2eMembership({
  listFilesOutput,
  repoRoot = REPO_ROOT,
}) {
  const inventory = portalE2eInventory(repoRoot);
  const compiled = compiledPortalE2eSources(listFilesOutput, repoRoot);
  const missing = [...inventory].filter((file) => !compiled.has(file)).sort();
  const unexpected = [...compiled].filter((file) => !inventory.has(file)).sort();
  return {
    ok: missing.length === 0 && unexpected.length === 0,
    inventoryCount: inventory.size,
    compiledCount: compiled.size,
    missing,
    unexpected,
  };
}

export function verifyPortalSourceMembership({
  listFilesOutput,
  repoRoot = REPO_ROOT,
  exceptions = REVIEWED_SOURCE_EXCEPTIONS,
}) {
  const inventory = portalSourceInventory(repoRoot);
  const compiled = compiledPortalSources(listFilesOutput, repoRoot);
  const staleMissingExceptions = [];
  const staleCompiledExceptions = [];
  for (const exception of exceptions.keys()) {
    if (!inventory.has(exception)) staleMissingExceptions.push(exception);
    if (compiled.has(exception)) staleCompiledExceptions.push(exception);
  }

  const expected = new Set(
    [...inventory].filter((file) => !exceptions.has(file)),
  );
  const missing = [...expected].filter((file) => !compiled.has(file)).sort();
  const unexpected = [...compiled].filter((file) => !expected.has(file) && !exceptions.has(file)).sort();
  const ok =
    missing.length === 0 &&
    unexpected.length === 0 &&
    staleMissingExceptions.length === 0 &&
    staleCompiledExceptions.length === 0;
  return {
    ok,
    inventoryCount: inventory.size,
    expectedCount: expected.size,
    compiledCount: compiled.size,
    missing,
    unexpected,
    staleMissingExceptions,
    staleCompiledExceptions,
  };
}

function main() {
  if (!['check', 'check-e2e'].includes(process.argv[2])) {
    throw new Error("expected mode 'check' or 'check-e2e'");
  }
  // Buffer read, then decode: see scripts/stdin-read-encoding.test.mjs.
  const listFilesOutput = readFileSync(0).toString('utf8');
  if (process.argv[2] === 'check-e2e') {
    const result = verifyPortalE2eMembership({ listFilesOutput });
    if (!result.ok) {
      const details = [];
      if (result.missing.length) {
        details.push(
          `omitted ${result.missing.length} eligible E2E/config file(s):`,
          ...result.missing.slice(0, 12),
        );
      }
      if (result.unexpected.length) {
        details.push(
          `listed ${result.unexpected.length} non-inventory E2E/config file(s):`,
          ...result.unexpected.slice(0, 12),
        );
      }
      throw new Error(
        `portal E2E membership is ${result.compiledCount}/${result.inventoryCount} expected\n${details.join('\n')}`,
      );
    }
    process.stdout.write(
      `portal E2E typecheck surface: ${result.compiledCount}/${result.inventoryCount} exact files, 0 errors\n`,
    );
    return;
  }
  const result = verifyPortalSourceMembership({ listFilesOutput });
  if (!result.ok) {
    const details = [];
    if (result.missing.length) {
      details.push(
        `omitted ${result.missing.length} eligible source file(s):`,
        ...result.missing.slice(0, 12),
      );
    }
    if (result.unexpected.length) {
      details.push(
        `listed ${result.unexpected.length} non-inventory source file(s):`,
        ...result.unexpected.slice(0, 12),
      );
    }
    if (result.staleMissingExceptions.length) {
      details.push('reviewed exceptions no longer exist:', ...result.staleMissingExceptions);
    }
    if (result.staleCompiledExceptions.length) {
      details.push('reviewed exceptions now compile and must be removed:', ...result.staleCompiledExceptions);
    }
    throw new Error(
      `portal source membership is ${result.compiledCount}/${result.expectedCount} expected ` +
        `(${result.inventoryCount} eligible including reviewed exceptions)\n${details.join('\n')}`,
    );
  }
  process.stdout.write(
    `portal source membership: ${result.compiledCount}/${result.inventoryCount} eligible files ` +
      `(${REVIEWED_SOURCE_EXCEPTIONS.size} reviewed exceptions)\n`,
  );
}

if (
  process.argv[1] &&
  realpathSync(resolve(process.argv[1])) === realpathSync(fileURLToPath(import.meta.url))
) {
  try {
    main();
  } catch (error) {
    console.error(`FAIL: ${error instanceof Error ? error.message : String(error)}`);
    process.exitCode = 1;
  }
}
