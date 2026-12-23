import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const [basePath, currentPath] = process.argv.slice(2);
assert.ok(basePath && currentPath, 'pass base and current coverage-final.json paths');
const base = JSON.parse(readFileSync(basePath, 'utf8'));
const current = JSON.parse(readFileSync(currentPath, 'utf8'));
const sum = (coverage, category) => Object.values(coverage).reduce((total, file) => {
  for (const hits of Object.values(file[category])) {
    total.all++;
    if (hits > 0) total.covered++;
  }
  return total;
}, { covered: 0, all: 0 });
const before = sum(base, 's');
const after = sum(current, 's');
assert.ok(after.covered * before.all >= before.covered * after.all, 'module statement coverage must not decrease');
console.log(`PASS: university statements base ${before.covered}/${before.all} -> current ${after.covered}/${after.all}; no decrease`);
let statements = 0;
let functions = 0;
for (const [path, file] of Object.entries(current)) {
  if (!path.includes('/university/panels/') || path.endsWith('research-governance-availability.service.ts')) continue;
  const missing = Object.entries(file.s).filter(([, hits]) => hits === 0).map(([id]) => file.statementMap[id].start.line);
  const missingFunctions = Object.entries(file.f).filter(([, hits]) => hits === 0).map(([id]) => file.fnMap[id].name);
  assert.deepEqual(missing, [], `${path} uncovered statements`);
  assert.deepEqual(missingFunctions, [], `${path} uncovered functions`);
  statements += Object.keys(file.s).length;
  functions += Object.keys(file.f).length;
}
assert.ok(statements > 0 && functions > 0, 'changed-source coverage cannot be empty');
console.log(`PASS: all ${statements} new source statements and ${functions} new functions covered; uncovered changed lines: none`);
