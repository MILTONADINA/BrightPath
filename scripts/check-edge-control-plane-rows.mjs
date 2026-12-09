#!/usr/bin/env node
// INV-VERIFY-090 (catalogue completeness) extension, row 84c: every Edge
// Function and every control-plane operation enumerated from SOURCE must have a
// typed release-catalogue row (RELEASE_CATALOGUE_ENTRIES, binding === its
// operation id, e.g. `edge:health`), or be named in the shrink-only allowlist
// scripts/edge-control-plane-rows.allowlist.json.
//
// Shrink-only is enforced against the merge base, not against the file itself:
// the allowlist of `git merge-base origin/dev HEAD` is the ceiling (ids and
// count). When the file does not exist at the base, the CURRENT list is the
// ceiling and the checker says so. Editing the ids and the recorded ceiling in
// one change therefore no longer passes.
//
// Fails (exit 1) when
//   - the walk is empty (no Edge Function, or no control-plane operation);
//   - an operation has neither a row nor an allowlist entry (NO_ROW);
//   - an allowlist entry names an operation that no longer exists (STALE);
//   - an allowlisted operation already has a row (ROW_EXISTS: remove the entry);
//   - the allowlist repeats an id (DUPLICATE) or exceeds its ceiling
//     (GROWN): the ceiling is the count when the check was introduced and only
//     ever shrinks with the list;
//   - an id is present that the base allowlist did not have (GROWN_VS_BASE), or
//     the recorded ceiling is higher than the base ceiling (CEILING_RAISED).
// Gate [6] (backend/operation-catalogue.json and release-catalogue checks) is
// unchanged. No network, no secrets, no application code executed.
//
// `--selftest` (INV-VERIFY-001, gate [86] order rule) writes a table of
// hostile allowlist/catalogue-entry files to a temp dir, loads them through the
// real loaders, and requires each to fail with exactly its one defect (plus a
// schema-broken allowlist the loader must refuse), while the clean cases pass.
// It runs before the gate certifies the real tree.
//
// Usage:
//   node scripts/check-edge-control-plane-rows.mjs --selftest
//   node scripts/check-edge-control-plane-rows.mjs

import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

import { compareIdentityDebt, compareScalarDebt } from './shrink-only-ratchet.mjs';
import { enumerateOperations } from './generate-operation-catalogue.mjs';
import { ENTRIES_RELATIVE_PATH, loadCatalogueEntries } from './check-release-catalogue.mjs';
import { runGuardRemovalSelftest } from './revert-proof-fixture.mjs';

const SCRIPT_DIR = dirname(fileURLToPath(import.meta.url));
export const DEFAULT_ROOT = resolve(SCRIPT_DIR, '..');
export const ALLOWLIST_RELATIVE_PATH = 'scripts/edge-control-plane-rows.allowlist.json';
export const ALLOWLIST_SCHEMA = 'brightpath.edge-control-plane-rows-allowlist.v1';
const SURFACES = ['edge-function', 'control-plane'];

/**
 * Pure verdict. `operations`: {id, surface}; `rowBindings`: Set; `allowlist`:
 * {ceiling, ids}; `baseAllowlist`: the merge-base allowlist {ceiling, ids}, or
 * null/undefined when none exists (the current list is then the ceiling).
 */
export function checkEdgeControlPlaneRows(
  operations,
  rowBindings,
  allowlist,
  baseAllowlist = null
) {
  const failures = [];
  // No base file: the current list is the ceiling (nothing can be newer than itself).
  if (baseAllowlist) {
    for (const item of compareIdentityDebt(allowlist.ids, baseAllowlist.ids).regressions) {
      failures.push({ defect: 'GROWN_VS_BASE', subject: item });
    }
    if (Number.isInteger(allowlist.ceiling)) {
      for (const item of compareScalarDebt(allowlist.ceiling, baseAllowlist.ceiling).regressions) {
        failures.push({ defect: 'CEILING_RAISED', subject: item });
      }
    }
  }
  const scoped = operations.filter((op) => SURFACES.includes(op.surface));
  for (const surface of SURFACES) {
    if (!scoped.some((op) => op.surface === surface)) {
      failures.push({ defect: 'EMPTY_WALK', subject: surface });
    }
  }
  const ids = new Set(scoped.map((op) => op.id));
  const listed = new Set();
  for (const id of allowlist.ids) {
    if (listed.has(id)) failures.push({ defect: 'DUPLICATE', subject: id });
    listed.add(id);
    if (!ids.has(id)) failures.push({ defect: 'STALE', subject: id });
    else if (rowBindings.has(id)) failures.push({ defect: 'ROW_EXISTS', subject: id });
  }
  if (!Number.isInteger(allowlist.ceiling) || allowlist.ids.length > allowlist.ceiling) {
    failures.push({ defect: 'GROWN', subject: `${allowlist.ids.length} > ${allowlist.ceiling}` });
  }
  for (const id of [...ids].sort()) {
    if (!rowBindings.has(id) && !listed.has(id)) failures.push({ defect: 'NO_ROW', subject: id });
  }
  return { ok: failures.length === 0, failures, checked: scoped.length };
}

export function loadAllowlist(path) {
  const doc = JSON.parse(readFileSync(path, 'utf8'));
  if (doc.schema !== ALLOWLIST_SCHEMA || !Array.isArray(doc.ids)) {
    throw new Error(`unrecognized allowlist schema in ${path}`);
  }
  return doc;
}

/** Allowlist at the merge base with origin/dev, or null when the file is absent there. */
export function loadBaseAllowlist(root, baseRef = 'origin/dev') {
  const git = (args) =>
    execFileSync('git', args, { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
  const mergeBase = git(['merge-base', baseRef, 'HEAD']).trim();
  try {
    git(['cat-file', '-e', `${mergeBase}:${ALLOWLIST_RELATIVE_PATH}`]);
  } catch {
    return null;
  }
  const doc = JSON.parse(git(['show', `${mergeBase}:${ALLOWLIST_RELATIVE_PATH}`]));
  if (doc.schema !== ALLOWLIST_SCHEMA || !Array.isArray(doc.ids)) {
    throw new Error(`unrecognized allowlist schema at merge base ${mergeBase}`);
  }
  return doc;
}

const SELFTEST_OPS = [
  { id: 'edge:selftest-a', surface: 'edge-function' },
  { id: 'edge:selftest-b', surface: 'edge-function' },
  { id: 'control-plane:selftest.admit', surface: 'control-plane' },
  { id: 'backend:GET /api/v1/selftest', surface: 'backend-http' },
];
const SELFTEST_ALL = ['edge:selftest-a', 'edge:selftest-b', 'control-plane:selftest.admit'];
const allowDoc = (ids, ceiling = ids.length) => ({ schema: ALLOWLIST_SCHEMA, ceiling, ids });

/**
 * Each case: operations, row bindings (written as a catalogue-entries .ts file),
 * allowlist and optional base allowlist (written as JSON), and the exact defect
 * set expected (`[]` = must pass, `'LOAD'` = the loader must refuse the file).
 */
export const SELFTEST_CASES = [
  {
    name: 'clean: every operation allowlisted',
    ops: SELFTEST_OPS,
    rows: [],
    allow: allowDoc(SELFTEST_ALL),
    base: allowDoc(SELFTEST_ALL),
    expect: [],
  },
  {
    name: 'clean: a row instead of an allowlist entry, shrunk below base',
    ops: SELFTEST_OPS,
    rows: ['edge:selftest-a'],
    allow: allowDoc(SELFTEST_ALL.slice(1)),
    base: allowDoc(SELFTEST_ALL),
    expect: [],
  },
  {
    name: 'clean: no allowlist at the merge base',
    ops: SELFTEST_OPS,
    rows: [],
    allow: allowDoc(SELFTEST_ALL),
    base: null,
    expect: [],
  },
  {
    name: 'hostile: Edge Function with no row and no entry',
    ops: [...SELFTEST_OPS, { id: 'edge:selftest-new', surface: 'edge-function' }],
    rows: [],
    allow: allowDoc(SELFTEST_ALL),
    base: allowDoc(SELFTEST_ALL),
    expect: ['NO_ROW'],
  },
  {
    name: 'hostile: control-plane op with no row and no entry',
    ops: [...SELFTEST_OPS, { id: 'control-plane:selftest.new', surface: 'control-plane' }],
    rows: [],
    allow: allowDoc(SELFTEST_ALL),
    base: allowDoc(SELFTEST_ALL),
    expect: ['NO_ROW'],
  },
  {
    name: 'hostile: entry for a removed operation',
    ops: SELFTEST_OPS,
    rows: [],
    allow: allowDoc([...SELFTEST_ALL, 'edge:selftest-gone']),
    base: null,
    expect: ['STALE'],
  },
  {
    name: 'hostile: allowlisted operation already has a row',
    ops: SELFTEST_OPS,
    rows: ['edge:selftest-a'],
    allow: allowDoc(SELFTEST_ALL),
    base: allowDoc(SELFTEST_ALL),
    expect: ['ROW_EXISTS'],
  },
  {
    name: 'hostile: repeated allowlist id',
    ops: SELFTEST_OPS,
    rows: [],
    allow: allowDoc([...SELFTEST_ALL, 'edge:selftest-a']),
    base: null,
    expect: ['DUPLICATE'],
  },
  {
    name: 'hostile: allowlist longer than its ceiling',
    ops: SELFTEST_OPS,
    rows: [],
    allow: allowDoc(SELFTEST_ALL, 2),
    base: null,
    expect: ['GROWN'],
  },
  {
    name: 'hostile: non-integer ceiling',
    ops: SELFTEST_OPS,
    rows: [],
    allow: allowDoc(SELFTEST_ALL, '3'),
    base: null,
    expect: ['GROWN'],
  },
  {
    name: 'hostile: id absent from the base allowlist',
    ops: SELFTEST_OPS,
    rows: ['edge:selftest-b'],
    allow: allowDoc(['edge:selftest-a', 'control-plane:selftest.admit'], 3),
    base: allowDoc(['edge:selftest-b', 'control-plane:selftest.admit'], 3),
    expect: ['GROWN_VS_BASE'],
  },
  {
    name: 'hostile: ceiling raised above the base',
    ops: SELFTEST_OPS,
    rows: [],
    allow: allowDoc(SELFTEST_ALL, 4),
    base: allowDoc(SELFTEST_ALL, 3),
    expect: ['CEILING_RAISED'],
  },
  {
    name: 'hostile: empty Edge Function walk',
    ops: SELFTEST_OPS.filter((op) => op.surface !== 'edge-function'),
    rows: [],
    allow: allowDoc(['control-plane:selftest.admit']),
    base: null,
    expect: ['EMPTY_WALK'],
  },
  {
    name: 'hostile: empty control-plane walk',
    ops: SELFTEST_OPS.filter((op) => op.surface !== 'control-plane'),
    rows: [],
    allow: allowDoc(['edge:selftest-a', 'edge:selftest-b']),
    base: null,
    expect: ['EMPTY_WALK'],
  },
  {
    name: 'hostile: allowlist with a foreign schema',
    ops: SELFTEST_OPS,
    rows: [],
    allow: { ...allowDoc(SELFTEST_ALL), schema: 'other.v1' },
    base: null,
    expect: 'LOAD',
  },
];

function classifySelftestCase(dir, index, testCase) {
  const allowPath = join(dir, `allow-${index}.json`);
  const basePath = join(dir, `base-${index}.json`);
  const entriesPath = join(dir, `entries-${index}.ts`);
  writeFileSync(allowPath, JSON.stringify(testCase.allow));
  if (testCase.base) writeFileSync(basePath, JSON.stringify(testCase.base));
  const rows = testCase.rows.map((binding) => ({
    catalogue_operation_id: `selftest.${binding}`,
    binding,
  }));
  writeFileSync(entriesPath, `export const RELEASE_CATALOGUE_ENTRIES = ${JSON.stringify(rows)};\n`);
  let allowlist;
  try {
    allowlist = loadAllowlist(allowPath);
  } catch {
    return 'LOAD';
  }
  const bindings = new Set(loadCatalogueEntries(entriesPath, DEFAULT_ROOT).map((e) => e.binding));
  const verdict = checkEdgeControlPlaneRows(
    testCase.ops,
    bindings,
    allowlist,
    testCase.base ? loadAllowlist(basePath) : null
  );
  if (verdict.ok !== (verdict.failures.length === 0)) return 'INCONSISTENT_OK';
  return [...new Set(verdict.failures.map((f) => f.defect))].sort();
}

/** Returns the number of misclassified cases (0 = the detectors are live). */
export function selftest(write = (line) => process.stdout.write(`${line}\n`)) {
  const dir = mkdtempSync(join(tmpdir(), 'bp-edge-control-plane-rows-'));
  let wrong = 0;
  try {
    SELFTEST_CASES.forEach((testCase, index) => {
      const got = classifySelftestCase(dir, index, testCase);
      if (JSON.stringify(got) !== JSON.stringify(testCase.expect)) {
        write(
          `SELFTEST FAIL: ${testCase.name}: expected ${JSON.stringify(testCase.expect)}, got ${JSON.stringify(got)}`
        );
        wrong += 1;
      }
    });
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
  write(
    wrong === 0
      ? `edge-control-plane-rows selftest: PASS (${SELFTEST_CASES.length} cases)`
      : `edge-control-plane-rows selftest: FAIL (${wrong} misclassified)`
  );
  return wrong;
}

export function main(root = DEFAULT_ROOT, argv = []) {
  if (argv[0] === '--selftest') {
    if (argv.length !== 1) throw new Error('usage: --selftest takes no arguments');
    if (selftest() !== 0) return 1;
    return runGuardRemovalSelftest(
      new URL('./edge-control-plane-rows.test.mjs', import.meta.url),
      'G6.2 catalogue enforcement removal fails the existing NO_ROW assertion and restores'
    );
  }
  if (argv.length) throw new Error(`unknown arguments: ${argv.join(' ')}`);
  const operations = enumerateOperations(root);
  const rows = loadCatalogueEntries(join(root, ENTRIES_RELATIVE_PATH), root);
  const baseAllowlist = loadBaseAllowlist(root);
  if (!baseAllowlist) {
    process.stdout.write(
      'edge-control-plane-rows: allowlist absent at the merge base; the CURRENT list is the ceiling\n'
    );
  }
  const verdict = checkEdgeControlPlaneRows(
    operations,
    new Set(rows.map((e) => e.binding)),
    loadAllowlist(join(root, ALLOWLIST_RELATIVE_PATH)),
    baseAllowlist
  );
  for (const f of verdict.failures)
    process.stderr.write(`edge-control-plane-rows: ${f.defect} ${f.subject}\n`);
  process.stdout.write(
    `edge-control-plane-rows: checked=${verdict.checked} failures=${verdict.failures.length}\n`
  );
  return verdict.ok ? 0 : 1;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  try {
    process.exitCode = main(DEFAULT_ROOT, process.argv.slice(2));
  } catch (error) {
    process.stderr.write(
      `edge-control-plane-rows: ERROR ${error instanceof Error ? error.message : String(error)}\n`
    );
    process.exitCode = 1;
  }
}
