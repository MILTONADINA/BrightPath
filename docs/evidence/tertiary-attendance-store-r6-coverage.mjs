import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const [before, after] = process.argv.slice(2).map(path => JSON.parse(readFileSync(path, 'utf8')));
const total = coverage => Object.values(coverage).reduce((sum, file) => {
  const hits = Object.values(file.s); return { hit: sum.hit + hits.filter(n => n > 0).length, all: sum.all + hits.length };
}, { hit: 0, all: 0 });
const base = total(before), final = total(after);
assert.ok(base.all > 0 && final.all > base.all);
assert.ok(final.hit * base.all >= base.hit * final.all);
console.log(`BASE statement coverage=${base.hit}/${base.all}`);
console.log(`FINAL statement coverage=${final.hit}/${final.all}`);
let statements = 0, functions = 0;
for (const name of ['batches', 'values', 'evidence', 'reads']) {
  const suffix = `/tertiary-attendance-prisma-${name}.helper.ts`;
  const matches = Object.entries(after).filter(([path]) => path.endsWith(suffix));
  assert.equal(matches.length, 1);
  const [, file] = matches[0];
  assert.ok(Object.keys(file.s).length > 0 && Object.keys(file.f).length > 0);
  assert.deepEqual(Object.entries(file.s).filter(([, n]) => n === 0).map(([id]) => file.statementMap[id]), []);
  assert.deepEqual(Object.entries(file.f).filter(([, n]) => n === 0).map(([id]) => file.fnMap[id]), []);
  statements += Object.keys(file.s).length; functions += Object.keys(file.f).length;
}
console.log(`PASS new component coverage: statements=${statements}; functions=${functions}; uncovered changed statements=0; uncovered changed functions=0`);
