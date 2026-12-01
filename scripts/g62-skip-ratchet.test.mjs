// INV-VERIFY-075 / INV-VERIFY-001: real scanner and comparator, unchanged production floors.
import assert from 'node:assert/strict';
import test from 'node:test';
import { fixture, put, proof } from './g62-fixture.mjs';
import { compare, floorFailures, MIN_FILES, MIN_TOTAL_FILES, scan } from './check-skip-ratchet.mjs';
test('skip ratchet clean/fail/restore with complete surface corpus', (t) => {
  const root = fixture(t);
  const prefixes = { backend: 'backend', portal: 'apps/portal', flutter: 'apps/flutter',
    'dart-sdk': 'packages/dart-sdk', shared: 'packages/shared',
    'supabase-functions': 'supabase/functions', scripts: 'scripts' };
  const paths = [];
  for (const [surface, count] of Object.entries(MIN_FILES)) {
    for (let i = 0; i < count; i++) paths.push(`${prefixes[surface]}/fixture${i}.test.mjs`);
  }
  while (paths.length < MIN_TOTAL_FILES) paths.push(`backend/pad${paths.length}.test.mjs`);
  for (const path of paths) put(root, path, 'test("executes", () => {});\n');
  const baseline = { files: {}, surfaces: {} };
  proof(t, 'skip-ratchet', () => {
    const result = scan(root, paths, new Set());
    assert.deepEqual(floorFailures(result.scanned), []);
    const findings = compare(result, baseline);
    return { code: findings.length ? 1 : 0, output: findings.join('\n') };
  }, () => put(root, paths[0], `${['test', 'skip'].join('.')}('disabled', () => {});\n`),
  () => put(root, paths[0], 'test("executes", () => {});\n'), /skip\(s\) in a file with no baseline entry \(new skip\)/);
});
