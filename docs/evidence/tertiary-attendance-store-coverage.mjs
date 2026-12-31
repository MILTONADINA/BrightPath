import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';

const [basePath, candidatePath] = process.argv.slice(2);
assert.ok(basePath && candidatePath, 'Supply baseline and candidate coverage-final.json');
const base = JSON.parse(readFileSync(basePath, 'utf8'));
const candidate = JSON.parse(readFileSync(candidatePath, 'utf8'));
const totals = (coverage) => Object.values(coverage).reduce((out, file) => {
  const counts = Object.values(file.s);
  out.covered += counts.filter((count) => count > 0).length;
  out.total += counts.length;
  return out;
}, { covered: 0, total: 0 });
const before = totals(base);
const after = totals(candidate);
assert.ok(after.covered * before.total >= before.covered * after.total,
  'Touched module statement coverage must not decrease');
console.log(`BASE statement coverage=${before.covered}/${before.total}`);
console.log(`FINAL statement coverage=${after.covered}/${after.total}`);

const diff = execFileSync('git', ['diff', '--unified=0', '5e29659520', '--',
  'backend/src/tertiary-attendance/tertiary-attendance-signal-decision.helper.ts'],
  { encoding: 'utf8' });
const changed = new Set();
for (const hunk of diff.matchAll(/^@@ .* \+(\d+)(?:,(\d+))? @@/gm)) {
  const start = Number(hunk[1]);
  const count = hunk[2] === undefined ? 1 : Number(hunk[2]);
  for (let line = start; line < start + count; line++) changed.add(line);
}
assert.ok(changed.size > 0, 'Expected changed helper lines');
const entry = Object.entries(candidate).find(([path]) =>
  path.endsWith('/tertiary-attendance-signal-decision.helper.ts'));
assert.ok(entry, 'Changed helper must appear in coverage');
const [, file] = entry;
let checked = 0;
for (const [id, span] of Object.entries(file.statementMap)) {
  if (!changed.has(span.start.line)) continue;
  checked++;
  assert.ok(file.s[id] > 0, `Changed statement at line ${span.start.line} is uncovered`);
}
assert.ok(checked > 0, 'Expected executable changed statements');
console.log(`PASS changed statements covered=${checked}; uncovered changed statements=0`);
