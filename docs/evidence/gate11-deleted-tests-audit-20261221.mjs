// Evidence-only declaration inventory. Does not change the detector or any gate.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const require = createRequire(resolve('package.json'));
const ts = require('typescript');
function boundedDiagnostic(text) {
  assert.ok(Buffer.byteLength(text) < 45000, 'diagnostic exceeds terminal budget; use the file-producing report generator');
  return text;
}
export const base = '6743a871c1499c1cf7385fac111bff9083cc9f2e';
export const head = '7f92c3c9d4';
export function sourceAt(ref, file) {
  return execFileSync('git', ['show', `${ref}:${file}`], { encoding: 'utf8', maxBuffer: 8 * 1024 * 1024 });
}
function rootName(node) {
  if (ts.isIdentifier(node)) return node.text;
  if (ts.isPropertyAccessExpression(node) || ts.isCallExpression(node)) return rootName(node.expression);
  return '';
}
export function declarations(file, text) {
  const sf = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true);
  assert.equal(sf.parseDiagnostics.length, 0, `${file}: parse error`);
  const rows = [];
  const occurrences = new Map();
  function title(node) {
    const first = node.arguments[0];
    return ts.isStringLiteralLike(first) ? first.text : first.getText(sf);
  }
  function visit(node, parents = []) {
    if (ts.isCallExpression(node)) {
      const root = rootName(node.expression);
      const callback = node.arguments.find((arg) => ts.isArrowFunction(arg) || ts.isFunctionExpression(arg));
      if (callback && ['describe', 'suite'].includes(root)) {
        ts.forEachChild(callback.body, (child) => visit(child, [...parents, title(node)]));
        return;
      }
      if (callback && ['it', 'test'].includes(root)) {
        const name = title(node);
        const path = [...parents, name].join(' > ');
        const occurrence = occurrences.get(path) || 0;
        occurrences.set(path, occurrence + 1);
        const calls = [];
        const assertions = [];
        function walk(n) {
          if (ts.isCallExpression(n)) {
            const expression = n.expression.getText(sf);
            if (/^(?:controller|\w+Controller|service)\./.test(expression)) calls.push(n.getText(sf));
            if (rootName(n.expression) === 'expect' && ts.isPropertyAccessExpression(n.expression) && /^to[A-Z]/.test(n.expression.name.text)) assertions.push(n.getText(sf));
          }
          ts.forEachChild(n, walk);
        }
        walk(callback.body);
        rows.push({ title: name, path, occurrence, line: sf.getLineAndCharacterOfPosition(node.getStart(sf)).line + 1,
          direct: ts.isIdentifier(node.expression), calls, assertions, body: callback.body.getText(sf) });
        return;
      }
    }
    ts.forEachChild(node, (child) => visit(child, parents));
  }
  visit(sf);
  return rows;
}
export function match(old, after) {
  const exact = after.find((row) => row.path === old.path && row.occurrence === old.occurrence);
  if (exact) return exact;
  const candidates = after.filter((row) => row.title === old.title || row.title.startsWith(`${old.title} —`) || row.title.startsWith(`${old.title} →`));
  return candidates.length === 1 ? candidates[0] : undefined;
}
export function inventory() {
  const measurements = JSON.parse(readFileSync('docs/evidence/gate11-floor-measurements-20261221.json', 'utf8'));
  const files = measurements.lostTests.map((row) => ({ ...row,
    lost: row.allTestDeclarationsBefore - row.allTestDeclarationsAfter,
    directLost: row.literalTestsBefore - row.literalTestsAfter,
  })).sort((a, b) => b.lost - a.lost || b.directLost - a.directLost || a.file.localeCompare(b.file, 'en'));
  assert.equal(files.length, 139);
  return files.map((measurement, index) => {
    const before = declarations(measurement.file, sourceAt(base, measurement.file));
    const after = declarations(measurement.file, sourceAt(head, measurement.file));
    assert.equal(before.length, measurement.allTestDeclarationsBefore);
    assert.equal(after.length, measurement.allTestDeclarationsAfter);
    const gone = before.filter((old) => !match(old, after));
    const renamed = before.filter((old) => { const now = match(old, after); return now && now.title !== old.title; });
    return { rank: index + 1, ...measurement, before, after, gone, renamed };
  });
}
function selftest() {
  const rows = declarations('fixture.spec.ts', `
    describe('group', () => {
      // it('comment', () => {});
      it('one', () => expect(work()).toEqual(7));
      it.each([[1], [2]])('row %s', (n) => expect(work(n)).toBe(n));
      for (const shape of ['absent', 'empty']) it(TITLE, () => expect(work(shape)).toBe(false));
    });`.replace('TITLE', '`${shape}`'));
  assert.equal(rows.length, 3);
  assert.equal(rows.filter((row) => row.direct).length, 2);
  assert.equal(rows[1].assertions.length, 1);
  assert.equal(match({ title: 'one', path: 'elsewhere', occurrence: 0 }, rows), rows[0]);
  assert.equal(match({ title: 'one', path: 'elsewhere', occurrence: 0 }, [rows[0], rows[0]]), undefined);
  assert.equal(match({ title: 'missing', path: 'missing', occurrence: 0 }, rows), undefined);
  assert.equal(boundedDiagnostic('small diagnostic'), 'small diagnostic');
  assert.throws(() => boundedDiagnostic('x'.repeat(45000)), /terminal budget/);
  console.log('GATE11 DECLARATIONS_SELFTEST PASS: direct/each/loop declarations; comments, ambiguous titles and oversized diagnostics refused');
}
if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  if (process.argv.includes('--selftest')) selftest();
  else {
    const files = inventory();
    if (process.argv.includes('--gone')) {
      const rank = Number(process.argv[process.argv.indexOf('--gone') + 1]);
      assert.ok(Number.isInteger(rank) && rank >= 1 && rank <= files.length);
      const row = files[rank - 1];
      const lines = [row.file];
      for (const { body, assertions, ...old } of row.gone) lines.push(JSON.stringify({ ...old, ...(old.calls.length ? {} : { body }) }));
      console.log(boundedDiagnostic(lines.join('\n')));
    }
    else if (process.argv.includes('--json')) {
      assert.fail('Full JSON inventories belong in files; run gate11-deleted-tests-report-20261221.mjs');
    }
    else for (const row of files) console.log(`GATE11 INVENTORY rank=${row.rank} lost=${row.lost} gone=${row.gone.length} ${row.file}`);
  }
}
