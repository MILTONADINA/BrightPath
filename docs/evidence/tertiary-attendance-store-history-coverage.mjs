import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const [basePath, candidatePath] = process.argv.slice(2);
assert.ok(basePath && candidatePath, 'Supply base and candidate coverage-final.json');
const base = JSON.parse(readFileSync(basePath, 'utf8'));
const candidate = JSON.parse(readFileSync(candidatePath, 'utf8'));
const totals = coverage => Object.values(coverage).reduce((out, file) => {
  const counts = Object.values(file.s);
  out.covered += counts.filter(count => count > 0).length;
  out.total += counts.length;
  return out;
}, { covered: 0, total: 0 });
const before = totals(base);
const after = totals(candidate);
assert.ok(after.covered * before.total >= before.covered * after.total, 'Touched module statement coverage must not decrease');
console.log(`BASE statement coverage=${before.covered}/${before.total}`);
console.log(`FINAL statement coverage=${after.covered}/${after.total}`);
const entry = Object.entries(candidate).find(([path]) => path.endsWith('/tertiary-attendance-prisma-history.helper.ts'));
assert.ok(entry, 'New helper must appear in coverage');
const [, file] = entry;
assert.ok(Object.keys(file.s).length > 0);
assert.ok(Object.keys(file.f).length > 0);
for (const [id, count] of Object.entries(file.s)) {
  assert.ok(count > 0, `New statement at line ${file.statementMap[id].start.line} is uncovered`);
}
for (const [id, count] of Object.entries(file.f)) {
  assert.ok(count > 0, `New function ${file.fnMap[id].name} is uncovered`);
}
console.log(`PASS new helper coverage: statements=${Object.keys(file.s).length}; functions=${Object.keys(file.f).length}; uncovered changed statements=0; uncovered changed functions=0`);
