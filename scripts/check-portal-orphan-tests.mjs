#!/usr/bin/env node
/**
 * Every portal test suite must touch the product.
 *
 * WHY. 31 suites under apps/portal/src/tests imported nothing but vitest and
 * asserted on values they had just written inside the test body:
 *
 *   // src/tests/lib/input-sanitization.test.ts (deleted 2026-08-20)
 *   const sanitizeHTML = (input: string) => input.replace(/</g, '&lt;') …
 *   expect(sanitizeHTML('<script>')).toBe('&lt;script&gt;')
 *
 * The real `@/lib/input-sanitization` — the one SecureForm, useFileUpload and
 * the bulk-import wizard call — was never imported, so replacing its body with
 * `return html` and stripping XSS neutralisation from every upload path could
 * not turn the suite red. 411 such tests reported green while covering nothing.
 *
 * Neither existing ratchet could see this shape: portal-vacuous-test-ratchet
 * looks for missing/tautological assertions (these files have real ones, just
 * about the wrong object), and check-portal-self-mocks needs a `vi.mock` (these
 * files have none).
 *
 * THE RULE. A test file must either
 *   (a) reference first-party code — a static/dynamic import, vi.mock or
 *       require of `@/…`, a relative app path, or `@brightpath/…`; or
 *   (b) read repository artifacts from disk (node:fs) — the honest shape for a
 *       suite whose subject is DDL, a Playwright spec, a locale catalog or
 *       package metadata rather than a module.
 * Anything else asserts only about itself.
 *
 * Usage:
 *   node scripts/check-portal-orphan-tests.mjs [dir]
 *   node scripts/check-portal-orphan-tests.mjs --selftest
 */
import {
  readFileSync,
  readdirSync,
  existsSync,
  statSync,
  mkdtempSync,
  mkdirSync,
  writeFileSync,
  rmSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, sep, resolve } from 'node:path';
import { findMockCalls, resolveFirstParty } from './check-portal-self-mocks.mjs';

/**
 * Every specifier the file references, however it references it.
 *
 * A RELATIVE specifier is not automatically product code: `import { axe } from
 * './axe-helper'` points at test-only plumbing that lives beside the suite. So
 * relative paths are RESOLVED and accepted only when the resolved file lies
 * outside the test tree. Alias (`@/…`) and workspace (`@brightpath/…`)
 * specifiers are first-party by construction.
 */
const SPECIFIER = new RegExp(
  String.raw`(?:\bfrom\s*|\bimport\s*\(\s*|\bimport\s+|\brequire\s*\(\s*)['"]([^'"]+)['"]`,
  'g',
);

/**
 * An `import … from '…'` statement, with its CLAUSE captured.
 *
 * A specifier alone does not prove the file references running product code.
 * `import { type PaymentInitiateRequest } from '@/lib/payments/types'` is
 * ERASED by the TypeScript transform — the emitted test executes zero product
 * bytes — yet matching on specifier text alone certified such a suite as
 * "imports product code". The live instance was
 * src/tests/lib/payments/types.test.ts, whose target module is five
 * `export interface` declarations with no runtime surface whatsoever.
 *
 * `import(...)` and `require(...)` stay runtime references and are matched by
 * SPECIFIER above; so does a bare side-effect `import '…'`, which has no clause
 * to erase. A wholesale `vi.mock(...)` is deliberately not product evidence.
 */
const IMPORT_FROM = /\bimport\s+([^'"]*?)\s*\bfrom\s*['"]([^'"]+)['"]/g;

/** True when the whole clause disappears at runtime. */
export function isTypeOnlyClause(clause) {
  const c = clause.trim();
  // `import type X from …` / `import type { X } from …`
  if (/^type\b/.test(c)) return true;
  const named = c.match(/^\{([\s\S]*)\}$/);
  if (!named) return false; // default or namespace import: a runtime binding
  const bindings = named[1]
    .split(',')
    .map((b) => b.trim())
    .filter(Boolean);
  // `import {} from '…'` is a side-effect import, which does run.
  if (bindings.length === 0) return false;
  return bindings.every((b) => /^type\s/.test(b));
}
const TEST_ONLY_SEGMENT = new RegExp(
  `${sep.replace('\\', '\\\\')}(?:tests|test-helpers|__tests__|__mocks__|fixtures|e2e)${sep.replace('\\', '\\\\')}`,
);
const SOURCE_EXTENSIONS = ['', '.tsx', '.ts', '.jsx', '.js', '.mts', '.mjs'];

const READS_REPO = [
  /\bfrom\s+['"](?:node:)?fs['"]/,
  /\brequire\s*\(\s*['"](?:node:)?fs['"]/,
];
const FS_CALL = /\b(readFileSync|readdirSync|existsSync|globSync|statSync)\s*\(/;

/**
 * Scripts a suite executes in a child process:
 * `execFileSync(process.execPath, [join(__dirname, 'x-runner.cjs')])`.
 *
 * Such a suite imports only node:child_process and node:path, yet the script it
 * runs loads the product. Following import specifiers alone classified
 * backend/src/auth/principal-exit-fence.count.pglite.repo-contract.test.ts as
 * an orphan although its runner requires the shipped helper and executes its
 * SQL. The runner is followed like any other helper: it certifies the suite
 * only when it reaches product code itself.
 */
const CHILD_PROCESS = [
  /\bfrom\s+['"](?:node:)?child_process['"]/,
  /\brequire\s*\(\s*['"](?:node:)?child_process['"]/,
];
const CHILD_CALL = /\b(?:execFileSync|execFile|spawnSync|spawn|fork)\s*\(/;
const DIRNAME_SCRIPT =
  /\b(?:join|resolve)\s*\(\s*__dirname\s*,\s*['"]([^'"]+\.(?:cjs|mjs|js|ts))['"]\s*\)/g;

function executedScriptsOf(source, filePath) {
  if (!filePath) return [];
  if (!CHILD_PROCESS.some((re) => re.test(source)) || !CHILD_CALL.test(source)) return [];
  const from = dirname(resolve(filePath));
  return [...source.matchAll(DIRNAME_SCRIPT)]
    .map((m) => resolve(from, m[1]))
    .filter((target) => existsSync(target));
}

/**
 * @param {string} source file contents
 * @param {string} [filePath] path of the file, needed to resolve relative
 *   specifiers. Omitted only by the selftest, which then treats any relative
 *   import as unresolvable (the conservative reading).
 * @returns {'first-party'|'repo-artifact'|'running-product'|'orphan'}
 */
/**
 * Blank out the import STATEMENTS the TypeScript transform erases, so the
 * specifier scan below sees the file as it will actually execute.
 *
 * Per-statement, not per-specifier: `import type { A } from '@/lib/x'` beside
 * `vi.mock('@/lib/x')` still references the module at runtime, and so does a
 * second, value-carrying import of the same path.
 */
export function stripTypeOnlyImports(source) {
  IMPORT_FROM.lastIndex = 0;
  EXPORT_FROM.lastIndex = 0;
  return source
    .replace(IMPORT_FROM, (whole, clause) => (isTypeOnlyClause(clause) ? '' : whole))
    .replace(EXPORT_FROM, (whole, clause) => (isTypeOnlyClause(clause) ? '' : whole));
}

/**
 * A re-export (`export { x } from '…'`, `export * from '…'`). Fixtures are
 * followed transitively, so `export type { Row } from '@/pages/x'` must be
 * erased exactly like `import type`: it loads no product byte at runtime.
 */
const EXPORT_FROM = /\bexport\s+((?:type\s+)?\{[^}]*\}|type\s+\*[^'"]*?|\*[^'"]*?)\s*\bfrom\s*['"]([^'"]+)['"]/g;

function resolveSourceFile(base) {
  for (const extension of SOURCE_EXTENSIONS) {
    const candidate = `${base}${extension}`;
    if (existsSync(candidate) && statSync(candidate).isFile()) return candidate;
  }
  for (const extension of SOURCE_EXTENSIONS.slice(1)) {
    const candidate = join(base, `index${extension}`);
    if (existsSync(candidate) && statSync(candidate).isFile()) return candidate;
  }
  return null;
}

function resolveSuiteSpecifier(specifier, filePath) {
  if (specifier.startsWith('./') || specifier.startsWith('../')) {
    return resolveFirstParty(specifier, filePath);
  }
  if (specifier.startsWith('@/')) {
    const marker = filePath.includes(`${sep}apps${sep}marketing${sep}`)
      ? join('apps', 'marketing', 'src')
      : join('apps', 'portal', 'src');
    return resolveSourceFile(resolve(marker, specifier.slice(2)));
  }
  if (specifier.startsWith('src/') && filePath.includes(`${sep}backend${sep}`)) {
    return resolveSourceFile(resolve('backend', specifier));
  }
  return null;
}

/** Specifiers a source replaces wholesale with vi.mock (no importActual). */
function whollyMockedSpecifiers(source) {
  return findMockCalls(source)
    .filter((call) => !/\bimportActual\b/.test(call.body))
    .map((call) => call.specifier);
}

/** Runtime (non-type-only) specifiers of a file on disk, or [] if unreadable. */
function runtimeSpecifiersOf(file) {
  let source;
  try {
    source = stripTypeOnlyImports(readFileSync(file, 'utf8'));
  } catch {
    return [];
  }
  const ownMocks = new Set(whollyMockedSpecifiers(source));
  const specifiers = new RegExp(SPECIFIER.source, SPECIFIER.flags);
  return [...source.matchAll(specifiers)].map((m) => m[1]).filter((s) => !ownMocks.has(s));
}

/**
 * Does a TEST-ONLY module (fixture, render harness, test utils) reach the
 * product at runtime?
 *
 * A sibling helper is not product code, but a suite whose `renderDirectory()`
 * lives in `./directory-fixtures` — a module that imports and renders the real
 * `@/pages/alumni/directory/AlumniDirectorySearch` — runs product bytes in
 * every test. Reading only the suite's own specifiers called such suites
 * orphans. Follow test-only modules transitively, and accept only a chain that
 * ends in a runtime import of a NON-test first-party file which the suite has
 * not wholly mocked. A helper that imports only vitest / Testing Library /
 * jest-axe, only types, or only what the suite replaced with vi.mock still
 * reaches nothing.
 */
function helperReachesProduct(helper, suiteMockedTargets, seen = new Set()) {
  if (seen.has(helper)) return false;
  seen.add(helper);
  return runtimeSpecifiersOf(helper).some((spec) => {
    if (spec.startsWith('@brightpath/')) return !suiteMockedTargets.has(spec);
    const target = resolveSuiteSpecifier(spec, helper);
    if (!target || suiteMockedTargets.has(target)) return false;
    if (!TEST_ONLY_SEGMENT.test(target)) return true;
    return helperReachesProduct(target, suiteMockedTargets, seen);
  });
}

/** Does `file` import `target` at runtime, directly or through test-only modules? */
function importsTransitively(file, target, seen = new Set()) {
  if (seen.has(file)) return false;
  seen.add(file);
  return runtimeSpecifiersOf(file).some((spec) => {
    const resolved = resolveSuiteSpecifier(spec, file);
    if (!resolved) return false;
    if (resolved === target) return true;
    return TEST_ONLY_SEGMENT.test(resolved) && importsTransitively(resolved, target, seen);
  });
}

function drivesRunningProduct(source) {
  return /\bfrom\s+['"]@playwright\/test['"]/.test(source) &&
    DRIVES_PRODUCT_CALL.test(source);
}

const DRIVES_PRODUCT_CALL =
  /\b(?:[A-Za-z_$][\w$]*\.)?(?:goto|request\.(?:get|post|put|patch|delete))\s*\(/;

/** Runtime imports of `file` that resolve to test-only modules (fixtures, e2e helpers). */
function testOnlyImportsOf(file) {
  return runtimeSpecifiersOf(file)
    .map((spec) => resolveSuiteSpecifier(spec, file))
    .filter((target) => target && TEST_ONLY_SEGMENT.test(target));
}

/** Does `file` load @playwright/test, itself or through a test-only fixture (auth.fixture.ts)? */
function loadsPlaywright(file, seen = new Set()) {
  if (seen.has(file)) return false;
  seen.add(file);
  if (runtimeSpecifiersOf(file).includes('@playwright/test')) return true;
  return testOnlyImportsOf(file).some((target) => loadsPlaywright(target, seen));
}

/**
 * Does a Playwright spec drive the running product, itself or through the
 * journey modules it delegates to?
 *
 * `full-hr.spec.ts` only calls `declareLeaveJourney()`; the `page.goto` lives
 * in `./full-hr-leave`, which takes `test` from `./auth.fixture` (a wrapper of
 * @playwright/test). A navigation call counts only where Playwright is
 * actually loaded, so a helper that merely mentions `goto(` reaches nothing.
 */
function fileDrivesRunningProduct(file, seen = new Set()) {
  if (seen.has(file)) return false;
  seen.add(file);
  let source;
  try {
    source = stripTypeOnlyImports(readFileSync(file, 'utf8'));
  } catch {
    return false;
  }
  if (DRIVES_PRODUCT_CALL.test(source) && loadsPlaywright(file)) return true;
  return testOnlyImportsOf(file).some((target) => fileDrivesRunningProduct(target, seen));
}

function feedsRunningProductSuite(target) {
  if (!target.includes(`${sep}e2e${sep}`)) return false;
  const siblings = testFilesIn(dirname(target), /\.spec\.tsx?$/);
  return siblings.some((suite) => {
    if (!fileDrivesRunningProduct(suite)) return false;
    // Directly, or through the e2e fixtures the spec loads (auth.fixture.ts
    // imports auth-principals.ts; the spec imports only the fixture).
    return importsTransitively(suite, target);
  });
}

export function classify(source, filePath) {
  if (drivesRunningProduct(source)) return 'running-product';
  if (filePath && /\.spec\.tsx?$/.test(filePath) && fileDrivesRunningProduct(resolve(filePath))) {
    return 'running-product';
  }
  source = stripTypeOnlyImports(source);
  const whollyMocked = new Set(whollyMockedSpecifiers(source));
  // Resolved first-party paths, plus raw `@brightpath/…` package specifiers
  // (which have no file to resolve to) — a fixture reaching either is mocked.
  const mockedTargets = new Set([
    ...[...whollyMocked].filter((spec) => spec.startsWith('@brightpath/')),
    ...(filePath
      ? [...whollyMocked]
          .map((spec) => resolveSuiteSpecifier(spec, resolve(filePath)))
          .filter(Boolean)
      : []),
  ]);
  SPECIFIER.lastIndex = 0;
  let m;
  while ((m = SPECIFIER.exec(source)) !== null) {
    const spec = m[1];
    if (whollyMocked.has(spec)) continue;
    if (spec.startsWith('@brightpath/')) {
      return 'first-party';
    }
    if (spec.startsWith('@/') || spec.startsWith('./') || spec.startsWith('../')) {
      if (!filePath) continue;
      const target = resolveSuiteSpecifier(spec, resolve(filePath));
      // Test-only plumbing is not the product, wherever it is placed. Alias
      // imports must resolve too; accepting `@/…` by spelling was the blind
      // spot that certified src/lib/test-helpers/rbac-fixtures.ts.
      if (target && !TEST_ONLY_SEGMENT.test(target)) return 'first-party';
      if (target && helperReachesProduct(target, mockedTargets)) return 'first-party';
      if (target && feedsRunningProductSuite(target)) return 'repo-artifact';
    }
  }
  if (
    executedScriptsOf(source, filePath).some((runner) =>
      helperReachesProduct(runner, mockedTargets),
    )
  ) {
    return 'first-party';
  }
  if (READS_REPO.some((re) => re.test(source)) && FS_CALL.test(source)) {
    return 'repo-artifact';
  }
  return 'orphan';
}

function dartTestFilesIn(dir) {
  let entries;
  try {
    entries = readdirSync(dir, { withFileTypes: true });
  } catch {
    return [];
  }
  const out = [];
  for (const entry of entries) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...dartTestFilesIn(path));
    else if (/_test\.dart$/.test(entry.name)) out.push(path);
  }
  return out;
}

function resolveDartRelative(specifier, fromFile) {
  if (/^(?:dart:|package:)/.test(specifier)) return null;
  const target = resolve(dirname(fromFile), specifier);
  return target.endsWith('.dart') ? target : `${target}.dart`;
}

/** Follow relative test helpers until a real lib import or repo-artifact read. */
export function flutterReferencesProduct(file, seen = new Set()) {
  const absolute = resolve(file);
  if (seen.has(absolute)) return false;
  seen.add(absolute);
  let source;
  try {
    source = readFileSync(absolute, 'utf8');
  } catch {
    return false;
  }
  if (/\bimport\s+['"]package:brightpath\//.test(source)) return true;
  if (/\bimport\s+['"]dart:io['"]/.test(source) && /\b(?:File|Directory|Process)\s*[.(]/.test(source)) {
    return true;
  }
  const imports = [...source.matchAll(/\bimport\s+['"]([^'"]+)['"]/g)].map((m) => m[1]);
  return imports.some((specifier) => {
    const target = resolveDartRelative(specifier, absolute);
    return target ? flutterReferencesProduct(target, seen) : false;
  });
}

export function scanFlutterOrphans(dir = 'apps/flutter/test') {
  const files = dartTestFilesIn(dir);
  return { files, orphans: files.filter((file) => !flutterReferencesProduct(file)) };
}

function testFilesIn(dir, suffix = /\.test\.tsx?$/) {
  let entries;
  try {
    entries = readdirSync(dir, { withFileTypes: true });
  } catch {
    return [];
  }
  const out = [];
  for (const e of entries) {
    const p = join(dir, e.name);
    if (e.isDirectory()) {
      if (['node_modules', 'dist', 'coverage', '.next', '.git', '.dart_tool'].includes(e.name)) {
        continue;
      }
      out.push(...testFilesIn(p, suffix));
    } else if (suffix.test(e.name)) out.push(p);
  }
  return out;
}

/**
 * Fixtures are written to DISK, not passed as bare strings.
 *
 * Relative specifiers are now resolved, so a string-only fixture could not tell
 * a product import from a sibling test helper — which is exactly the shape this
 * gate missed (`import { axe } from './axe-helper'` in a tests/ directory read
 * as "touches the product"). A fixture fitted to the implementation instead of
 * to the real artefact is how a blind spot survives its own selftest.
 */
const SELFTEST_CASES = [
  { want: 'orphan', file: 'tests/a.test.ts', name: 'vitest-only suite asserting on its own literal', src: "import { describe, it, expect } from 'vitest';\ndescribe('x', () => { it('y', () => { const a = { n: 1 }; expect(a.n).toBe(1); }); });" },
  { want: 'orphan', file: 'tests/b.test.ts', name: 'imports a third-party lib but no product code', src: "import { describe, it, expect } from 'vitest';\nimport { z } from 'zod';\nconst s = z.string();\nit('y', () => expect(() => s.parse('a')).not.toThrow());" },
  { want: 'orphan', file: 'tests/c.test.ts', name: 'mentions fs in a comment only', src: "// we could read fs here\nimport { describe, it, expect } from 'vitest';\nit('y', () => expect(1).toBe(1));" },
  { want: 'orphan', file: 'tests/a11y/d.test.ts', name: 'relative import of a SIBLING TEST HELPER is not product code', src: "import { axe } from './axe-helper';\nit('y', () => expect(axe).toBeTruthy());" },
  { want: 'orphan', file: 'tests/a11y/e.test.ts', name: 'relative import that resolves to nothing', src: "import { gone } from './does-not-exist';\nit('y', () => expect(gone).toBeTruthy());" },
  { want: 'first-party', file: 'tests/f.test.ts', name: 'static alias import', src: "import { sanitizeHtml } from '@/lib/input-sanitization';\nit('y', () => expect(sanitizeHtml('<i>')).not.toContain('<'));" },
  { want: 'first-party', file: 'tests/lib/g.test.ts', name: 'relative import that ESCAPES the test tree', src: "import { helper } from '../../lib/helper';\nit('y', () => expect(helper()).toBe(1));" },
  { want: 'first-party', file: 'tests/h.test.ts', name: 'dynamic import', src: "it('y', async () => { const m = await import('@/lib/input-sanitization'); expect(m).toBeTruthy(); });" },
  { want: 'orphan', file: 'tests/i.test.ts', name: 'a wholly mocked first-party module is not product evidence', src: "vi.mock('@/lib/api/client');\nimport { client } from '@/lib/api/client';\nit('y', () => expect(client).toBeTruthy());" },
  { want: 'orphan', file: 'tests/i-dynamic.test.ts', name: 'a dynamically imported wholly mocked module is not product evidence', src: "vi.mock('@/lib/api/client');\nit('y', async () => expect(await import('@/lib/api/client')).toBeTruthy());" },
  { want: 'first-party', file: 'tests/j.test.ts', name: 'shared package import', src: "import { UserRole } from '@brightpath/shared';\nit('y', () => expect(UserRole).toBeTruthy());" },
  { want: 'repo-artifact', file: 'tests/k.test.ts', name: 'reads repository files with node:fs', src: "import { readFileSync } from 'node:fs';\nit('y', () => expect(readFileSync('package.json', 'utf8')).toContain('name'));" },
  { want: 'repo-artifact', file: 'tests/l.test.ts', name: "reads repository files with bare 'fs'", src: "import { existsSync } from 'fs';\nit('y', () => expect(existsSync('x')).toBe(true));" },
  { want: 'running-product', file: 'e2e/live.spec.ts', name: 'Playwright navigation reaches a running product', src: "import { test, expect } from '@playwright/test';\ntest('live', async ({ page }) => { await page.goto('/auth'); expect(await page.title()).toBeTruthy(); });" },
  { want: 'orphan', file: 'tests/m.test.ts', name: 'imports fs but never calls it', src: "import { readFileSync } from 'node:fs';\nit('y', () => expect(1).toBe(1));" },
  { want: 'orphan', file: 'tests/n.test.ts', name: 'type-only alias import is erased at runtime', src: "import { type Foo } from '@/lib/payments/types';\nit('y', () => expect(1).toBe(1));" },
  { want: 'orphan', file: 'tests/o.test.ts', name: 'import type { … } from an alias', src: "import type { Foo, Bar } from '@/lib/payments/types';\nit('y', () => expect(1).toBe(1));" },
  { want: 'orphan', file: 'tests/p.test.ts', name: 'every named binding type-prefixed', src: "import {\n  type A,\n  type B,\n} from '@/lib/payments/types';\nit('y', () => expect(1).toBe(1));" },
  { want: 'first-party', file: 'tests/q.test.ts', name: 'MIXED clause keeps a runtime binding', src: "import { type A, sanitizeInput as build } from '@/lib/input-sanitization';\nit('y', () => expect(build('x')).toBe('x'));" },
  { want: 'first-party', file: 'tests/r.test.ts', name: 'default import is a runtime binding', src: "import X from '@/pages/admin/ActivityFeed';\nit('y', () => expect(X).toBeTruthy());" },
  { want: 'first-party', file: 'tests/s.test.ts', name: 'namespace import is a runtime binding', src: "import * as X from '@/lib/input-sanitization';\nit('y', () => expect(X).toBeTruthy());" },
  { want: 'first-party', file: 'tests/t.test.ts', name: 'bare side-effect import still runs the module', src: "import '@/lib/input-sanitization';\nit('y', () => expect(1).toBe(1));" },
  { want: 'orphan', file: 'tests/u.test.ts', name: 'type import AND a vi.mock still execute no product', src: "import type { A } from '@/lib/x';\nvi.mock('@/lib/x');\nit('y', () => expect(1).toBe(1));" },
  { want: 'orphan', file: 'tests/w.test.ts', name: 'alias import of test-only fixtures is not product code', src: "import { mockRoles } from '@/lib/test-helpers/rbac-fixtures';\nit('y', () => expect(mockRoles).toBeTruthy());" },
  { want: 'first-party', file: 'tests/v.test.ts', name: 'same module imported twice, once for values', src: "import type { A } from '@/lib/input-sanitization';\nimport { sanitizeInput as build } from '@/lib/input-sanitization';\nit('y', () => expect(build('x')).toBe('x'));" },
  // Fixture-mediated suites: the suite imports only a sibling test module.
  { want: 'first-party', file: 'tests/fx/a.test.tsx', name: 'sibling render harness that imports the real page is product code', src: "import { mount } from './harness-product';\nit('y', () => expect(mount().container.textContent).toBe('1'));" },
  { want: 'first-party', file: 'tests/fx/b.test.tsx', name: 'harness chain (re-export) that ends at the real page', src: "import { mount } from './harness-chain';\nit('y', () => expect(mount().container.textContent).toBe('1'));" },
  { want: 'orphan', file: 'tests/fx/c.test.tsx', name: 'TRUE ORPHAN: harness that wraps only Testing Library', src: "import { mount } from './harness-plumbing';\nit('y', () => expect(mount('x').container.textContent).toBe('x'));" },
  { want: 'orphan', file: 'tests/fx/d.test.ts', name: 'harness whose only product reference is type-only', src: "import { make } from './harness-typeonly';\nit('y', () => expect(make()).toBeNull());" },
  { want: 'orphan', file: 'tests/fx/e.test.ts', name: 'harness reaching only a module the suite wholly mocks', src: "vi.mock('../../lib/helper', () => ({ helper: () => 2 }));\nimport { h } from './harness-mocked';\nit('y', () => expect(h()).toBe(2));" },
  { want: 'orphan', file: 'tests/fx/f.test.ts', name: 'harness import cycle that never reaches product', src: "import { a } from './cycle-a';\nit('y', () => expect(a).toBe(1));" },
  { want: 'repo-artifact', file: 'tests/g.test.ts', name: 'e2e helper loaded by a product-driving spec through its fixture', src: "import { principals } from '../e2e/principals';\nit('y', () => expect(principals()).toEqual([]));" },
  { want: 'orphan', file: 'tests/h2.test.ts', name: 'e2e helper no product-driving spec loads', src: "import { unused } from '../e2e/unused-helper';\nit('y', () => expect(unused()).toBe(1));" },
  { want: 'running-product', file: 'e2e/delegating.spec.ts', name: 'Playwright spec whose journey module navigates through the auth fixture', src: "import { declareJourney } from './journey-module';\ndeclareJourney();\n" },
  { want: 'orphan', file: 'e2e/delegating-idle.spec.ts', name: 'TRUE ORPHAN: spec delegating to a module that never navigates', src: "import { declareNothing } from './idle-module';\ndeclareNothing();\n" },
  { want: 'orphan', file: 'e2e/delegating-noplaywright.spec.ts', name: 'spec delegating to a module that calls goto( without Playwright loaded', src: "import { fake } from './fake-goto-module';\nfake();\n" },
  { want: 'orphan', file: 'tests/fx/i.test.ts', name: 'harness that only RE-EXPORTS a product type (export type { … } from)', src: "import { make } from './harness-typeexport';\nit('y', () => expect(make()).toBeNull());" },
  { want: 'orphan', file: 'tests/fx/j.test.ts', name: 'harness re-exporting only type-prefixed bindings (export { type A } from)', src: "import { make } from './harness-typeexport-named';\nit('y', () => expect(make()).toBeNull());" },
  { want: 'first-party', file: 'tests/fx/k.test.ts', name: 'harness re-exporting a VALUE beside a type still loads product', src: "import { helper } from './harness-mixed-export';\nit('y', () => expect(helper()).toBe(1));" },
  { want: 'orphan', file: 'tests/fx/l.test.ts', name: 'harness reaching a @brightpath package the suite wholly mocks', src: "vi.mock('@brightpath/shared');\nimport { role } from './harness-shared';\nit('y', () => expect(role()).toBeUndefined());" },
  { want: 'first-party', file: 'tests/fx/m.test.ts', name: 'harness reaching an unmocked @brightpath package', src: "import { role } from './harness-shared';\nit('y', () => expect(role()).toBeTruthy());" },
  { want: 'first-party', file: 'tests/fx/n.test.ts', name: 'suite executing a sibling runner that requires product code', src: "import { execFileSync } from 'node:child_process';\nimport { join } from 'node:path';\nit('y', () => expect(execFileSync(process.execPath, [join(__dirname, 'runner-product.cjs')])).toBeTruthy());\n" },
  { want: 'orphan', file: 'tests/fx/o.test.ts', name: 'suite executing a sibling runner that loads no product', src: "import { execFileSync } from 'node:child_process';\nimport { join } from 'node:path';\nit('y', () => expect(execFileSync(process.execPath, [join(__dirname, 'runner-literal.cjs')])).toBeTruthy());\n" },
  { want: 'orphan', file: 'tests/fx/p.test.ts', name: 'suite naming a runner that does not exist', src: "import { execFileSync } from 'node:child_process';\nimport { join } from 'node:path';\nit('y', () => expect(execFileSync(process.execPath, [join(__dirname, 'runner-missing.cjs')])).toBeTruthy());\n" },
  { want: 'orphan', file: 'tests/fx/q.test.ts', name: 'suite naming a product runner it never executes', src: "import { join } from 'node:path';\nit('y', () => expect(join(__dirname, 'runner-product.cjs')).toBeTruthy());\n" },
];

/** Test-only modules the fixture-mediated selftest cases import. */
const SELFTEST_HELPERS = {
  'tests/fx/runner-product.cjs': "const { helper } = require('../../lib/helper');\nprocess.stdout.write(String(helper()));\n",
  'tests/fx/runner-literal.cjs': "process.stdout.write('1');\n",
  'tests/fx/harness-product.tsx': "import { render } from '@testing-library/react';\nimport { helper } from '../../lib/helper';\nexport const mount = () => render(String(helper()));\n",
  'tests/fx/harness-chain.ts': "export { mount } from './harness-product';\n",
  'tests/fx/harness-plumbing.tsx': "import { render } from '@testing-library/react';\nexport const mount = (x) => render(x);\n",
  'tests/fx/harness-typeonly.ts': "import type { Helper } from '../../lib/helper';\nexport const make = (): Helper | null => null;\n",
  'tests/fx/harness-mocked.ts': "import { helper } from '../../lib/helper';\nexport const h = helper;\n",
  'tests/fx/harness-typeexport.ts': "export type { Helper } from '../../lib/helper';\nexport const make = () => null;\n",
  'tests/fx/harness-typeexport-named.ts': "export { type Helper, type Other } from '../../lib/helper';\nexport const make = () => null;\n",
  'tests/fx/harness-mixed-export.ts': "export { type Helper, helper } from '../../lib/helper';\n",
  'tests/fx/harness-shared.ts': "import { UserRole } from '@brightpath/shared';\nexport const role = () => UserRole;\n",
  'tests/fx/cycle-a.ts': "import { b } from './cycle-b';\nexport const a = b;\n",
  'tests/fx/cycle-b.ts': "import { a } from './cycle-a';\nexport const b = 1;\nexport { a };\n",
  'e2e/principals.ts': 'export const principals = () => [];\n',
  'e2e/fixture.ts': "import { test } from '@playwright/test';\nimport { principals } from './principals';\nexport { test, principals };\n",
  'e2e/journey.spec.ts': "import { test, expect } from '@playwright/test';\nimport { principals } from './fixture';\ntest('live', async ({ page }) => { await page.goto('/auth'); expect(principals()).toEqual([]); });\n",
  'e2e/unused-helper.ts': 'export const unused = () => 1;\n',
  'e2e/journey-module.ts': "import { test, expect } from './fixture';\nexport function declareJourney() { test('j', async ({ page }) => { await page.goto('/hr'); expect(page).toBeTruthy(); }); }\n",
  'e2e/idle-module.ts': "import { test } from './fixture';\nexport function declareNothing() { test('j', async () => undefined); }\n",
  'e2e/fake-goto-module.ts': "const router = { goto: (p) => p };\nexport function fake() { return router.goto('/hr'); }\n",
};

export function selftest() {
  const failures = [];
  const root = mkdtempSync(join(tmpdir(), 'orphan-gate-'));
  try {
    // A real product module and a real test-only helper, so the resolver has
    // something to resolve.
    mkdirSync(join(root, 'lib'), { recursive: true });
    writeFileSync(join(root, 'lib', 'helper.ts'), 'export const helper = () => 1;\n');
    mkdirSync(join(root, 'tests', 'a11y'), { recursive: true });
    mkdirSync(join(root, 'tests', 'lib'), { recursive: true });
    writeFileSync(
      join(root, 'tests', 'a11y', 'axe-helper.ts'),
      "export { axe } from 'jest-axe';\n",
    );
    for (const [relative, contents] of Object.entries(SELFTEST_HELPERS)) {
      mkdirSync(dirname(join(root, relative)), { recursive: true });
      writeFileSync(join(root, relative), contents);
    }

    for (const c of SELFTEST_CASES) {
      const file = join(root, c.file);
      mkdirSync(dirname(file), { recursive: true });
      writeFileSync(file, c.src);
      const got = classify(c.src, file);
      if (got !== c.want) {
        failures.push(`expected ${c.want}, got ${got} — ${c.name}`);
      }
    }

    const dartRoot = join(root, 'flutter-test');
    mkdirSync(dartRoot, { recursive: true });
    const literalDart = join(dartRoot, 'literal_test.dart');
    writeFileSync(
      literalDart,
      "import 'package:flutter_test/flutter_test.dart';\nvoid main() { test('x', () => expect(true, isTrue)); }\n",
    );
    if (flutterReferencesProduct(literalDart)) {
      failures.push('Flutter framework-only literal suite was classified as product-referencing');
    }
    const productHelper = join(dartRoot, 'product_helper.dart');
    writeFileSync(productHelper, "import 'package:brightpath/app_root.dart';\n");
    const delegatedDart = join(dartRoot, 'delegated_test.dart');
    writeFileSync(delegatedDart, "import 'product_helper.dart';\n");
    if (!flutterReferencesProduct(delegatedDart)) {
      failures.push('Flutter relative helper did not resolve transitively to product code');
    }
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
  return failures;
}

function main() {
  const args = process.argv.slice(2);
  const failures = selftest();
  if (failures.length > 0) {
    console.error('FAIL: orphan-test classifier selftest failed —');
    failures.forEach((f) => console.error(`  ${f}`));
    process.exit(1);
  }
  if (args.includes('--selftest')) {
    console.log(`PASS: classifier selftest — ${SELFTEST_CASES.length} shapes classified correctly`);
    return;
  }

  const dir = args.find((a) => !a.startsWith('--')) ?? 'apps/portal/src';
  const files = testFilesIn(dir);
  const MIN_FILES = 2200;
  if (files.length < MIN_FILES) {
    console.error(
      `FAIL: scanned only ${files.length} portal test files under ${dir} (floor ${MIN_FILES}) — ` +
        'a moved directory must not read as "no orphans".',
    );
    process.exit(1);
  }

  const orphans = files.filter((f) => classify(readFileSync(f, 'utf8'), f) === 'orphan');
  if (orphans.length > 0) {
    console.error(
      `FAIL: ${orphans.length} portal test file(s) reference no product code and read no ` +
        'repository artifact — they can only assert about themselves:',
    );
    orphans.slice(0, 40).forEach((f) => console.error(`  ${f}`));
    if (orphans.length > 40) console.error(`  … and ${orphans.length - 40} more`);
    console.error('  Import the module under test, or delete the suite.');
    process.exit(1);
  }
  const artifacts = files.filter(
    (f) => classify(readFileSync(f, 'utf8'), f) === 'repo-artifact',
  );
  console.log(
    `PASS: ${files.length} portal test files — 0 orphans ` +
      `(${artifacts.length} assert against repository artifacts, the rest import product code)`,
  );

  const additionalCorpora = [
    { label: 'portal Playwright', dir: 'apps/portal/e2e', suffix: /\.spec\.tsx?$/, floor: 18 },
    { label: 'marketing', dir: 'apps/marketing', suffix: /\.(?:test|spec)\.tsx?$/, floor: 2 },
    { label: 'backend', dir: 'backend', suffix: /(?:\.spec|\.repo-contract\.test)\.ts$/, floor: 1500 },
  ];
  for (const corpus of additionalCorpora) {
    const corpusFiles = testFilesIn(corpus.dir, corpus.suffix);
    if (corpusFiles.length < corpus.floor) {
      console.error(
        `FAIL: scanned only ${corpusFiles.length} ${corpus.label} suites ` +
          `(floor ${corpus.floor}) — an empty or moved corpus is not clean.`,
      );
      process.exit(1);
    }
    const corpusOrphans = corpusFiles.filter(
      (file) => classify(readFileSync(file, 'utf8'), file) === 'orphan',
    );
    if (corpusOrphans.length > 0) {
      console.error(`FAIL: ${corpusOrphans.length} ${corpus.label} suite(s) reach no product:`);
      corpusOrphans.slice(0, 40).forEach((file) => console.error(`  ${file}`));
      process.exit(1);
    }
    console.log(`PASS: ${corpusFiles.length} ${corpus.label} suites — 0 orphans`);
  }

  const flutter = scanFlutterOrphans();
  const MIN_FLUTTER_FILES = 330;
  if (flutter.files.length < MIN_FLUTTER_FILES) {
    console.error(
      `FAIL: scanned only ${flutter.files.length} Flutter test files ` +
        `(floor ${MIN_FLUTTER_FILES}) — an empty or moved test tree is not clean.`,
    );
    process.exit(1);
  }
  if (flutter.orphans.length > 0) {
    console.error(
      `FAIL: ${flutter.orphans.length} Flutter test file(s) reach no product code or repository artifact:`,
    );
    flutter.orphans.forEach((file) => console.error(`  ${file}`));
    process.exit(1);
  }
  console.log(`PASS: ${flutter.files.length} Flutter test files — 0 orphans`);
}

if (import.meta.url === `file://${process.argv[1]}`) main();
