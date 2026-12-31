import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { basename } from 'node:path';

// Coverage JSON contains long physical lines: file-tool line previews truncate
// them. Parse the machine artifact, never reconstruct JSON from those previews.
const [baseFile, currentFile] = process.argv.slice(2);
assert.ok(baseFile && currentFile, 'usage: node <this-file> <base-coverage-final.json> <current-coverage-final.json>');
function read(path) {
  const data = JSON.parse(readFileSync(path, 'utf8'));
  const modules = Object.values(data);
  assert.ok(modules.length > 80, 'coverage must represent the complete platform module');
  const statements = modules.flatMap(c => Object.values(c.s));
  return { data, hit: statements.filter(n => n > 0).length, total: statements.length };
}
const base = read(baseFile);
const current = read(currentFile);
for (const [label, c] of [['BASE', base], ['CURRENT', current]]) {
  console.log(`${label}_PLATFORM_STATEMENTS=${c.hit}/${c.total} (${(100 * c.hit / c.total).toFixed(8)}%)`);
}
assert.ok(current.hit / current.total >= base.hit / base.total, 'platform statement coverage must not decrease');
const changed = Object.entries(current.data).filter(([path]) => basename(path).startsWith('catalogue-'));
assert.deepEqual(changed.map(([path]) => basename(path)).sort(), [
  'catalogue-price-list-source.helper.ts', 'catalogue-publication-validation.helper.ts',
  'catalogue-publication-write.helper.ts', 'catalogue-publication.helper.ts',
  'catalogue-publication.service.ts', 'catalogue-publication.types.ts',
  'catalogue-publication-source.helper.ts',
].sort(), 'every executable publication file must be collected');
for (const [path, c] of changed) {
  const missing = Object.entries(c.s).filter(([, n]) => n === 0).map(([id]) => c.statementMap[id].start.line);
  const missingFunctions = Object.entries(c.f).filter(([, n]) => n === 0).map(([id]) => c.fnMap[id].name);
  console.log(`COVERAGE ${basename(path)}: uncovered_changed_lines=${JSON.stringify(missing)}; uncovered_functions=${JSON.stringify(missingFunctions)}`);
  assert.deepEqual(missing, []);
  assert.deepEqual(missingFunctions, []);
}
console.log('PASS: platform statement coverage does not decrease; every added statement and function is covered');
