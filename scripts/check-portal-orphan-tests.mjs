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
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const FIRST_PARTY = [
  /\bfrom\s+['"]@\//,
  /\bfrom\s+['"]\.{1,2}\//,
  /\bfrom\s+['"]@brightpath\//,
  /\bimport\s*\(\s*['"](?:@\/|\.{1,2}\/|@brightpath\/)/,
  /\bvi\.mock\s*\(\s*['"](?:@\/|\.{1,2}\/|@brightpath\/)/,
  /\bvi\.doMock\s*\(\s*['"](?:@\/|\.{1,2}\/|@brightpath\/)/,
  /\brequire\s*\(\s*['"](?:@\/|\.{1,2}\/|@brightpath\/)/,
];

const READS_REPO = [
  /\bfrom\s+['"](?:node:)?fs['"]/,
  /\brequire\s*\(\s*['"](?:node:)?fs['"]/,
];
const FS_CALL = /\b(readFileSync|readdirSync|existsSync|globSync|statSync)\s*\(/;

/** @returns {'first-party'|'repo-artifact'|'orphan'} */
export function classify(source) {
  if (FIRST_PARTY.some((re) => re.test(source))) return 'first-party';
  if (READS_REPO.some((re) => re.test(source)) && FS_CALL.test(source)) {
    return 'repo-artifact';
  }
  return 'orphan';
}

function testFilesIn(dir) {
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
      if (e.name === 'node_modules') continue;
      out.push(...testFilesIn(p));
    } else if (/\.test\.tsx?$/.test(e.name)) out.push(p);
  }
  return out;
}

const SELFTEST_CASES = [
  { want: 'orphan', name: 'vitest-only suite asserting on its own literal', src: "import { describe, it, expect } from 'vitest';\ndescribe('x', () => { it('y', () => { const a = { n: 1 }; expect(a.n).toBe(1); }); });" },
  { want: 'orphan', name: 'imports a third-party lib but no product code', src: "import { describe, it, expect } from 'vitest';\nimport { z } from 'zod';\nconst s = z.string();\nit('y', () => expect(() => s.parse('a')).not.toThrow());" },
  { want: 'orphan', name: 'mentions fs in a comment only', src: "// we could read fs here\nimport { describe, it, expect } from 'vitest';\nit('y', () => expect(1).toBe(1));" },
  { want: 'first-party', name: 'static alias import', src: "import { sanitizeHtml } from '@/lib/input-sanitization';\nit('y', () => expect(sanitizeHtml('<i>')).not.toContain('<'));" },
  { want: 'first-party', name: 'relative import', src: "import { helper } from '../../lib/helper';\nit('y', () => expect(helper()).toBe(1));" },
  { want: 'first-party', name: 'dynamic import', src: "it('y', async () => { const m = await import('@/lib/x'); expect(m).toBeTruthy(); });" },
  { want: 'first-party', name: 'vi.mock of a first-party module', src: "vi.mock('@/lib/api/client');\nit('y', () => expect(1).toBe(1));" },
  { want: 'first-party', name: 'shared package import', src: "import { UserRole } from '@brightpath/shared';\nit('y', () => expect(UserRole).toBeTruthy());" },
  { want: 'repo-artifact', name: 'reads repository files with node:fs', src: "import { readFileSync } from 'node:fs';\nit('y', () => expect(readFileSync('package.json', 'utf8')).toContain('name'));" },
  { want: 'repo-artifact', name: "reads repository files with bare 'fs'", src: "import { existsSync } from 'fs';\nit('y', () => expect(existsSync('x')).toBe(true));" },
  { want: 'orphan', name: 'imports fs but never calls it', src: "import { readFileSync } from 'node:fs';\nit('y', () => expect(1).toBe(1));" },
];

export function selftest() {
  const failures = [];
  for (const c of SELFTEST_CASES) {
    const got = classify(c.src);
    if (got !== c.want) failures.push(`expected ${c.want}, got ${got} — ${c.name}`);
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

  const orphans = files.filter((f) => classify(readFileSync(f, 'utf8')) === 'orphan');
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
  const artifacts = files.filter((f) => classify(readFileSync(f, 'utf8')) === 'repo-artifact');
  console.log(
    `PASS: ${files.length} portal test files — 0 orphans ` +
      `(${artifacts.length} assert against repository artifacts, the rest import product code)`,
  );
}

if (import.meta.url === `file://${process.argv[1]}`) main();
