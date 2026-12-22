// Reads complete Istanbul JSON (file-tool previews truncate long JSON lines).
// Fails before emitting any coverage claim if a new statement/function is uncovered.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';

const root = resolve(import.meta.dirname, '../..');
const base = JSON.parse(readFileSync(process.argv[2], 'utf8'));
const final = JSON.parse(readFileSync(process.argv[3], 'utf8'));
const directory = resolve(root, 'backend/src/auth/self-signup');
const sources = readdirSync(directory).filter((name) => name.endsWith('.ts') && !name.endsWith('.spec.ts') && !name.endsWith('.spec-helper.ts')).map((name) => resolve(directory, name));
sources.push(resolve(root, 'backend/src/auth/dto/signup-intent-person.dto.ts'));
for (const name of ['signup-person-confirmation.resolver.ts', 'signup-person-confirmation.template.ts']) sources.push(resolve(root, 'backend/src/communication/email/system-email/resolvers', name));
let statements = 0;
let functions = 0;
const uncovered = [];
for (const path of sources) {
  const coverage = final[path];
  assert.ok(coverage, `missing coverage: ${path}`);
  for (const [id, count] of Object.entries(coverage.s)) {
    statements++;
    if (count === 0) uncovered.push(`${path}:${coverage.statementMap[id].start.line}:statement`);
  }
  for (const [id, count] of Object.entries(coverage.f)) {
    functions++;
    if (count === 0) uncovered.push(`${path}:${coverage.fnMap[id].loc.start.line}:function`);
  }
}
assert.deepEqual(uncovered, []);
console.log(`PASS new production coverage: ${sources.length} files; ${statements}/${statements} statements; ${functions}/${functions} functions; uncovered changed statements/functions: 0`);
const totals = (data) => {
  const counts = Object.values(data).flatMap((coverage) => Object.values(coverage.s));
  return { covered: counts.filter((value) => value > 0).length, total: counts.length };
};
const percent = ({ covered, total }) => (Math.floor(covered * 10000 / total) / 100).toFixed(2);
const before = totals(base);
const after = totals(final);
assert.ok(after.covered / after.total >= before.covered / before.total);
console.log(`PASS bounded-selector statement coverage did not drop: base ${percent(before)}% (${before.covered}/${before.total}); final ${percent(after)}% (${after.covered}/${after.total})`);
console.log('NOTE diagnostic coverage is not whole-auth/communication or canonical backend coverage; no production floor was changed');
