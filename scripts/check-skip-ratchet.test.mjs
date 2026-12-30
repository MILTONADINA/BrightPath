// Hostile-fixture proofs for the skip ratchet (INV-VERIFY-075, row A13).
// Passes on good input; fails on each defect class; fails on empty input.
import { mkdtempSync } from './test-temp-root.mjs';
import assert from 'node:assert/strict';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import {
  BASELINE_PATH,
  buildBaseline,
  compare,
  floorFailures,
  isTestFile,
  lower,
  scan,
  scanFile,
  surfaceOf,
  updateBaseline,
} from './check-skip-ratchet.mjs';

const LEDGER = new Set(['academic-0', 'R103-c9-1']);

function fixture(files) {
  const root = mkdtempSync(join(tmpdir(), 'skip-ratchet-'));
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), text);
  }
  return { root, paths: Object.keys(files) };
}

function run(files, baseline) {
  const { root, paths } = fixture(files);
  const result = scan(root, paths, LEDGER);
  return { result, fails: compare(result, baseline ?? buildBaseline(scan(root, paths, LEDGER), 'fixture')) };
}

const EMPTY_BASE = { surfaces: {}, files: {} };

test('a clean tree passes against its own baseline', () => {
  const { result, fails } = run({ 'backend/src/a.spec.ts': "it('a', () => {});\n" });
  assert.deepEqual(fails, []);
  assert.equal(Object.keys(result.files).length, 0);
});

test('every JS skip form is counted', () => {
  const src = [
    "it.skip('a', () => {});",
    "describe.skip('b', () => {});",
    "xit('c', () => {});",
    "xdescribe('d', () => {});",
    "xtest('e', () => {});",
    "test.skip('f', () => {});",
    "it.skip.each([1])('g', () => {});",
    "describe.skipIf(true)('h', () => {});",
    "test('i', { skip: 'why' }, () => {});",
    "Deno.test({ name: 'j', ignore: true, fn() {} });",
    "it.todo('k');",
  ].join('\n');
  const [first] = scanFile('backend/src/a.spec.ts', src, LEDGER);
  const all = scanFile('backend/src/a.spec.ts', src, LEDGER);
  assert.ok(first);
  assert.equal(all.length, 11);
  assert.equal(all.filter((s) => s.type === 'todo').length, 1);
});

test('a skip split across lines still counts', () => {
  const src = "describe\n  .skip(\n    'split',\n    () => {},\n  );\n";
  assert.equal(scanFile('backend/src/a.spec.ts', src, LEDGER).length, 1);
});

test('the words inside strings, comments and template literals do not count', () => {
  const src = [
    "const a = 'it.skip(x) xit( describe.only(';",
    '// it.skip("x")',
    '/* test.only() xdescribe( */',
    'const b = `it.skip(${1})`;',
    "it('mentions skip: true', () => { expect(src).toContain('.skip('); });",
    'prisma.user.findMany({ skip: 5, take: 5 });',
    'args.skip(3); db.only(1);',
  ].join('\n');
  assert.deepEqual(scanFile('backend/src/a.spec.ts', src, LEDGER), []);
});

test('an explicitly false skip option is not a skip', () => {
  assert.deepEqual(scanFile('scripts/a.test.mjs', "test('a', { skip: false }, () => {});", LEDGER), []);
});

test('.only() is always a failure, even with a baseline', () => {
  const files = { 'backend/src/a.spec.ts': "it.only('a', () => {});\n" };
  const { fails } = run(files);
  assert.ok(fails.some((f) => /\.only\(\) call/.test(f)), fails.join('\n'));
});

test('a new skip in a file with no baseline entry fails', () => {
  const { fails } = run({ 'backend/src/a.spec.ts': "it.skip('a', () => {});\n" }, EMPTY_BASE);
  assert.ok(fails.some((f) => /no baseline entry/.test(f)), fails.join('\n'));
});

test('a count above baseline fails per file and per surface', () => {
  const base = { surfaces: { backend: { skips: 1, unmarked: 1 } }, files: { 'backend/src/a.spec.ts': { surface: 'backend', skips: 1, unmarked: 1 } } };
  const { fails } = run({ 'backend/src/a.spec.ts': "it.skip('a', () => {});\nit.skip('b', () => {});\n" }, base);
  assert.ok(fails.some((f) => /skips 2 > baseline 1/.test(f)), fails.join('\n'));
  assert.ok(fails.some((f) => /backend: 2 skips > baseline 1/.test(f)), fails.join('\n'));
});

test('removing a skip in one file does not pay for a new skip in another', () => {
  const base = {
    surfaces: { backend: { skips: 1, unmarked: 1 } },
    files: { 'backend/src/a.spec.ts': { surface: 'backend', skips: 1, unmarked: 1 } },
  };
  const { fails } = run(
    { 'backend/src/a.spec.ts': "it('a', () => {});\n", 'backend/src/b.spec.ts': "it.skip('b', () => {});\n" },
    base,
  );
  assert.ok(fails.some((f) => /b\.spec\.ts.*no baseline entry/.test(f)), fails.join('\n'));
});

test('a count below baseline fails until the baseline is lowered', () => {
  const base = { surfaces: { backend: { skips: 1, unmarked: 1 } }, files: { 'backend/src/a.spec.ts': { surface: 'backend', skips: 1, unmarked: 1 } } };
  const { fails } = run({ 'backend/src/a.spec.ts': "it('a', () => {});\n" }, base);
  assert.ok(fails.some((f) => /run --update/.test(f)), fails.join('\n'));
});

test('a marker naming a ledger id makes the skip marked; same line or line above', () => {
  const src = [
    "it.skip('a', () => {}); // skip-ledger: academic-0",
    '// skip-ledger: R103-c9-1',
    "it.skip('b', () => {});",
  ].join('\n');
  const sites = scanFile('backend/src/a.spec.ts', src, LEDGER);
  assert.deepEqual(sites.map((s) => s.marked), [true, true]);
});

test('a marker with an id absent from the ledger, or far away, leaves the skip unmarked', () => {
  const src = [
    "it.skip('a', () => {}); // skip-ledger: not-in-ledger",
    '// skip-ledger: academic-0',
    '',
    "it.skip('b', () => {});",
  ].join('\n');
  const sites = scanFile('backend/src/a.spec.ts', src, LEDGER);
  assert.deepEqual(sites.map((s) => s.marked), [false, false]);
});

test('a new skip without a marker fails in a file whose baseline has none unmarked', () => {
  const base = { surfaces: { backend: { skips: 1, unmarked: 0 } }, files: { 'backend/src/a.spec.ts': { surface: 'backend', skips: 1, unmarked: 0 } } };
  const { fails } = run({ 'backend/src/a.spec.ts': "it.skip('a', () => {});\n" }, base);
  assert.ok(fails.some((f) => /unmarked skips 1 > baseline 0/.test(f)), fails.join('\n'));
});

test('Python skips count; the same words in strings and comments do not', () => {
  const src = [
    'import unittest',
    'class T(unittest.TestCase):',
    '    @unittest.skip("no")',
    '    def test_a(self): pass',
    '    @pytest.mark.skip',
    '    def test_b(self): pass',
    '    def test_c(self):',
    '        self.skipTest("x")  # skip-ledger: academic-0',
    '    def test_d(self):',
    '        s = "@unittest.skip(\\"x\\")"',
    '        t = """',
    '        @unittest.skip("in a docstring")',
    '        """',
    '        # @unittest.skip("comment")',
  ].join('\n');
  const sites = scanFile('scripts/masterpiece/test_x.py', src, LEDGER);
  assert.equal(sites.length, 3);
  assert.deepEqual(sites.map((s) => s.marked), [false, false, true]);
});

test('Dart skip: counts; strings, comments and skip: false do not', () => {
  const src = [
    "test('a', () {}, skip: kIsWeb);",
    "test('b', () {}, skip: false);",
    "test('c', () {}, skip: 'why'); // skip-ledger: academic-0",
    "final s = 'skip: true ${ 'skip: x' }';",
    '// skip: true',
    '/* skip: true */',
    'final r = r"skip: raw";',
    'list.skip(3);',
    "test('d', () {},\n  skip:\n    isCi);",
  ].join('\n');
  const sites = scanFile('apps/flutter/test/x_test.dart', src, LEDGER);
  assert.equal(sites.length, 3);
});

test('a file that does not parse is a failure, not a pass', () => {
  const { fails } = run({ 'backend/src/a.spec.ts': 'it.skip( ((( ' }, EMPTY_BASE);
  assert.ok(fails.some((f) => /unparseable/.test(f)), fails.join('\n'));
});

test('an empty walk fails the floors', () => {
  const { root } = fixture({});
  const result = scan(root, [], LEDGER);
  assert.ok(floorFailures(result.scanned).length > 0);
  assert.ok(floorFailures({}).some((f) => /scanned only 0 test files/.test(f)));
});

test('a surface that lost its tree fails its own floor while others are healthy', () => {
  const f = floorFailures({ backend: 5000, portal: 3000, flutter: 600, 'dart-sdk': 200, shared: 2, 'supabase-functions': 300, scripts: 180 });
  assert.deepEqual(f, []);
  const g = floorFailures({ backend: 5000, portal: 3000, flutter: 600, 'dart-sdk': 200, shared: 2, scripts: 180 });
  assert.ok(g.some((x) => /^supabase-functions: scanned only 0/.test(x)), g.join('\n'));
});

test('a baseline whose surface totals disagree with its inventory fails', () => {
  const base = { surfaces: { backend: { skips: 5, unmarked: 5 } }, files: { 'backend/src/a.spec.ts': { surface: 'backend', skips: 1, unmarked: 1 } } };
  const { fails } = run({ 'backend/src/a.spec.ts': "it.skip('a', () => {});\n" }, base);
  assert.ok(fails.some((f) => /disagree with its file inventory/.test(f)), fails.join('\n'));
});

test('--update lowers and never raises', () => {
  const base = { _provenance: 'x', surfaces: { backend: { skips: 2, unmarked: 2 } }, files: { 'backend/src/a.spec.ts': { surface: 'backend', skips: 2, unmarked: 2 } } };
  const lowered = fixture({ 'backend/src/a.spec.ts': "it.skip('a', () => {});\n" });
  const a = lower(scan(lowered.root, lowered.paths, LEDGER), base);
  assert.deepEqual(a.raised, []);
  assert.equal(a.baseline.files['backend/src/a.spec.ts'].skips, 1);
  assert.equal(a.baseline.surfaces.backend.skips, 1);
  const raised = fixture({ 'backend/src/a.spec.ts': "it.skip('a', () => {});\nit.skip('b', () => {});\nit.skip('c', () => {});\n", 'backend/src/n.spec.ts': "it.skip('n', () => {});\n" });
  const b = lower(scan(raised.root, raised.paths, LEDGER), base);
  assert.equal(b.raised.length, 2);
});

test('file and surface classification', () => {
  assert.ok(isTestFile('supabase/functions/_shared/x_test.ts'));
  assert.ok(isTestFile('apps/portal/e2e/a.spec.ts'));
  assert.ok(isTestFile('scripts/masterpiece/test_x.py'));
  assert.ok(isTestFile('apps/flutter/test/a_test.dart'));
  assert.ok(!isTestFile('apps/portal/node_modules/x/a.test.ts'));
  assert.ok(!isTestFile('backend/src/a.service.ts'));
  assert.equal(surfaceOf('packages/shared/src/a.test.ts'), 'shared');
  assert.equal(surfaceOf('supabase/functions/a/b_test.ts'), 'supabase-functions');
});

// --update goes only through scripts/shrink-only-ratchet.mjs: the helper, not
// private code, refuses growth.
const SKIP = (n) => Array.from({ length: n }, (_, i) => `it.skip('s${i}', () => {});`).join('\n');
const baselineOf = (skips, unmarked = skips) => ({
  _provenance: 'x',
  surfaces: { backend: { skips, unmarked } },
  files: { 'backend/src/a.spec.ts': { surface: 'backend', skips, unmarked } },
});

function updateFixture(baseline, files) {
  const { root, paths } = fixture(files);
  mkdirSync(dirname(join(root, BASELINE_PATH)), { recursive: true });
  writeFileSync(join(root, BASELINE_PATH), `${JSON.stringify(baseline, null, 2)}\n`);
  const before = readFileSync(join(root, BASELINE_PATH), 'utf8');
  const result = scan(root, paths, LEDGER);
  return {
    root,
    before,
    result,
    run: () => updateBaseline(root, result),
    after: () => readFileSync(join(root, BASELINE_PATH), 'utf8'),
  };
}

test('--update lowers through the shared helper and the lowered baseline passes the check', () => {
  const u = updateFixture(baselineOf(2), { 'backend/src/a.spec.ts': `${SKIP(1)}\n` });
  assert.equal(u.run().changed, true);
  const lowered = JSON.parse(u.after());
  assert.equal(lowered._provenance, 'x');
  assert.equal(lowered.files['backend/src/a.spec.ts'].skips, 1);
  assert.equal(lowered.surfaces.backend.skips, 1);
  assert.deepEqual(compare(u.result, lowered), []);
});

test('--update drops a file whose skips are gone and an equal baseline is a no-op', () => {
  const gone = updateFixture(baselineOf(1), { 'backend/src/a.spec.ts': "it('a', () => {});\n" });
  gone.run();
  assert.deepEqual(JSON.parse(gone.after()), { _provenance: 'x', surfaces: {}, files: {} });
  const same = updateFixture(baselineOf(1), { 'backend/src/a.spec.ts': `${SKIP(1)}\n` });
  assert.equal(same.run().changed, false);
  assert.equal(same.after(), same.before);
});

test('--update refuses to grow a count (helper refusal, file untouched)', () => {
  const u = updateFixture(baselineOf(1), { 'backend/src/a.spec.ts': `${SKIP(3)}\n` });
  assert.throws(u.run, /refusing baseline growth.*skips:backend\/src\/a\.spec\.ts grew 1 -> 3/);
  assert.equal(u.after(), u.before);
});

test('--update refuses to add a per-file entry', () => {
  const u = updateFixture(baselineOf(1), {
    'backend/src/a.spec.ts': `${SKIP(1)}\n`,
    'backend/src/n.spec.ts': `${SKIP(1)}\n`,
  });
  assert.throws(u.run, /skips:backend\/src\/n\.spec\.ts grew 0 -> 1/);
  assert.equal(u.after(), u.before);
});

test('--update refuses to raise unmarked skips even when the skip total is unchanged', () => {
  const u = updateFixture(baselineOf(1, 0), { 'backend/src/a.spec.ts': `${SKIP(1)}\n` });
  assert.throws(u.run, /unmarked:backend\/src\/a\.spec\.ts grew 0 -> 1/);
  assert.equal(u.after(), u.before);
});

test('--update refuses a missing or malformed baseline instead of creating one', () => {
  const u = updateFixture(baselineOf(1), { 'backend/src/a.spec.ts': `${SKIP(1)}\n` });
  writeFileSync(join(u.root, BASELINE_PATH), '{"surfaces":1}\n');
  assert.throws(u.run, /reviewed baseline is malformed/);
  const { root } = fixture({ 'backend/src/a.spec.ts': `${SKIP(1)}\n` });
  assert.throws(() => updateBaseline(root, u.result), /cannot read an existing reviewed baseline/);
});

test('a hand-edited larger baseline fails the check', () => {
  const { fails } = run({ 'backend/src/a.spec.ts': `${SKIP(1)}\n` }, baselineOf(2));
  assert.ok(fails.some((f) => /below baseline/.test(f)), fails.join('\n'));
  assert.ok(fails.some((f) => /run --update to lower it/.test(f)), fails.join('\n'));
});

// ---- batch 38 gates review (F1, F2, F3): each case is the reviewer's bad tree.
const sitesOf = (src, path = 'backend/src/a.spec.ts') => scanFile(path, src, LEDGER);

test('F1: Playwright test.fixme is a skip (apps/portal/e2e/list-a-recovery-acceptance.spec.ts:211)', () => {
  const sites = sitesOf("test('a', async () => {\n  test.fixme(true, 'why');\n});\ntest.fixme('b', async () => {});\n", 'apps/portal/e2e/a.spec.ts');
  assert.equal(sites.length, 2);
  assert.ok(sites.every((s) => s.type === 'skip'));
});

test('F1: fit, fdescribe and ftest are focus markers, always a failure like .only', () => {
  for (const call of ["fit('a', () => {});", "fdescribe('a', () => {});", "ftest('a', () => {});"]) {
    const sites = sitesOf(call);
    assert.equal(sites.length, 1, call);
    assert.equal(sites[0].type, 'only', call);
    const { fails } = run({ 'backend/src/a.spec.ts': `${call}\n` });
    assert.ok(fails.some((f) => /\.only\(\) call/.test(f)), `${call}: ${fails.join('\n')}`);
  }
  assert.deepEqual(sitesOf("const fit = 1; foo.fit('a'); profit('x');"), []);
});

test('F1: an aliased registrar or a destructured skip is counted', () => {
  assert.equal(sitesOf("const t2 = it;\nt2.skip('a', () => {});\n").length, 1);
  assert.equal(sitesOf("const t3 = test.describe;\nt3.fixme('a', () => {});\n").length, 1);
  assert.equal(sitesOf("const { skip } = it;\nskip('a', () => {});\n").length >= 1, true);
  assert.equal(sitesOf("const { only: o } = it;\no('a', () => {});\n")[0].type, 'only');
  const viaVar = sitesOf("const x = it.skip;\nx('a', () => {});\nx('b', () => {});\n");
  assert.ok(viaVar.length >= 2, `an alias of it.skip counted ${viaVar.length}`);
  const fails = run({ 'backend/src/a.spec.ts': "const t2 = it;\nt2.skip('a', () => {});\n" }, EMPTY_BASE).fails;
  assert.ok(fails.some((f) => /no baseline entry/.test(f)), fails.join('\n'));
  assert.deepEqual(sitesOf("const t2 = it;\nt2('a', () => {});\nconst skip = 3; skip + 1;\n"), []);
});

test('F2: a spec under a build/ source folder is a test file; real generated output is not', () => {
  assert.ok(isTestFile('backend/src/build/x.spec.ts'));
  assert.ok(isTestFile('backend/src/dist/x.spec.ts'));
  assert.ok(isTestFile('apps/portal/src/coverage/x.test.ts'));
  assert.ok(isTestFile('scripts/build/x.test.mjs'));
  assert.ok(!isTestFile('backend/dist/x.spec.js'));
  assert.ok(!isTestFile('apps/flutter/build/x_test.dart'));
  assert.ok(!isTestFile('apps/portal/coverage/x.test.ts'));
  assert.ok(!isTestFile('packages/shared/dist/x.test.js'));
  assert.ok(!isTestFile('apps/portal/node_modules/x/a.test.ts'));
  assert.ok(!isTestFile('apps/flutter/.dart_tool/x_test.dart'));
  const { fails } = run({ 'backend/src/build/x.spec.ts': "it.skip('a', () => {});\n" }, EMPTY_BASE);
  assert.ok(fails.some((f) => /no baseline entry/.test(f)), fails.join('\n'));
});

test('F3: a marker on one skip does not mark the next line\'s skip', () => {
  const js = sitesOf("it.skip('a', () => {}); // skip-ledger: academic-0\nit.skip('b', () => {});\n");
  assert.deepEqual(js.map((s) => s.marked), [true, false]);
  const standalone = sitesOf("// skip-ledger: academic-0\nit.skip('a', () => {});\nit.skip('b', () => {});\n");
  assert.deepEqual(standalone.map((s) => s.marked), [true, false]);
  const sameLine = sitesOf("// skip-ledger: academic-0\nit.skip('a'); it.skip('b');\n");
  assert.deepEqual(sameLine.map((s) => s.marked), [true, false]);
  const py = scanFile('scripts/masterpiece/test_x.py', ['import unittest', '@unittest.skip("a")  # skip-ledger: academic-0', '@unittest.skip("b")'].join('\n'), LEDGER);
  assert.deepEqual(py.map((s) => s.marked), [true, false]);
  const dart = scanFile('apps/flutter/test/x_test.dart', ["test('a', () {}, skip: 'x'); // skip-ledger: academic-0", "test('b', () {}, skip: 'y');"].join('\n'), LEDGER);
  assert.deepEqual(dart.map((s) => s.marked), [true, false]);
});
