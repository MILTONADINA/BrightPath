// Spec clause: INV-VERIFY-205 (floors equal measured counts and agree across gates).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  GOVERNANCE_PENDING, MANIFEST, PYTHON_TEST_EXEMPT, floorDeclarations, floorProblems, loadSources, pythonOrphanProblems, staticCount,
} from './check-test-floor-consistency.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

const GATES = [
  "node_test_floor 'a' scripts/a.test.mjs 3",
  '[ $? -ne 0 ] && fail=1',
  "node_test_floor 'b' \\",
  '  scripts/b.test.mjs 2',
  "# node_test_floor 'c' scripts/c.test.mjs 9",
  "node_test_floor 'd' scripts/d.test.mjs 1 && \\",
  "  python_test_floor 'p' 4 \\",
  '    x/test_p.py x/test_q.py && \\',
  '  node scripts/other.mjs',
  "python_script_floor 's' 5 x/test_s.py",
  "python_pass_floor 't' 6 x/test_t.py",
].join('\n');
const WORKFLOWS = {
  'w.yml': [
    '          run_proof scripts/a.test.mjs 3',
    '          # run_proof scripts/z.test.mjs 1',
    '          out=$(node --test --test-reporter=tap scripts/e.test.mjs 2>&1) || rc=$?',
    '          tests=${tests:-0}',
    '          if [ "$rc" -ne 0 ] || [ "$tests" -lt 7 ] || [ "$pass" -ne "$tests" ]; then',
  ].join('\n'),
};
const GOV = "const PROOFS = [\n  ['scripts/a.test.mjs', 3],\n];\n";

test('fixture: every floor form is parsed and comments are not floors', () => {
  const d = floorDeclarations({ gatesScript: GATES, workflows: WORKFLOWS, governanceProof: GOV });
  assert.deepEqual(d.map((x) => [x.file, x.floor, x.runner]), [
    ['scripts/a.test.mjs', 3, 'node'],
    ['scripts/b.test.mjs', 2, 'node'],
    ['scripts/d.test.mjs', 1, 'node'],
    ['x/test_p.py x/test_q.py', 4, 'python-unittest'],
    ['x/test_s.py', 5, 'python-script'],
    ['x/test_t.py', 6, 'python-pass'],
    ['scripts/a.test.mjs', 3, 'node'],
    ['scripts/e.test.mjs', 7, 'node'],
    ['scripts/a.test.mjs', 3, 'node'],
  ]);
  assert.deepEqual([...new Set(d.map((x) => x.gate))], [
    'scripts/ci-local-gates.sh', '.github/workflows/w.yml', 'scripts/run-governance-bootstrap-proof.mjs',
  ]);
});

const FILES = {
  'scripts/a.test.mjs': "test('x', () => {});\ntest('y', () => {});\nit('z', () => {});\n",
  'scripts/b.test.mjs': "test('x', () => {});\n",
};
const read = (f) => FILES[f];
const exists = (f) => f in FILES;
const decl = (file, floor, gate = 'g1') => ({ file, floor, gate, runner: 'node' });
const MANIFEST_OK = {
  'scripts/a.test.mjs': { runner: 'node', tests: 3, static: 3 },
  'scripts/b.test.mjs': { runner: 'node', tests: 1, static: 1 },
};

test('fixture: floors equal to the manifest with a fresh fingerprint pass', () => {
  assert.deepEqual(floorProblems({ declarations: [decl('scripts/a.test.mjs', 3), decl('scripts/a.test.mjs', 3, 'g2'), decl('scripts/b.test.mjs', 1)], manifest: MANIFEST_OK, read, exists, pending: [] }), []);
});

test('fixture: a floor lowered below the measured count fails', () => {
  assert.deepEqual(floorProblems({ declarations: [decl('scripts/a.test.mjs', 2), decl('scripts/b.test.mjs', 1)], manifest: MANIFEST_OK, read, exists, pending: [] }), [
    'FLOOR: scripts/a.test.mjs has floor 2 in g1 but its measured count is 3',
  ]);
});

test('fixture: two gates flooring one file differently fail', () => {
  const p = floorProblems({ declarations: [decl('scripts/a.test.mjs', 3), decl('scripts/a.test.mjs', 2, 'g2'), decl('scripts/b.test.mjs', 1)], manifest: MANIFEST_OK, read, exists, pending: [] });
  assert.deepEqual(p, [
    'DISAGREE: scripts/a.test.mjs floors differ between gates: g1=3, g2=2',
    'FLOOR: scripts/a.test.mjs has floor 2 in g2 but its measured count is 3',
  ]);
});

test('fixture: a test deleted without re-measuring fails even when floor and manifest agree', () => {
  const shrunk = { ...FILES, 'scripts/a.test.mjs': "test('x', () => {});\ntest('y', () => {});\n" };
  const p = floorProblems({ declarations: [decl('scripts/a.test.mjs', 3), decl('scripts/b.test.mjs', 1)], manifest: MANIFEST_OK, read: (f) => shrunk[f], exists, pending: [] });
  assert.deepEqual(p, ['STALE: scripts/a.test.mjs now declares 2 tests statically, 3 when measured; run --measure scripts/a.test.mjs']);
});

test('fixture: unmeasured, missing, runner-mismatched and orphan manifest entries fail', () => {
  const p = floorProblems({
    declarations: [decl('scripts/a.test.mjs', 3), decl('scripts/gone.test.mjs', 1), { ...decl('scripts/b.test.mjs', 1), runner: 'python-unittest' }],
    manifest: { 'scripts/a.test.mjs': MANIFEST_OK['scripts/a.test.mjs'], 'scripts/b.test.mjs': MANIFEST_OK['scripts/b.test.mjs'], 'scripts/old.test.mjs': { runner: 'node', tests: 1, static: 1 } },
    read, exists, pending: [],
  });
  assert.deepEqual(p, [
    'RUNNER: scripts/b.test.mjs is measured with node but floored with python-unittest',
    'MISSING: scripts/gone.test.mjs is floored but scripts/gone.test.mjs does not exist',
    `ORPHAN-ENTRY: ${MANIFEST} measures scripts/old.test.mjs, which no gate floors`,
  ]);
  const unmeasured = floorProblems({ declarations: [decl('scripts/a.test.mjs', 3)], manifest: {}, read, exists, pending: [] });
  assert.deepEqual(unmeasured, [`UNMEASURED: scripts/a.test.mjs has no entry in ${MANIFEST}; run --measure scripts/a.test.mjs`]);
});

test('fixture: the static fingerprint counts declarations, not look-alike calls', () => {
  const js = "test('a', () => {});\n  it('b', () => {});\ntest.each([1])('c', () => {});\nre.test(x);\nlatest(1);\nsplit('x');\nsubmit(1);\n";
  assert.equal(staticCount(js, 'node'), 3);
  assert.equal(staticCount('class T:\n    def test_a(self):\n    def test_b(self):\n    def helper(self):\n', 'python-unittest'), 2);
  assert.equal(staticCount('class T:\n    def test_a(self):\n', 'python-script'), 1);
  assert.equal(staticCount('print("PASS a")\nprint(f"PASS {x}")\nprint("CASE b")\n', 'python-pass'), 2);
});

test('governance-pending floors may only shrink (pinned to the exact five entries)', () => {
  assert.deepEqual(GOVERNANCE_PENDING.map((p) => `${p.gate} ${p.file} ${p.floor}`), [
    '.github/workflows/code-quality-gates.yml scripts/check-openapi-freshness.test.mjs 3',
    '.github/workflows/gate-integrity.yml scripts/portal-typecheck-baseline.test.mjs 18',
    '.github/workflows/gate-integrity.yml scripts/scan-edge-unchecked-writes.test.mjs 14',
    '.github/workflows/gate-integrity.yml scripts/shrink-only-ratchet.test.mjs 13',
    '.github/workflows/pr-spec-contract.yml scripts/check-pr-spec-contract.test.mjs 99',
  ]);
});

test('fixture: a governance-pending floor is exempt only while it matches exactly', () => {
  const pending = [{ gate: 'g2', file: 'scripts/a.test.mjs', floor: 2 }];
  const decls = [decl('scripts/a.test.mjs', 3), decl('scripts/a.test.mjs', 2, 'g2'), decl('scripts/b.test.mjs', 1)];
  assert.deepEqual(floorProblems({ declarations: decls, manifest: MANIFEST_OK, read, exists, pending }), []);
  const moved = [decl('scripts/a.test.mjs', 3), decl('scripts/a.test.mjs', 1, 'g2'), decl('scripts/b.test.mjs', 1)];
  assert.deepEqual(floorProblems({ declarations: moved, manifest: MANIFEST_OK, read, exists, pending }), [
    'STALE-PENDING: scripts/a.test.mjs no longer has floor 2 in g2; remove it from GOVERNANCE_PENDING',
    'DISAGREE: scripts/a.test.mjs floors differ between gates: g1=3, g2=1',
    'FLOOR: scripts/a.test.mjs has floor 1 in g2 but its measured count is 3',
  ]);
  const fixed = [{ gate: 'g2', file: 'scripts/a.test.mjs', floor: 3 }];
  assert.deepEqual(floorProblems({ declarations: [decl('scripts/a.test.mjs', 3, 'g2'), decl('scripts/b.test.mjs', 1)], manifest: MANIFEST_OK, read, exists, pending: fixed }), [
    'STALE-PENDING: scripts/a.test.mjs floor 3 in g2 already equals its measured count',
  ]);
});

test('fixture: an unfloored Python test file is an orphan; stale exemptions fail', () => {
  const declarations = [{ file: 'x/test_a.py x/test_b.py', floor: 2, gate: 'g', runner: 'python-unittest' }, { file: 'y/test_n.py', floor: 1, gate: 'g', runner: 'node' }];
  assert.deepEqual(pythonOrphanProblems({ pythonTestFiles: ['x/test_a.py', 'x/test_b.py', 'y/test_n.py', 'z/c_test.py', 'z/helper.py'], declarations, exempt: {} }), [
    'PY-ORPHAN: y/test_n.py runs under no gate floor',
    'PY-ORPHAN: z/c_test.py runs under no gate floor',
  ]);
  assert.deepEqual(pythonOrphanProblems({ pythonTestFiles: ['x/test_a.py', 'z/c_test.py'], declarations, exempt: { 'z/c_test.py': 'r', 'x/test_a.py': 'r', 'gone/test_g.py': 'r' } }), [
    'STALE-EXEMPT: gone/test_g.py is exempt but is not a tracked Python test file',
    'STALE-EXEMPT: x/test_a.py is floored now; remove its exemption',
  ]);
  assert.deepEqual(Object.keys(PYTHON_TEST_EXEMPT).sort(), [ // shrink-only
    'scripts/masterpiece/test_control_plane.py', 'scripts/sprint2_test.py', 'scripts/sprint4_test.py',
    'scripts/test_brightpath_semgrep_rules.py', 'scripts/test_code_quality_subgates.py',
  ]);
});

test('every floor in the repository equals its measured count and agrees across gates', () => {
  const declarations = floorDeclarations(loadSources(root));
  assert.ok(declarations.length >= 250, `suspiciously few floor declarations: ${declarations.length}`);
  const manifest = JSON.parse(readFileSync(join(root, MANIFEST), 'utf8'));
  const problems = floorProblems({
    declarations, manifest,
    read: (f) => readFileSync(join(root, f), 'utf8'),
    exists: (f) => existsSync(join(root, f)),
  });
  assert.deepEqual(problems, []);
});

test('the gate registers this suite with a floor equal to its own top-level test count', () => {
  const gates = readFileSync(join(root, 'scripts/ci-local-gates.sh'), 'utf8');
  const m = gates.match(/node_test_floor '[^']*' scripts\/check-test-floor-consistency\.test\.mjs (\d+)/);
  assert.ok(m, 'floor registration missing from ci-local-gates.sh');
  const own = readFileSync(fileURLToPath(import.meta.url), 'utf8');
  assert.equal(Number(m[1]), [...own.matchAll(/^test\(/gm)].length);
});
