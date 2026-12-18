// Spec clause: INV-VERIFY-062 (every scripts/**/*.test.mjs is executed by a registered gate).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, dirname, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const GUARD_WORKFLOW = '.github/workflows/workflow-guard-tests.yml';
const TEST_PATH = /scripts\/[A-Za-z0-9_./-]+\.test\.mjs/g;

// Accepted registration forms (each is already in use and each one runs the file with a
// pass/count check or fails the job on a non-zero exit):
//  1. `run_proof scripts/<f>.test.mjs <floor>` in any .github/workflows/*.yml. Counts tests and
//     passes from the TAP stream and fails below the floor. workflow-guard-tests.yml is the home
//     for new registrations; gate-integrity.yml already uses the same helper.
//  2. `node_test_floor '<label>' scripts/<f>.test.mjs <floor>` in scripts/ci-local-gates.sh (same
//     floor semantics; the path may sit on a backslash-continued line).
//  3. A `node --test ...scripts/<f>.test.mjs` command in scripts/ci-local-gates.sh or a workflow
//     (check-masterpiece-lifecycle, check-pr-spec-contract, prisma-schema-drift, ...). It runs
//     the file and fails on non-zero exit, but carries no count floor.
// Not accepted: a mention in a comment, echo/printf text, a paths: trigger, or a Python text
// assertion about the file; none of those executes it.

// Rule (CTO ruling 2026-10-18): a line registers a file only when `run_proof`, `node_test_floor`
// or `node --test` is the FIRST command segment of the line. Whatever follows `&&`, `||`, `;` or
// `|`, or sits inside `if`/`[`/`test`, is never a registration.

/**
 * Command segments that really execute: continuations joined; comments, echo/printf, YAML keys
 * other than `run:`, heredoc bodies, YAML `if:`/`continue-on-error` (step or job), `if`/`then` guarded lines (including multi-line if blocks) and `|| true`/`|| :` swallowed
 * lines dropped. A line yields only its first `&&` segment, which must START with its command and contain no `;`, `&` or `|`.
 */
export function commandLines(text) {
  const joined = text.replace(/\\\r?\n\s*/g, ' ');
  const out = [];
  let heredoc = null;
  let ifDepth = 0;
  const rawLines = joined.split('\n');
  const dropped = new Set(); // lines of YAML steps/jobs with an `if:` or a `continue-on-error` other than false
  const indentOf = (s) => s.match(/^\s*/)[0].length;
  const KEY = /^(\s*)(-\s+)?(if|continue-on-error):\s*(.*?)\s*$/;
  for (let i = 0; i < rawLines.length; i++) {
    const m = rawLines[i].match(KEY);
    if (!m) continue;
    const value = m[4].replace(/\s+#.*$/, '');
    if (m[3] === 'continue-on-error' && /^(?:false|['"]false['"])$/.test(value)) continue;
    const keyIndent = m[1].length + (m[2] ? m[2].length : 0);
    let start;
    let end = i + 1;
    if (m[2]) { // `- if: ...` is the first key of a list item that spans until the next line at or left of the dash
      start = i;
      while (end < rawLines.length && !(rawLines[end].trim() && indentOf(rawLines[end]) <= m[1].length)) end++;
    } else { // a key of the enclosing mapping (step or job): drop from its parent line to the end of that mapping
      start = i;
      while (start > 0 && !(rawLines[start - 1].trim() && indentOf(rawLines[start - 1]) < keyIndent)) start--;
      if (start > 0) start--;
      while (end < rawLines.length && !(rawLines[end].trim() && indentOf(rawLines[end]) < keyIndent)) end++;
    }
    for (let k = start; k < end; k++) dropped.add(k);
  }
  for (const [idx, raw] of rawLines.entries()) {
    if (dropped.has(idx)) continue;
    const l = raw.trim();
    if (heredoc !== null) { if (l === heredoc) heredoc = null; continue; }
    const hd = l.match(/<<-?\s*(['"]?)([A-Za-z_][A-Za-z0-9_]*)\1/);
    if (hd) heredoc = hd[2];
    if (!l || l.startsWith('#')) continue;
    if (/^-\s+\w+:/.test(l)) ifDepth = 0; // a new YAML step ends any unbalanced shell-looking `if`
    const inIf = ifDepth > 0 || /^if\b/.test(l);
    ifDepth = Math.max(0, ifDepth + (l.match(/(?:^|[;&|(]\s*)if\s+(?!\()/g) ?? []).length - (l.match(/(?:^|[;&|(]\s*)fi\b/g) ?? []).length);
    if (inIf || /^(?:elif|then|else)\b/.test(l) || /;\s*then\b/.test(l)) continue;
    if (/\|\|/.test(l)) continue; // any `||` fallback (true, :, exit 0, echo ok, ...) can swallow the exit code
    const body = l.replace(/^-\s+/, '').replace(/^run:\s*(?:[|>][-+]?\s*)?['"]?/, '')
      .replace(/^[A-Za-z_][A-Za-z0-9_]*=\$\(\s*/, '');
    const seg = body.split('&&')[0].trim(); // first command segment only
    // `;`, a lone `&` (background) or `|` after masking redirections can discard the exit code
    if (/[;&|]/.test(seg.replace(/\d*[<>]&\d*-?/g, ''))) continue;
    if (seg && !/^(?:echo|printf)\b/.test(seg)) out.push(seg);
  }
  return out;
}

// `node --test` flags that make a run execute fewer (or zero) tests than the file holds.
const NARROWING = /(?:^|\s)--test-(?:name-pattern|skip-pattern|only|shard)(?:[=\s]|$)/;
const isNodeTest = (line) => /^node\s+--test\b/.test(line) && !NARROWING.test(line);

/** Map of registered test path -> { form, floor } extracted from gate sources. */
export function registrations({ workflows, gatesScript }) {
  const out = new Map();
  const add = (path, entry) => { if (!out.has(path) || entry.floor !== null) out.set(path, entry); };
  for (const [name, text] of Object.entries(workflows)) {
    for (const line of commandLines(text)) {
      const rp = line.match(/^run_proof\s+(scripts\/\S+\.test\.mjs)\s+(\d+)\s*$/);
      if (rp) { add(rp[1], { form: `run_proof (${name})`, floor: Number(rp[2]) }); continue; }
      if (isNodeTest(line)) for (const p of line.match(TEST_PATH) ?? []) add(p, { form: `node --test (${name})`, floor: null });
    }
  }
  for (const line of commandLines(gatesScript)) {
    const nf = line.match(/^node_test_floor\s+(?:'[^']*'|"[^"]*")\s+(scripts\/\S+\.test\.mjs)\s+(\d+)\s*$/);
    if (nf) { add(nf[1], { form: 'node_test_floor (ci-local-gates.sh)', floor: Number(nf[2]) }); continue; }
    if (isNodeTest(line)) for (const p of line.match(TEST_PATH) ?? []) add(p, { form: 'node --test (ci-local-gates.sh)', floor: null });
  }
  return out;
}

/**
 * Disclosed debt: files that need the installed workspace, which the lightweight guard
 * workflow does not provision, so no gate runs them yet. This list may only shrink: an entry that is registered or
 * missing fails below, and its size is pinned.
 */
export const UNREGISTERED_DEBT = [
  'scripts/masterpiece/vitest-proof-reporter.test.mjs',
];

export function registrationProblems({ testFiles, registered, debt }) {
  const problems = [];
  const files = new Set(testFiles);
  for (const f of [...files].sort()) {
    if (!registered.has(f) && !debt.includes(f)) problems.push(`ORPHAN: ${f} is executed by no registered gate`);
  }
  for (const [p, e] of [...registered].sort()) {
    if (!files.has(p)) problems.push(`STALE: ${p} is registered (${e.form}) but does not exist`);
    if (e.floor !== null && !(e.floor >= 1)) problems.push(`FLOOR: ${p} has a floor below 1`);
  }
  for (const p of debt) {
    if (!files.has(p)) problems.push(`STALE-DEBT: ${p} is listed as unregistered but does not exist`);
    else if (registered.has(p)) problems.push(`STALE-DEBT: ${p} is now registered; remove it from UNREGISTERED_DEBT`);
  }
  return problems;
}

const isFlutterToolTest = (name) => /^(?:test_.*\.py|.*_test\.py|.*\.test\.sh|.*_test\.dart|test_.*\.dart)$/.test(name);

function flutterToolRegistrations(gatesScript) {
  const registered = new Map();
  for (const line of commandLines(gatesScript)) {
    const match = line.match(/^(?:PYTHONPATH=(?:"[^"]*"|'[^']*'|\S+)\s+)?python_test_floor\s+(?:'[^']*'|"[^"]*")\s+([1-9]\d*)\s+(apps\/flutter\/(?:tool|scripts)\/\S+\.py)\s*$/);
    if (match) registered.set(match[2], { form: 'python_test_floor (ci-local-gates.sh)', floor: Number(match[1]) });
  }
  return registered;
}

function walk(dir, out = [], matches = (name) => name.endsWith('.test.mjs')) {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    if (e.name === 'node_modules') continue;
    const p = join(dir, e.name);
    if (e.isDirectory()) walk(p, out, matches);
    else if (e.isFile() && matches(e.name)) out.push(relative(root, p).split('\\').join('/'));
  }
  return out;
}

function loadSources() {
  const wfDir = join(root, '.github', 'workflows');
  const workflows = {};
  for (const f of readdirSync(wfDir)) if (/\.ya?ml$/.test(f)) workflows[f] = readFileSync(join(wfDir, f), 'utf8');
  return { workflows, gatesScript: readFileSync(join(root, 'scripts', 'ci-local-gates.sh'), 'utf8') };
}

const FIX_GATES = "node_test_floor 'x' \\\n  scripts/a.test.mjs 3\n# scripts/c.test.mjs 9\necho \"scripts/d.test.mjs\"\n";
const FIX_WF = { 'workflow-guard-tests.yml': '          run_proof scripts/b.test.mjs 4\n          # run_proof scripts/e.test.mjs 2\n' };

test('fixture: registrations reads run_proof and node_test_floor, ignoring comments and echo', () => {
  const r = registrations({ workflows: FIX_WF, gatesScript: FIX_GATES });
  assert.deepEqual([...r.keys()].sort(), ['scripts/a.test.mjs', 'scripts/b.test.mjs']);
  assert.equal(r.get('scripts/a.test.mjs').floor, 3);
  assert.equal(r.get('scripts/b.test.mjs').floor, 4);
});

test('fixture: an unregistered test file is reported as an orphan', () => {
  const registered = registrations({ workflows: FIX_WF, gatesScript: FIX_GATES });
  const p = registrationProblems({ testFiles: ['scripts/a.test.mjs', 'scripts/b.test.mjs', 'scripts/c.test.mjs', 'scripts/d.test.mjs'], registered, debt: [] });
  assert.deepEqual(p, ['ORPHAN: scripts/c.test.mjs is executed by no registered gate', 'ORPHAN: scripts/d.test.mjs is executed by no registered gate']);
  for (const name of ['test_driver.py', 'driver_test.py', 'driver.test.sh', 'driver_test.dart', 'test_driver.dart']) {
    assert.ok(isFlutterToolTest(name), name);
  }
  for (const name of ['driver.py', 'runner.sh', 'driver.dart']) assert.equal(isFlutterToolTest(name), false, name);
  const file = 'apps/flutter/tool/test_fixture.py';
  const registration = `PYTHONPATH="$PWD/apps/flutter/tool" python_test_floor 'fixture' 15 ${file}\n`;
  assert.deepEqual(registrationProblems({ testFiles: [file], registered: flutterToolRegistrations(registration), debt: [] }), []);
  for (const source of ['', `# ${registration}`, `echo "${file}"\n`, `${registration.trim()} || true\n`, `if false; then\n${registration}fi\n`]) {
    assert.deepEqual(registrationProblems({ testFiles: [file], registered: flutterToolRegistrations(source), debt: [] }), [
      `ORPHAN: ${file} is executed by no registered gate`,
    ]);
  }
});

test('fixture: a registration whose file does not exist is reported as stale', () => {
  const registered = registrations({ workflows: FIX_WF, gatesScript: FIX_GATES });
  const p = registrationProblems({ testFiles: ['scripts/a.test.mjs'], registered, debt: [] });
  assert.deepEqual(p, ['STALE: scripts/b.test.mjs is registered (run_proof (workflow-guard-tests.yml)) but does not exist']);
});

test('fixture: a node --test command line registers its files; a mere mention does not', () => {
  const r = registrations({ workflows: {}, gatesScript: 'node --test scripts/p.test.mjs\nnode --test scripts/q.test.mjs\nstatus "see scripts/r.test.mjs"\n' });
  assert.deepEqual([...r.keys()].sort(), ['scripts/p.test.mjs', 'scripts/q.test.mjs']);
});

test('fixture: debt entries that are registered or missing are reported', () => {
  const registered = registrations({ workflows: FIX_WF, gatesScript: '' });
  const p = registrationProblems({ testFiles: ['scripts/b.test.mjs', 'scripts/z.test.mjs'], registered, debt: ['scripts/b.test.mjs', 'scripts/z.test.mjs', 'scripts/gone.test.mjs'] });
  assert.deepEqual(p, [
    'STALE-DEBT: scripts/b.test.mjs is now registered; remove it from UNREGISTERED_DEBT',
    'STALE-DEBT: scripts/gone.test.mjs is listed as unregistered but does not exist',
  ]);
});

test('fixture: lines that do not execute the file are not registrations', () => {
  const nodeOnly = (t) => [...registrations({ workflows: { 'w.yml': t }, gatesScript: '' }).keys()];
  assert.deepEqual(nodeOnly('      - name: Run node --test scripts/n1.test.mjs\n'), []);
  assert.deepEqual(nodeOnly('if false; then node --test scripts/n2.test.mjs; fi\n'), []);
  assert.deepEqual(nodeOnly('if false\nthen\n  node --test scripts/n2.test.mjs\nfi\n'), []);
  assert.deepEqual(nodeOnly('node --test scripts/n3.test.mjs || true\n'), []);
  assert.deepEqual(nodeOnly('node --test scripts/n6.test.mjs || echo ok\n'), []);
  assert.deepEqual(nodeOnly('node --test scripts/n7.test.mjs || exit 0\n'), []);
  assert.deepEqual(nodeOnly('    steps:\n      - name: soft\n        continue-on-error: true\n        run: node --test scripts/n8.test.mjs\n'), []);
  assert.deepEqual(nodeOnly('      - name: soft\n        run: node --test scripts/n9.test.mjs\n        continue-on-error: true\n'), []);
  assert.deepEqual(nodeOnly('      - name: soft\n        continue-on-error: true\n        run: |\n          node --test scripts/n10.test.mjs\n      - name: hard\n        run: node --test scripts/n11.test.mjs\n'), ['scripts/n11.test.mjs']);
  assert.deepEqual(nodeOnly('      - name: hard\n        continue-on-error: false\n        run: node --test scripts/n12.test.mjs\n'), ['scripts/n12.test.mjs']);
  assert.deepEqual(nodeOnly('node --test scripts/a3.test.mjs; true\n'), []);
  assert.deepEqual(nodeOnly('node --test scripts/a3b.test.mjs; echo done\n'), []);
  assert.deepEqual(nodeOnly('node --test scripts/a2.test.mjs &\n'), []);
  assert.deepEqual(nodeOnly('node --test scripts/a2b.test.mjs | cat\n'), []);
  assert.deepEqual(nodeOnly('      - name: off\n        if: ${{ false }}\n        run: node --test scripts/i1.test.mjs\n'), []);
  assert.deepEqual(nodeOnly('      - if: ${{ false }}\n        run: node --test scripts/i2.test.mjs\n      - run: node --test scripts/i3.test.mjs\n'), ['scripts/i3.test.mjs']);
  assert.deepEqual(nodeOnly('      - name: soft\n        continue-on-error: ${{ true }}\n        run: node --test scripts/c1.test.mjs\n'), []);
  assert.deepEqual(nodeOnly('jobs:\n  a:\n    continue-on-error: true\n    steps:\n      - run: node --test scripts/j1.test.mjs\n  b:\n    steps:\n      - run: node --test scripts/j2.test.mjs\n'), ['scripts/j2.test.mjs']);
  assert.deepEqual(nodeOnly('jobs:\n  a:\n    runs-on: x\n    steps:\n      - run: node --test scripts/j3.test.mjs\n    continue-on-error: true\n'), []);
  assert.deepEqual(nodeOnly('jobs:\n  a:\n    if: false\n    steps:\n      - run: node --test scripts/j4.test.mjs\n  b:\n    steps:\n      - run: node --test scripts/j5.test.mjs 2>&1\n'), ['scripts/j5.test.mjs']);
  assert.deepEqual(nodeOnly('node --test --test-name-pattern=zzz scripts/f1.test.mjs\n'), []);
  assert.deepEqual(nodeOnly('node --test --test-skip-pattern=. scripts/f2.test.mjs\n'), []);
  assert.deepEqual(nodeOnly('node --test --test-only scripts/f3.test.mjs\n'), []);
  assert.deepEqual(nodeOnly('node --test --test-shard=1/2 scripts/f4.test.mjs\n'), []);
  assert.deepEqual(nodeOnly('node --test --test-name-pattern zzz scripts/f5.test.mjs\n'), []);
  assert.deepEqual(nodeOnly('run: \'[ -n "$X" ] && node --test scripts/g1.test.mjs\'\n'), []);
  assert.deepEqual(nodeOnly('[[ -n "$X" ]] && node --test scripts/g2.test.mjs\n'), []);
  assert.deepEqual(nodeOnly('test -n "$X" && node --test scripts/g3.test.mjs\n'), []);
  assert.deepEqual(nodeOnly('cd x && node --test scripts/g4.test.mjs\n'), []);
  assert.deepEqual(nodeOnly('node scripts/chk.mjs --selftest && node --test scripts/z7.test.mjs\n'), []);
  assert.deepEqual(nodeOnly('node --test scripts/g5.test.mjs\n'), ['scripts/g5.test.mjs']);
  assert.deepEqual(nodeOnly('false && node --test scripts/z1.test.mjs\n'), []);
  assert.deepEqual(nodeOnly('command -v foo && node --test scripts/z5.test.mjs\n'), []);
  assert.deepEqual(nodeOnly('export A=1 && pnpm install && node --test scripts/z6.test.mjs\n'), []);
  assert.deepEqual(nodeOnly('cat <<EOF\nnode --test scripts/n4.test.mjs\nrun_proof scripts/n5.test.mjs 3\nEOF\n'), []);
  assert.deepEqual(nodeOnly("cat <<'EOF'\nrun_proof scripts/n5.test.mjs 3\nEOF\n"), []);
  assert.deepEqual(nodeOnly('out=$(node --test scripts/asg.test.mjs 2>&1)\n'), ['scripts/asg.test.mjs']);
  assert.deepEqual(nodeOnly('        run: node --test scripts/ok.test.mjs\n'), ['scripts/ok.test.mjs']);
  assert.deepEqual(nodeOnly('cat <<EOF\nx\nEOF\nnode --test scripts/after.test.mjs\n'), ['scripts/after.test.mjs']);
});

test('every scripts/**/*.test.mjs is executed by a registered gate and every registration exists', () => {
  const testFiles = walk(join(root, 'scripts'));
  assert.ok(testFiles.length >= 50, `suspiciously few test files found: ${testFiles.length}`);
  const registered = registrations(loadSources());
  assert.deepEqual(registrationProblems({ testFiles, registered, debt: UNREGISTERED_DEBT }), []);
  for (const p of UNREGISTERED_DEBT) assert.ok(existsSync(join(root, p)), p);
  const flutterFiles = walk(join(root, 'apps/flutter/tool'), [], isFlutterToolTest);
  assert.ok(flutterFiles.length >= 1, 'Flutter tool test tree is empty');
  const flutterScripts = join(root, 'apps/flutter/scripts');
  if (existsSync(flutterScripts)) flutterFiles.push(...walk(flutterScripts, [], isFlutterToolTest));
  assert.deepEqual(registrationProblems({
    testFiles: flutterFiles,
    registered: flutterToolRegistrations(loadSources().gatesScript),
    debt: [],
  }), []);
});

test('unregistered debt may only shrink (pinned to the exact one entry)', () => {
  assert.deepEqual([...UNREGISTERED_DEBT], [
    'scripts/masterpiece/vitest-proof-reporter.test.mjs',
  ]);
});

test('the former orphans and this guard are registered with run_proof in workflow-guard-tests.yml', () => {
  const wf = readFileSync(join(root, GUARD_WORKFLOW), 'utf8');
  for (const f of [
    'branch-governance-maintenance', 'check-governance-bootstrap-source', 'check-portal-coverage-surface',
    'verify-vercel-deployment', 'owner-pending-migrations-runbook', 'script-tests-registered',
  ]) assert.match(wf, new RegExp(`^\\s*run_proof scripts/${f}\\.test\\.mjs \\d+\\s*$`, 'm'), f);
});

// INV-VERIFY-062 (2026-12-17): a node_test_floor call whose exit status is not recorded into `fail` by
// the very next line is a fail-open gate (a floor line inserted between another call and its status check
// silently disarmed seed-bound-invitation in d1571783b9). Continued (backslash) calls end at their last line.
const STATUS_LINE = /^\s*\[ \$\? -ne 0 \] && fail=1\s*$/;
function unrecordedFloorCalls(text) {
  const lines = text.split('\n');
  const bad = [];
  for (let i = 0; i < lines.length; i++) {
    if (!/^\s*node_test_floor\s/.test(lines[i])) continue;
    let end = i;
    while (/\\\s*$/.test(lines[end]) && end + 1 < lines.length) end++;
    if (!/\|\|\s*fail=1\s*$/.test(lines[end]) && !STATUS_LINE.test(lines[end + 1] ?? '')) bad.push(i + 1);
    i = end;
  }
  return bad;
}

test('fixture: a node_test_floor call not followed by its own status check is reported', () => {
  const ok = "node_test_floor() {\n  x\n}\nnode_test_floor 'a' t/a.test.mjs 1\n[ $? -ne 0 ] && fail=1\nnode_test_floor 'b' \\\n  t/b.test.mjs 2\n[ $? -ne 0 ] && fail=1\nnode_test_floor 'c' t/c.test.mjs 3 || fail=1\n";
  assert.deepEqual(unrecordedFloorCalls(ok), []);
  const inserted = "node_test_floor 'a' t/a.test.mjs 1\nnode_test_floor 'b' t/b.test.mjs 2\n[ $? -ne 0 ] && fail=1\n";
  assert.deepEqual(unrecordedFloorCalls(inserted), [1]);
  assert.deepEqual(unrecordedFloorCalls("node_test_floor 'b' \\\n  t/b.test.mjs 2\necho done\n"), [1]);
  assert.deepEqual(unrecordedFloorCalls("node_test_floor 'z' t/z.test.mjs 1\n"), [1]);
});

test('every node_test_floor call in ci-local-gates.sh records its own exit status on the next line', () => {
  const gates = readFileSync(join(root, 'scripts/ci-local-gates.sh'), 'utf8');
  assert.ok([...gates.matchAll(/^\s*node_test_floor\s/gm)].length >= 100, 'suspiciously few node_test_floor calls');
  assert.deepEqual(unrecordedFloorCalls(gates), []);
});

// The floor registered in workflow-guard-tests.yml must equal the real test count, so deleting a
// test cannot pass under a looser floor. Every test is a top-level test( call in this file.
test('registered floor equals the real test count', () => {
  const guard = readFileSync(join(root, GUARD_WORKFLOW), 'utf8');
  const m = guard.match(/run_proof scripts\/script-tests-registered\.test\.mjs (\d+)/);
  assert.ok(m, 'floor registration missing from workflow-guard-tests.yml');
  const own = readFileSync(fileURLToPath(import.meta.url), 'utf8');
  assert.equal(Number(m[1]), [...own.matchAll(/^test\(/gm)].length);
});

// INV-VERIFY-062 (2026-12-18): one file registered with a floor in two gates (a workflow run_proof
// and a ci-local-gates.sh node_test_floor) must carry the same floor in both, so the looser copy
// cannot keep passing after tests are deleted (check-governance-bootstrap-source sat at 29 in
// workflow-guard-tests.yml while ci-local-gates.sh required 34).
// A third registry, scripts/run-governance-bootstrap-proof.mjs (PROOFS: ['scripts/<f>.test.mjs', floor]),
// is run by the gate-integrity required job and is compared too.
export function floorDisagreements({ workflows, gatesScript, proofRunner = '' }) {
  const floors = new Map();
  const add = (path, form, floor) => { if (!floors.has(path)) floors.set(path, []); floors.get(path).push(`${form}=${floor}`); };
  for (const [name, text] of Object.entries(workflows)) {
    for (const line of commandLines(text)) {
      const rp = line.match(/^run_proof\s+(scripts\/\S+\.test\.mjs)\s+(\d+)\s*$/);
      if (rp) add(rp[1], name, Number(rp[2]));
    }
  }
  for (const line of commandLines(gatesScript)) {
    const nf = line.match(/^node_test_floor\s+(?:'[^']*'|"[^"]*")\s+(scripts\/\S+\.test\.mjs)\s+(\d+)\s*$/);
    if (nf) add(nf[1], 'ci-local-gates.sh', Number(nf[2]));
  }
  for (const m of proofRunner.matchAll(/^\s*\['(scripts\/\S+\.test\.mjs)',\s*(\d+)\],?\s*$/gm)) add(m[1], 'run-governance-bootstrap-proof.mjs', Number(m[2]));
  return [...floors].filter(([, fs]) => new Set(fs.map((f) => f.split('=').pop())).size > 1)
    .map(([p, fs]) => `FLOOR-MISMATCH: ${p} ${fs.join(' ')}`).sort();
}

test('fixture: a file whose floors differ between a workflow and ci-local-gates.sh is reported', () => {
  const wf = { 'a.yml': '          run_proof scripts/a.test.mjs 3\n          run_proof scripts/b.test.mjs 4\n' };
  const gates = "node_test_floor 'x' \\\n  scripts/a.test.mjs 3\n[ $? -ne 0 ] && fail=1\nnode_test_floor 'y' scripts/b.test.mjs 5\n";
  assert.deepEqual(floorDisagreements({ workflows: wf, gatesScript: gates }), ['FLOOR-MISMATCH: scripts/b.test.mjs a.yml=4 ci-local-gates.sh=5']);
});

test('fixture: the governance proof runner registry is compared with the other gates', () => {
  const runner = "const PROOFS = [\n  ['scripts/a.test.mjs', 2],\n  ['scripts/c.test.mjs', 7],\n];\n";
  const wf = { 'w.yml': '          run_proof scripts/a.test.mjs 3\n          run_proof scripts/c.test.mjs 7\n' };
  assert.deepEqual(floorDisagreements({ workflows: wf, gatesScript: '', proofRunner: runner }),
    ['FLOOR-MISMATCH: scripts/a.test.mjs w.yml=3 run-governance-bootstrap-proof.mjs=2']);
});

// Disclosed debt (2026-12-18): these floors sit inside the gate-integrity required job, whose
// step text is hash-pinned by scripts/check-governance-bootstrap-source.mjs (INV-SEC-084), so
// raising them is a governance-pin change left to the CTO. ci-local-gates.sh already carries the
// real count. Shrink-only: an entry that agrees again, or a new mismatch, fails below.
export const FLOOR_MISMATCH_DEBT = [
  'scripts/portal-typecheck-baseline.test.mjs',
  'scripts/scan-edge-unchecked-writes.test.mjs',
  'scripts/shrink-only-ratchet.test.mjs',
];

test('every file registered with a floor in more than one gate carries the same floor in each', () => {
  const runner = readFileSync(join(root, 'scripts/run-governance-bootstrap-proof.mjs'), 'utf8');
  assert.match(runner, /^const PROOFS = \[$/m, 'proof runner registry moved; update floorDisagreements');
  const found = floorDisagreements({ ...loadSources(), proofRunner: runner });
  const paths = found.map((f) => f.split(' ')[1]);
  assert.deepEqual(paths.filter((p) => !FLOOR_MISMATCH_DEBT.includes(p)), [], found.join('\n'));
  assert.deepEqual(FLOOR_MISMATCH_DEBT.filter((p) => !paths.includes(p)), [], 'stale FLOOR_MISMATCH_DEBT entry: remove it');
  assert.equal(FLOOR_MISMATCH_DEBT.length, 3, 'FLOOR_MISMATCH_DEBT may only shrink');
});
