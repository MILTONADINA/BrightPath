// Rebind reviewed classifications only when every old assertion is byte-identical.
// This does not classify new assertions or certify semantic replacement coverage.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import ts from 'typescript';
import { currentAssertionEvidence } from './b81-assertion-source.mjs';

const path = 'docs/evidence/b81-verdict-1220c-assertion-classification.json';
const review = JSON.parse(readFileSync(path, 'utf8'));
const inventory = JSON.parse(execFileSync(process.execPath,
  ['scripts/b81-verdict-assertion-inventory.mjs'], { encoding: 'utf8' }));
const id = (a) => `${a.file}:${a.start ?? a.base_start}:${a.end ?? a.base_end}`;
const classifications = new Map(review.assertions.map((a) => [id(a), a]));
assert.equal(classifications.size, review.assertions.length, 'duplicate classifications');
assert.deepEqual([...classifications.keys()].sort(), inventory.assertions.map(id).sort(),
  'changed assertion identities require independent classification');
const sources = new Map();
const assertions = inventory.assertions.map((a) => {
  if (!sources.has(a.file)) {
    const source = execFileSync('git', ['show', `${review.base}:${a.file}`], { encoding: 'utf8' });
    sources.set(a.file, ts.createSourceFile(a.file, source, ts.ScriptTarget.Latest, true,
      a.file.endsWith('.tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS));
  }
  const ast = sources.get(a.file);
  const matches = [];
  function visit(node) {
    if (ts.isExpressionStatement(node) &&
        ast.getLineAndCharacterOfPosition(node.getStart(ast)).line + 1 === a.start &&
        ast.getLineAndCharacterOfPosition(node.end).line + 1 === a.end) matches.push(node.getText(ast));
    ts.forEachChild(node, visit);
  }
  visit(ast);
  assert.deepEqual(matches, [a.assertion], `base assertion changed: ${id(a)}`);
  const classified = classifications.get(id(a));
  const replacement = {};
  if (classified.replacement_assertion !== undefined) {
    assert.equal(currentAssertionEvidence(a.file, classified.replacement_assertion).suppressions, 0,
      `current-source assertion contains a suppression: ${id(a)}`);
    replacement.replacement_origin = 'current-worktree';
  }
  return { ...classified, source_assertion: a.assertion,
    source_origin: 'historical-merge-base', ...replacement };
});
const updated = { ...review, base: inventory.base, reviewed_head: inventory.head,
  inventory_command: 'node scripts/b81-verdict-assertion-inventory.mjs', assertions };
if (!process.argv.includes('--write')) {
  console.log(JSON.stringify(updated, null, 2));
} else {
  writeFileSync(path, `${JSON.stringify(updated, null, 2)}\n`);
  console.log(`B81_ASSERTION_REGENERATED total=${assertions.length} old_base=${review.base} new_base=${inventory.base} source_equal=true`);
}
