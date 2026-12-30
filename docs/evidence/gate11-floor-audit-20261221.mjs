// Local Gate [11] evidence probe: git archives only backend/src in memory.
// Does not alter the detector, floors, baselines, Git state, or generated contracts.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, relative, resolve } from 'node:path';

const repo = process.cwd();
const require = createRequire(resolve(repo, 'package.json'));
const ts = require('typescript');
const refs = [
  ['base', '6743a871c1'],
  ['real-tests-p0', '26487118ab'],
  ['real-tests-p1', '7947e32f1d'],
  ['real-tests-p2', 'd34eb7b58d'],
  ['real-tests-p3', '4e2a2e96e7'],
  ['real-tests-p5', 'ad694b255a'],
  ['real-tests-p4', 'af0531969b'],
  ['head', process.argv[2] || 'HEAD'],
];
const python = String.raw`
import importlib.util, io, json, subprocess, sys, tarfile
from pathlib import Path
repo, ref = sys.argv[1:]
spec = importlib.util.spec_from_file_location('detector', Path(repo) / 'scripts/count-assertion-free-specs.py')
detector = importlib.util.module_from_spec(spec)
spec.loader.exec_module(detector)
archive = subprocess.check_output(['git', 'archive', ref, 'backend/src'], cwd=repo)
files, blocks, sources = 0, 0, {}
with tarfile.open(fileobj=io.BytesIO(archive)) as tree:
    for item in tree:
        if not item.isfile() or not item.name.endswith(('.spec.ts', '.spec-helper.ts')):
            continue
        source = tree.extractfile(item).read().decode('utf-8', errors='replace')
        is_spec = item.name.endswith('.spec.ts')
        files += int(is_spec)
        hits = list(detector.ASSERTION_FREE_CATCH.finditer(source)) if is_spec else []
        blocks += detector.count_source(source) if is_spec else 0
        sources[item.name] = {'hits': [len(source[:m.start()].encode('utf-16-le')) // 2 for m in hits], 'source': source}
print(json.dumps({'files': files, 'blocks': blocks, 'sources': sources}))
`;
function snapshot(ref) {
  return JSON.parse(execFileSync('python3', ['-I', '-c', python, repo, ref], {
    encoding: 'utf8', maxBuffer: 256 * 1024 * 1024,
  }));
}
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
if (process.argv[2] === '--selftest') {
  const file = 'backend/src/a.spec.ts';
  const entries = { [file]: { hits: [], source: `
    function checks(call) { return expect(call()).resolves.toEqual(3); }
    it('same — proves contract', () => checks(() => work()));
    it('vacuous', () => jest.fn().mockResolvedValue(expect.any(String)));
  ` } };
  const parsed = testsOf(file, entries[file], entries);
  assert.equal(parsed.length, 2);
  assert.equal(parsed[0].assertions.length, 1);
  assert.equal(parsed[1].assertions.length, 0);
  assert.equal(currentTest({ title: 'same', path: 'same', occurrence: 0 }, parsed), parsed[0]);
  assert.equal(currentTest({ title: 'absent', path: 'absent', occurrence: 0 }, parsed), undefined);
  assert.equal(currentTest({ title: 'same', path: 'same', occurrence: 0 }, [...parsed, parsed[0]]), undefined);
  console.log('GATE11 AUDIT_SELFTEST PASS: helpers, renamed/deleted/ambiguous titles and matcher-only assertions');
  process.exit(0);
}
const measured = [];
let base;
let head;
for (const [label, ref] of refs) {
  const data = snapshot(ref);
  const sha = execFileSync('git', ['rev-parse', ref], { encoding: 'utf8' }).trim();
  const row = { label, ref: sha, files: data.files, blocks: data.blocks };
  measured.push(row);
  console.log(`GATE11 COUNT ${label} ${sha} files=${data.files} blocks=${data.blocks}`);
  if (label === 'base') base = data;
  if (label === 'head') head = data;
}
const lostFiles = [];
const formerlyFlagged = [];
const dispositions = { rewritten: 0, deleted: 0, retained: 0, unresolved: 0, outsideTest: 0 };
const deletedTests = [];
for (const [file, old] of Object.entries(base.sources).sort()) {
  if (!old.hits.length) continue;
  const now = head.sources[file];
  const before = testsOf(file, old, base.sources);
  const after = testsOf(file, now, head.sources);
  if (old.hits.length > (now?.hits.length || 0)) {
    lostFiles.push({ file, flaggedBefore: old.hits.length, flaggedAfter: now?.hits.length || 0,
      literalTestsBefore: before.filter((t) => t.direct).length,
      literalTestsAfter: after.filter((t) => t.direct).length,
      allTestDeclarationsBefore: before.length, allTestDeclarationsAfter: after.length,
    });
  }
  const matchedHits = new Set();
  for (const test of before.filter((t) => t.hits.length)) {
    const current = currentTest(test, after);
    let state;
    if (!current) state = 'deleted';
    else if (current.hits.length) state = 'retained';
    else if (current.assertions.length) state = 'rewritten';
    else state = 'unresolved';
    dispositions[state] += test.hits.length;
    for (const hit of test.hits) {
      matchedHits.add(hit);
      formerlyFlagged.push({ file, title: test.title, path: test.path, occurrence: test.occurrence,
        oldLine: test.line, oldHit: hit, state,
        newLine: current?.line, newTitle: current?.title, assertions: current?.assertions || [],
      });
    }
    if (!current) deletedTests.push({ file, title: test.title, path: test.path, oldLine: test.line });
  }
  dispositions.outsideTest += old.hits.filter((hit) => !matchedHits.has(hit)).length;
}
formerlyFlagged.sort((a, b) => a.file.localeCompare(b.file, 'en') || a.oldHit - b.oldHit);
const repaired = formerlyFlagged.filter((row) => row.state === 'rewritten');
assert.ok(repaired.length >= 40);
// Fixed rule: forty evenly spaced ranks across the sorted, retained-and-asserted set.
const sample = Array.from({ length: 40 }, (_, index) => {
  const rank = Math.floor(index * (repaired.length - 1) / 39);
  return { sample: index + 1, rank: rank + 1, ...repaired[rank] };
});
const lostTests = lostFiles.filter((f) => f.allTestDeclarationsAfter < f.allTestDeclarationsBefore ||
  f.literalTestsAfter < f.literalTestsBefore);
assert.equal(Object.values(dispositions).reduce((sum, n) => sum + n, 0), base.blocks);
assert.equal(dispositions.unresolved, 0, 'every removed catch must have a disposition');
assert.equal(dispositions.retained + dispositions.outsideTest, head.blocks,
  'new or remapped residual catches need an explicit review');
console.log(`GATE11 DISPOSITIONS ${JSON.stringify(dispositions)}`);
console.log(`GATE11 LOST_FILES ${lostFiles.length} LOST_TEST_FILES ${lostTests.length}`);
for (const row of lostTests) console.log(`GATE11 LOST_TESTS ${JSON.stringify(row)}`);
console.log(`GATE11 SAMPLE size=${sample.length} rule=rank_floor_i_times_N_minus_1_over_39 N=${repaired.length}`);
const output = process.argv[3];
assert.ok(output, 'provide an output JSON path under the job scratch root');
writeFileSync(output, `${JSON.stringify({ measured, dispositions, lostFiles, lostTests, deletedTests, sample,
  unresolved: formerlyFlagged.filter((row) => row.state === 'unresolved') }, null, 2)}\n`);
console.log(`GATE11 AUDIT_JSON ${output}`);
