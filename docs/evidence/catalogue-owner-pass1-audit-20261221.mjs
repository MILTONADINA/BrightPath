#!/usr/bin/env node
// Read-only, source-bound handoff audit. Not a gate or a release receipt.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { createHash } from 'node:crypto';
import { resolve, dirname, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const base = '7f92c3c9d43ec8bbc4dce826f84792519215db7b';
const git = (...args) => execFileSync('git', args, { cwd: root, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
const source = (path) => readFileSync(resolve(root, path), 'utf8');
const before = (path) => git('show', `${base}:${path}`);
const req = createRequire(resolve(root, 'backend/package.json'));
const ts = req('typescript');
const entryPath = 'backend/src/release-catalogue/release-catalogue.entries.ts';
const baselinePath = 'backend/release-catalogue-unmapped.baseline';
function entries(text) {
  const module = { exports: {} };
  const output = ts.transpileModule(text, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 } }).outputText;
  vm.runInNewContext(output, { module, exports: module.exports, require: () => { throw new Error('runtime import forbidden'); } });
  return Array.from(module.exports.RELEASE_CATALOGUE_ENTRIES);
}
const oldEntries = entries(before(entryPath));
const current = entries(source(entryPath));
const oldIds = new Set(oldEntries.map((entry) => entry.catalogue_operation_id));
const added = current.filter((entry) => !oldIds.has(entry.catalogue_operation_id));
const oldLines = new Set(before(baselinePath).trimEnd().split('\n'));
const lines = new Set(source(baselinePath).trimEnd().split('\n'));
const removed = [...oldLines].filter((line) => !lines.has(line));
const grown = [...lines].filter((line) => !oldLines.has(line));
assert.equal(added.length, 5);
assert.equal(grown.length, 0);
assert.deepEqual(removed.sort(), added.map((entry) => entry.binding).sort());
for (const entry of added) console.log(`ENTRY_ADDED ${entry.binding} | ${entry.catalogue_operation_id} | ${entry.scope_kind} | ${entry.authentication_class}`);
console.log(`CATALOGUE_DELTA entries_before=${oldEntries.length} entries_after=${current.length} baseline_before=${oldLines.size} baseline_after=${lines.size} removed=${removed.length} added=${grown.length}`);
for (const line of removed) console.log(`BASELINE_REMOVED ${line}`);
const sha = (text) => createHash('sha256').update(text).digest('hex');
console.log(`PROFILE_R2_SOURCE ${entryPath} base_sha256=${sha(before(entryPath))} current_sha256=${sha(source(entryPath))}`);
for (const path of ['backend/src/release-authority/production-mode-admission-census.spec.ts', 'backend/src/release-catalogue/release-catalogue-list-paging.census.spec.ts', 'backend/openapi.json', 'backend/operation-catalogue.json', 'scripts/check-release-catalogue.mjs', 'docs/security/inventories/crypto-inventory.json']) {
  assert.equal(source(path), before(path));
  console.log(`INHERITED_INPUT_UNCHANGED ${path}`);
}
const results = JSON.parse(readFileSync('/Users/milton/.hermes/cache/scratch/catalogue-owner-pass1-restored-jest.json', 'utf8'));
for (const suffix of ['catalogue-shell-own.http.spec.ts', 'first-school-platform-execution.spec.ts', 'catalogue-owner-boundaries.spec.ts', 'release-operation-disabled.census.G5.5.spec.ts', 'response-projection-route-wide.spec.ts']) {
  const result = results.testResults.find((row) => row.name.endsWith(suffix));
  assert.ok(result, suffix);
  const failed = result.assertionResults.filter((row) => row.status === 'failed').length;
  const passed = result.assertionResults.filter((row) => row.status === 'passed').length;
  assert.equal(failed, 0);
  console.log(`RESTORED_RESULT ${suffix} passed=${passed} failed=${failed}`);
}
for (const [label, path] of [['base', '/Users/milton/.hermes/cache/scratch/catalogue-owner-pass1-base-coverage/coverage-final.json'], ['restored', '/Users/milton/.hermes/cache/scratch/catalogue-owner-pass1-restored-coverage/coverage-final.json']]) {
  const coverage = JSON.parse(readFileSync(path, 'utf8'));
  for (const module of ['release-catalogue', 'release-authority']) {
    const files = Object.entries(coverage).filter(([file]) => file.includes(`/src/${module}/`));
    const statements = files.flatMap(([, file]) => Object.values(file.s));
    const functions = files.flatMap(([, file]) => Object.values(file.f));
    const covered = statements.filter((count) => count > 0).length;
    console.log(`MODULE_COVERAGE ${label} ${module} statements=${covered}/${statements.length} percent=${(100 * covered / statements.length).toFixed(4)} functions=${functions.filter((count) => count > 0).length}/${functions.length}`);
  }
  if (label === 'restored') {
    const diff = git('diff', '--unified=0', base, '--', 'backend/src/release-authority/release-authority-execution-registry.helper.ts');
    const changed = new Set();
    for (const match of diff.matchAll(/^@@[^+]*\+(\d+)(?:,(\d+))? @@/gm)) {
      const start = Number(match[1]);
      const length = match[2] === undefined ? 1 : Number(match[2]);
      for (let line = start; line < start + length; line++) changed.add(line);
    }
    for (const suffix of ['release-authority-execution-registry.helper.ts', 'first-school-platform-execution.helper.ts']) {
      const [file, counts] = Object.entries(coverage).find(([file]) => file.endsWith('/' + suffix));
      const uncovered = Object.entries(counts.statementMap).filter(([id, loc]) => counts.s[id] === 0 && (suffix.startsWith('first-school') || [...changed].some((line) => loc.start.line <= line && line <= loc.end.line))).map(([, loc]) => loc.start.line);
      assert.deepEqual(uncovered, []);
      console.log(`CHANGED_STATEMENTS ${relative(root, file)} uncovered=${JSON.stringify(uncovered)}`);
    }
  }
}
assert.ok(source('backend/src/release-authority/first-school-platform-execution.helper.ts').includes('principal.revoked ||'));
console.log('PASS catalogue-owner-pass1 source audit: five exact additions, shrink-only baseline, restored tests and changed-statement coverage verified');
