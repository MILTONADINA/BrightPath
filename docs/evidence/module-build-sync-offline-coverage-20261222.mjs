// Run after the identical bounded Jest selector on base and changed tree.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join, relative } from 'node:path';

const base = JSON.parse(readFileSync(join(process.env.TMPDIR, 'cov-sync-offline-base-d90b8b9/coverage-final.json'), 'utf8'));
const changed = JSON.parse(readFileSync(join(process.env.TMPDIR, 'cov-sync-offline-change-d90b8b9/coverage-final.json'), 'utf8'));
for (const module of ['offline', 'sync', 'record-boundaries']) {
  function counts(coverage) {
    const statements = Object.entries(coverage).filter(([path]) => path.includes(`/backend/src/${module}/`)).flatMap(([, file]) => Object.values(file.s));
    return [statements.filter(n => n > 0).length, statements.length];
  }
  const [oldHit, oldTotal] = counts(base);
  const [hit, total] = counts(changed);
  assert.ok(oldTotal > 0 && total > 0);
  assert.ok(hit * oldTotal >= oldHit * total, `Statement coverage fell for ${module}`);
  console.log(`MODULE_COVERAGE_PASS: ${module} base=${(100*oldHit/oldTotal).toFixed(6)}% (${oldHit}/${oldTotal}) changed=${(100*hit/total).toFixed(6)}% (${hit}/${total})`);
}
const diff = execFileSync('git', ['diff', '--cached', '--unified=0', 'd90b8b9a6e', '--', 'backend/src'], {encoding:'utf8'});
const changedLines = new Map();
let file;
for (const line of diff.split('\n')) {
  if (line.startsWith('+++ b/')) { file = line.slice(6); changedLines.set(file, new Set()); }
  const match = line.match(/^@@ -\d+(?:,\d+)? \+(\d+)(?:,(\d+))? @@/);
  if (!match || !file) continue;
  const start = Number(match[1]); const length = match[2] === undefined ? 1 : Number(match[2]);
  for (let i = start; i < start + length; i++) changedLines.get(file).add(i);
}
const uncovered = [];
let checked = 0;
for (const [path, coverage] of Object.entries(changed)) {
  const name = relative(process.cwd(), path);
  const lines = changedLines.get(name);
  if (!lines || name.endsWith('.spec-helper.ts') || name.endsWith('.spec.ts')) continue;
  checked++;
  const touches = loc => [...lines].some(line => line >= loc.start.line && line <= loc.end.line);
  for (const [id, loc] of Object.entries(coverage.statementMap)) if (touches(loc) && coverage.s[id] === 0) uncovered.push(`${name}:${loc.start.line} statement`);
  for (const [id, fn] of Object.entries(coverage.fnMap)) if (touches(fn.loc) && coverage.f[id] === 0) uncovered.push(`${name}:${fn.loc.start.line} function`);
}
assert.equal(checked,6,'Exactly the six changed non-test source files must be compared');
assert.deepEqual(uncovered,[]);
console.log('CHANGED_COVERAGE_PASS: six changed source files; uncovered changed statements/functions: none');
