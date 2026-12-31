import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const [beforePath, afterPath] = process.argv.slice(2);
assert(beforePath && afterPath, 'base and current coverage-final.json paths are required');
const before = JSON.parse(readFileSync(beforePath, 'utf8'));
const after = JSON.parse(readFileSync(afterPath, 'utf8'));
function summary(document) {
  const counts = Object.values(document).flatMap((file) => Object.values(file.s));
  assert(counts.length > 0, 'coverage corpus is empty');
  return { hit: counts.filter((count) => count > 0).length, total: counts.length };
}
const base = summary(before);
const current = summary(after);
assert(current.hit / current.total >= base.hit / base.total, 'module statement coverage dropped');
const changed = Object.entries(after).filter(([path]) => path.endsWith('/school-signup-trial.helper.ts'));
assert.equal(changed.length, 1, 'new source coverage is missing or ambiguous');
const source = changed[0][1];
const missingStatements = Object.entries(source.s).filter(([, count]) => count === 0);
const missingFunctions = Object.entries(source.f).filter(([, count]) => count === 0);
assert.deepEqual(missingStatements, [], 'uncovered changed statements');
assert.deepEqual(missingFunctions, [], 'uncovered changed functions');
console.log(`SIGNUP_COVERAGE base=${(100 * base.hit / base.total).toFixed(2)}%(${base.hit}/${base.total}) current=${(100 * current.hit / current.total).toFixed(2)}%(${current.hit}/${current.total})`);
console.log(`SIGNUP_CHANGED_COVERAGE statements=${Object.keys(source.s).length} functions=${Object.keys(source.f).length} uncovered_statements=0 uncovered_functions=0`);
