// Spec clause: INV-VERIFY-062 (every registered scripts/**/*.test.mjs is executed by its gate; a
// proof that cannot load in its gate's environment is a vacuous registration).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { builtinModules } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// The workflow-guards job (.github/workflows/workflow-guard-tests.yml) installs ONLY backend
// dependencies (`npm ci` in backend/). A bare package specifier in a scripts/ file resolves through
// the repository root's node_modules, which that job never creates, so the proof dies with
// ERR_MODULE_NOT_FOUND on the runner while passing on any developer checkout (2026-12-17:
// scripts/session-custody-store-scan.test.mjs `import ts from 'typescript'`). Every file a
// `run_proof` line there executes, and every local module it imports, must therefore use only
// node: builtins; a package is loaded through createRequire(<repo>/backend/package.json), as
// scripts/session-custody-ts-helper.mjs does.
const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const WORKFLOW = '.github/workflows/workflow-guard-tests.yml';
const BUILTINS = new Set(builtinModules.flatMap((m) => [m, `node:${m}`]));

export function runProofFiles(workflowText) {
  return [...workflowText.matchAll(/^\s*run_proof\s+(\S+\.m?js)\s+\d+\s*$/gm)].map((m) => m[1]);
}

// Static imports and re-exports: they resolve when the module LOADS, so one missing package
// fails every test in the file before any runs. A lazy `await import('x')` or createRequire call
// resolves only on the path that executes it, where a missing package is an ordinary visible test
// failure; generated child-process source (template strings) is not resolved here at all.
export function specifiers(source) {
  const out = [];
  const patterns = [
    /^\s*(?:import|export)\s[^'"`;]*?\bfrom\s*['"]([^'"]+)['"]/gm,
    /^\s*import\s*['"]([^'"]+)['"]/gm,
  ];
  for (const re of patterns) for (const m of source.matchAll(re)) out.push(m[1]);
  return out;
}

export const isBare = (spec) => !spec.startsWith('.') && !spec.startsWith('/') && !spec.startsWith('data:') && !spec.startsWith('file:');

// Walks local imports from each entry; returns [{ file, spec }] for every non-builtin bare specifier.
export function bareImports(entries, read = (rel) => readFileSync(path.join(REPO, rel), 'utf8'), exists = (rel) => existsSync(path.join(REPO, rel))) {
  const seen = new Set();
  const offenders = [];
  const queue = [...entries];
  while (queue.length) {
    const rel = queue.shift();
    if (seen.has(rel)) continue;
    seen.add(rel);
    for (const spec of specifiers(read(rel))) {
      if (isBare(spec)) {
        if (!BUILTINS.has(spec)) offenders.push({ file: rel, spec });
        continue;
      }
      if (!spec.startsWith('.')) continue;
      const next = path.posix.normalize(path.posix.join(path.posix.dirname(rel), spec));
      if (/\.m?js$/.test(next) && exists(next)) queue.push(next);
    }
  }
  return { offenders, scanned: seen.size };
}

test('fixture: a bare package import anywhere in the import graph is flagged', () => {
  const files = {
    'scripts/a.test.mjs': "import { x } from './lib.mjs';\nimport assert from 'node:assert/strict';\n",
    'scripts/lib.mjs': "import ts from 'typescript';\nexport { default as y } from 'pg';\nimport 'yaml';\n",
  };
  const { offenders } = bareImports(['scripts/a.test.mjs'], (r) => files[r], (r) => r in files);
  assert.deepEqual(offenders.map((o) => o.spec).sort(), ['pg', 'typescript', 'yaml']);
  assert.ok(offenders.every((o) => o.file === 'scripts/lib.mjs'));
});

test('fixture: builtins, relative imports and backend createRequire loads are accepted', () => {
  const files = {
    'scripts/b.test.mjs': [
      "import { test } from 'node:test';",
      "import fs from 'fs';",
      "import { createRequire } from 'node:module';",
      "import { h } from './h.mjs';",
      "const ts = createRequire(path.join(REPO_ROOT, 'backend', 'package.json'))('typescript');",
    ].join('\n'),
    'scripts/h.mjs': "import path from 'node:path';\nexport const h = 1;\n",
  };
  const { offenders, scanned } = bareImports(['scripts/b.test.mjs'], (r) => files[r], (r) => r in files);
  assert.deepEqual(offenders, []);
  assert.equal(scanned, 2);
});

test('every workflow-guards run_proof file loads without root node_modules', () => {
  const entries = runProofFiles(readFileSync(path.join(REPO, WORKFLOW), 'utf8'));
  // Non-vacuous: the step must still list its proofs, and this file must be one of them.
  assert.ok(entries.length >= 30, `only ${entries.length} run_proof entries parsed from ${WORKFLOW}`);
  assert.ok(entries.includes('scripts/workflow-guards-dependency-scope.test.mjs'));
  const { offenders } = bareImports(entries);
  assert.deepEqual(
    offenders.map((o) => `${o.file}: '${o.spec}'`),
    [],
    'load packages via createRequire(<repo>/backend/package.json) instead of a bare import'
  );
});
