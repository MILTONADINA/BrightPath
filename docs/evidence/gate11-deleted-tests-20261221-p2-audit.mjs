// Recheck partition-2 declaration inventories, every reviewed disposition, restored assertions,
// deterministic folded sample, source preservation and the phantom-method reasons.
// Run from the repository root; no files are written and no services are contacted.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, relative, resolve } from 'node:path';
const repo = process.cwd();
const require = createRequire(resolve(repo, 'package.json'));
const ts = require('typescript');
function rootName(expression) {
  if (ts.isIdentifier(expression)) return expression.text;
  if (ts.isPropertyAccessExpression(expression)) return rootName(expression.expression);
  if (ts.isCallExpression(expression)) return rootName(expression.expression);
  return '';
}
function title(node, source) {
  const arg = node.arguments[0];
  return arg && ts.isStringLiteralLike(arg) ? arg.text : arg?.getText(source) || '<dynamic>';
}
function testsOf(file, entry, sources) {
  if (!entry) return [];
  const source = ts.createSourceFile(file, entry.source, ts.ScriptTarget.Latest, true);
  const tests = [];
  const occurrences = new Map();
  const functions = new Map();
  for (const declaration of source.statements) {
    if (!ts.isImportDeclaration(declaration) || !ts.isStringLiteral(declaration.moduleSpecifier)) continue;
    const specifier = declaration.moduleSpecifier.text;
    const imported = relative(repo, resolve(repo, dirname(file), `${specifier}.ts`));
    if (!sources[imported]) continue;
    const helper = ts.createSourceFile(imported, sources[imported].source, ts.ScriptTarget.Latest, true);
    for (const statement of helper.statements) {
      if (ts.isFunctionDeclaration(statement) && statement.name && statement.body) functions.set(statement.name.text, statement.body);
    }
  }
  function indexFunctions(node) {
    if (ts.isFunctionDeclaration(node) && node.name && node.body) functions.set(node.name.text, node.body);
    if (ts.isVariableDeclaration(node) && ts.isIdentifier(node.name) && node.initializer &&
        (ts.isArrowFunction(node.initializer) || ts.isFunctionExpression(node.initializer))) {
      functions.set(node.name.text, node.initializer.body);
    }
    ts.forEachChild(node, indexFunctions);
  }
  indexFunctions(source);
  function assertionsOf(body, seen = new Set()) {
    const assertions = [];
    function expectations(n) {
      if (ts.isCallExpression(n)) {
        if (rootName(n.expression) === 'expect' && ts.isPropertyAccessExpression(n.expression) &&
            /^to[A-Z]/.test(n.expression.name.text)) {
          assertions.push(n.getText());
        } else if (ts.isIdentifier(n.expression) && functions.has(n.expression.text) && !seen.has(n.expression.text)) {
          const name = n.expression.text;
          const called = assertionsOf(functions.get(name), new Set([...seen, name]));
          assertions.push(...called.map((text) => `${name}: ${text}`));
        }
      }
      ts.forEachChild(n, expectations);
    }
    expectations(body);
    return [...new Set(assertions)];
  }
  function visit(node, parents) {
    if (ts.isCallExpression(node)) {
      const name = rootName(node.expression);
      const callback = node.arguments.find((arg) => ts.isArrowFunction(arg) || ts.isFunctionExpression(arg));
      if (callback && ['it', 'test'].includes(name)) {
        const text = title(node, source);
        const path = [...parents, text].join(' > ');
        const occurrence = occurrences.get(path) || 0;
        occurrences.set(path, occurrence + 1);
        const body = callback.body;
        const start = body.getStart(source);
        const end = body.end;
        const assertions = assertionsOf(body);
        tests.push({ title: text, path, occurrence, start, end,
          line: source.getLineAndCharacterOfPosition(node.getStart(source)).line + 1,
          hits: entry.hits.filter((p) => p >= start && p < end),
          assertions, body: body.getText(source),
          direct: ts.isIdentifier(node.expression),
        });
        return;
      }
      if (callback && ['describe', 'suite'].includes(name)) {
        ts.forEachChild(callback.body, (child) => visit(child, [...parents, title(node, source)]));
        return;
      }
    }
    ts.forEachChild(node, (child) => visit(child, parents));
  }
  visit(source, []);
  return tests;
}
function currentTest(test, after) {
  const exact = after.find((t) => t.path === test.path && t.occurrence === test.occurrence);
  if (exact) return exact;
  const renamed = after.filter((t) => t.title === test.title ||
    t.title.startsWith(`${test.title} —`) || t.title.startsWith(`${test.title} →`));
  return renamed.length === 1 ? renamed[0] : undefined;
}

const data = JSON.parse(readFileSync(process.argv[2] || 'docs/evidence/gate11-deleted-tests-20261221-p2.json', 'utf8'));
const counts = { FOLDED: 0, RENAMED: 0, 'DELETED WITH REASON': 0, 'DELETED WITHOUT REASON': 0 };
const sample = [];
let restoredDeclarations = 0;
let unchangedDeclarations = 0;
for (const file of data.files) {
  const baseText = execFileSync('git', ['show', `${data.source_base}:${file.file}`], { encoding: 'utf8' });
  const headText = execFileSync('git', ['show', `${data.source_head}:${file.file}`], { encoding: 'utf8' });
  const nowText = readFileSync(file.file, 'utf8');
  const parse = (source) => testsOf(file.file, { source, hits: [] }, {});
  const base = parse(baseText), head = parse(headText), now = parse(nowText);
  const declaration = (t) => ({ title: t.title, path: t.path, occurrence: t.occurrence, line: t.line, form: t.direct ? 'direct' : 'each/modifier' });
  assert.deepEqual(base.map(declaration), file.declarations_at_base, file.file);
  assert.deepEqual(head.map(declaration), file.declarations_at_launch_head, file.file);
  assert.deepEqual(now.map(declaration), file.declarations_after_restores, file.file);
  assert.equal(base.length, file.base_count);
  assert.equal(head.length, file.launch_count);
  assert.equal(now.length, file.after_count);
  for (const test of head) {
    assert.equal(currentTest(test, now)?.body, test.body, `pre-existing test changed: ${file.file}:${test.line}`);
    unchangedDeclarations += 1;
  }
  restoredDeclarations += now.length - head.length;
  const gone = base.filter((t) => !currentTest(t, head));
  assert.deepEqual(gone.map((t) => t.line), file.gone.map((t) => t.oldLine));
  for (const row of file.gone) {
    if (file.status === 'UNREVIEWED') {
      assert.equal(row.status, 'UNREVIEWED');
      continue;
    }
    assert.ok(Object.hasOwn(counts, row.status));
    assert.ok(row.reason);
    counts[row.status] += 1;
    const target = now.find((t) => t.line === row.replacement.line && t.path === row.replacement.path);
    assert.ok(target, `${file.file}:${row.oldLine}: missing replacement`);
    assert.ok(target.assertions.length, `${file.file}:${target.line}: replacement must assert`);
    assert.equal(target.assertions.length, row.replacement.assertions_count);
    assert.deepEqual(
      target.assertions.map((text) => [...text.matchAll(/\.(to[A-Z]\w*)\s*\(/g)].map((m) => m[1])),
      row.replacement.assertion_matchers,
    );
    if (row.status === 'FOLDED') sample.push([file.file, row.oldLine]);
    assert.equal(row.restored, row.status === 'DELETED WITHOUT REASON');
  }
}
assert.equal(counts.FOLDED, data.folded);
assert.equal(counts.RENAMED, data.renamed);
assert.equal(counts['DELETED WITH REASON'], data.deleted_with_reason);
assert.equal(counts['DELETED WITHOUT REASON'], data.deleted_without_reason);
assert.equal(data.restored.count, data.deleted_without_reason);
assert.deepEqual(sample.slice(0, 20), data.folded_sample.rows.map((r) => [r.file, r.oldLine]));
assert.equal(data.files_done.length + data.files_left.length, data.files.length);
const proven = new Set(data.folded_sample.proofs.flatMap((p) => p.samples));
assert.deepEqual([...proven].sort((a, b) => a - b), Array.from({ length: 20 }, (_, i) => i + 1));
for (const proof of data.folded_sample.proofs) {
  assert.equal(proof.mutation.exit, 1);
  assert.equal(proof.restored.exit, 0);
  assert.match(proof.mutation.summary, /1 failed/);
  assert.match(proof.restored.summary, /1 passed/);
  assert.ok(proof.failing_line);
}
for (const [file, names] of Object.entries(data.phantom_methods)) {
  for (const ref of [data.source_base, data.source_head]) {
    const source = ts.createSourceFile(file, execFileSync('git', ['show', `${ref}:${file}`], { encoding: 'utf8' }), ts.ScriptTarget.Latest, true);
    const methods = [];
    function visit(n) {
      if (ts.isMethodDeclaration(n)) methods.push(n.name.getText(source));
      ts.forEachChild(n, visit);
    }
    visit(source);
    assert.deepEqual(names.filter((name) => methods.includes(name)), [], `${ref}:${file}: phantom method unexpectedly exists`);
  }
}
console.log(`P2_AUDIT PASS reviewed=${data.files_done.length} unreviewed=${data.files_left.length} dispositions=${Object.values(counts).reduce((sum, n) => sum + n, 0)} restored_original_rows=${data.restored.count} added_declarations=${restoredDeclarations} preexisting_declarations_preserved=${unchangedDeclarations} folded_samples=${proven.size}`);
console.log(`P2_LEDGER files_done=${data.files_done.length} files_left=${data.files_left.length} folded=${data.folded} renamed=${data.renamed} deleted_with_reason=${data.deleted_with_reason} deleted_without_reason=${data.deleted_without_reason} restored=${data.restored.count}`);
