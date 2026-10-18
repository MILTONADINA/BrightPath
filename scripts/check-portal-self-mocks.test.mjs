/**
 * Regression suite for the portal self-mock guard.
 *
 * The guard exists because a green test suite proved nothing about eight portal
 * pages. A guard with no tests of its own would be the same failure one level up,
 * so every branch below is a mutation: flip the shape and the guard must change
 * its answer.
 *
 * Run: node --test --test-reporter=tap scripts/check-portal-self-mocks.test.mjs
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { existsSync, mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';

import {
  analyzeSource,
  findMockCalls,
  findStaticImports,
  resolveFirstParty,
  collectTestFiles,
  scan,
  REPO_ROOT,
  SCAN_ROOT,
} from './check-portal-self-mocks.mjs';

// A real portal page and a real test-file location, so specifier resolution is
// exercised against the actual tree rather than a fiction.
const FAKE_TEST = path.join(SCAN_ROOT, 'tests', 'pages', 'admin', '__guard_probe__.test.tsx');
const REAL_PAGE_SPEC = '@/pages/admin/ActivityFeed';
const REAL_PAGE_FILE = path.join(REPO_ROOT, 'apps/portal/src/pages/admin/ActivityFeed.tsx');

test('the fixtures this suite relies on still exist', () => {
  assert.ok(existsSync(REAL_PAGE_FILE), 'ActivityFeed.tsx must exist for these fixtures');
  assert.equal(resolveFirstParty(REAL_PAGE_SPEC, FAKE_TEST), REAL_PAGE_FILE);
});

test('flags a default-imported module that is stubbed wholesale', () => {
  const src = `
    vi.mock('${REAL_PAGE_SPEC}', () => ({ default: () => <div /> }));
    import ActivityFeed from '${REAL_PAGE_SPEC}';
  `;
  const v = analyzeSource(src, FAKE_TEST);
  assert.equal(v.length, 1);
  assert.equal(v[0].specifier, REAL_PAGE_SPEC);
  assert.equal(v[0].importKind, 'default');
});

test('flags it through a relative specifier too', () => {
  const local = path.join(REPO_ROOT, 'apps/portal/src/pages/admin/probe.test.tsx');
  const src = `
    vi.mock('./ActivityFeed', () => ({ default: () => <div /> }));
    import ActivityFeed from './ActivityFeed';
  `;
  assert.equal(analyzeSource(src, local).length, 1);
});

test('flags a mixed specifier form — mocked by alias, imported by relative path', () => {
  const local = path.join(REPO_ROOT, 'apps/portal/src/pages/admin/probe.test.tsx');
  const src = `
    vi.mock('${REAL_PAGE_SPEC}', () => ({ default: () => <div /> }));
    import ActivityFeed from './ActivityFeed';
  `;
  assert.equal(analyzeSource(src, local).length, 1);
});

test('flags the namespace-import evasion when the factory stubs default', () => {
  const src = `
    vi.mock('${REAL_PAGE_SPEC}', () => ({ default: () => <div /> }));
    import * as Page from '${REAL_PAGE_SPEC}';
  `;
  const v = analyzeSource(src, FAKE_TEST);
  assert.equal(v.length, 1);
  assert.equal(v[0].importKind, 'namespace');
});

test('flags vi.doMock the same way', () => {
  const src = `
    vi.doMock('${REAL_PAGE_SPEC}', () => ({ default: () => <div /> }));
    import ActivityFeed from '${REAL_PAGE_SPEC}';
  `;
  assert.equal(analyzeSource(src, FAKE_TEST).length, 1);
});

test('allows a spread-the-real-module mock (vi.importActual)', () => {
  const src = `
    vi.mock('${REAL_PAGE_SPEC}', async () => {
      const actual = await vi.importActual('${REAL_PAGE_SPEC}');
      return { ...actual, default: actual.default };
    });
    import ActivityFeed from '${REAL_PAGE_SPEC}';
  `;
  assert.deepEqual(analyzeSource(src, FAKE_TEST), []);
});

test('allows the namespace collaborator-mock idiom', () => {
  const src = `
    vi.mock('@/lib/api/students', () => ({ fetchStudents: vi.fn() }));
    import * as studentsApi from '@/lib/api/students';
  `;
  assert.deepEqual(analyzeSource(src, FAKE_TEST), []);
});

test('allows named-import collaborator mocks', () => {
  const src = `
    vi.mock('@/lib/api/students', () => ({ fetchStudents: vi.fn() }));
    import { fetchStudents } from '@/lib/api/students';
  `;
  assert.deepEqual(analyzeSource(src, FAKE_TEST), []);
});

test('allows third-party module mocks even when default-imported', () => {
  const src = `
    vi.mock('some-charting-lib', () => ({ default: () => null }));
    import Chart from 'some-charting-lib';
  `;
  assert.deepEqual(analyzeSource(src, FAKE_TEST), []);
});

test('allows mocking a first-party module the file never imports', () => {
  const src = `
    vi.mock('${REAL_PAGE_SPEC}', () => ({ default: () => <div /> }));
    import Something from '@/pages/admin/DataToolsPage';
  `;
  const v = analyzeSource(src, FAKE_TEST);
  assert.equal(v.length, 0);
});

test('ignores type-only imports — they bind nothing at runtime', () => {
  const src = `
    vi.mock('@/lib/api/institution', () => ({ fetchThing: vi.fn() }));
    import type Institution from '@/lib/api/institution';
  `;
  assert.deepEqual(analyzeSource(src, FAKE_TEST), []);
});

test('parses past parens, quotes and comments inside a factory', () => {
  const src = `
    vi.mock('${REAL_PAGE_SPEC}', () => ({
      // a ) and a ' and a " live in this comment
      default: () => <div title=") ' \\" (">{"(nested)"}</div>,
    }));
    import ActivityFeed from '${REAL_PAGE_SPEC}';
  `;
  const calls = findMockCalls(src);
  assert.equal(calls.length, 1);
  assert.equal(analyzeSource(src, FAKE_TEST).length, 1);
});

test('does not treat a later importActual in the file as covering an earlier mock', () => {
  const src = `
    vi.mock('${REAL_PAGE_SPEC}', () => ({ default: () => <div /> }));
    vi.mock('react-router-dom', async () => ({ ...(await vi.importActual('react-router-dom')) }));
    import ActivityFeed from '${REAL_PAGE_SPEC}';
  `;
  assert.equal(analyzeSource(src, FAKE_TEST).length, 1);
});

test('reports the 1-based line of the offending vi.mock', () => {
  const src = ['', "import X from '" + REAL_PAGE_SPEC + "';", '', "vi.mock('" + REAL_PAGE_SPEC + "', () => ({ default: () => null }));"].join('\n');
  assert.equal(analyzeSource(src, FAKE_TEST)[0].line, 4);
});

test('findStaticImports distinguishes the binding kinds', () => {
  const kinds = Object.fromEntries(
    findStaticImports(`
      import A from 'a';
      import * as B from 'b';
      import { c } from 'c';
      import D, { e } from 'd';
      import 'f';
    `).map((i) => [i.specifier, i.kind]),
  );
  assert.deepEqual(kinds, { a: 'default', b: 'namespace', c: 'named', d: 'default', f: 'side-effect' });
});

test('collectTestFiles walks nested directories and skips non-test files', () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'self-mock-guard-'));
  try {
    mkdirSync(path.join(dir, 'nested'), { recursive: true });
    writeFileSync(path.join(dir, 'a.test.tsx'), '');
    writeFileSync(path.join(dir, 'nested', 'b.test.ts'), '');
    writeFileSync(path.join(dir, 'nested', 'helper.tsx'), '');
    writeFileSync(path.join(dir, 'README.md'), '');
    const found = collectTestFiles(dir).map((f) => path.basename(f));
    assert.deepEqual(found, ['a.test.tsx', 'b.test.ts']);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('the live portal tree is clean and was actually walked', () => {
  const { scanned, violations } = scan();
  assert.ok(scanned > 1500, `expected a real scan, got ${scanned} files`);
  // Colocated suites outside src/tests/ must be inside the walk, not orphaned.
  const colocated = collectTestFiles(SCAN_ROOT).filter((f) => !f.includes(`${path.sep}tests${path.sep}`));
  assert.ok(colocated.length > 0, 'expected the walk to reach colocated portal tests');
  assert.deepEqual(
    violations.map((v) => `${path.relative(REPO_ROOT, v.file)}:${v.line}`),
    [],
  );
});
