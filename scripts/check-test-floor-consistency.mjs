#!/usr/bin/env node
// Spec clause: INV-VERIFY-205 (every declared test floor equals the measured count of
// its file and every gate that floors one file declares the same number).
//
// A floor is the minimum test count a gate demands from one test file. These forms
// declare one:
//   ci-local-gates.sh   node_test_floor '<label>' <file> <n>
//                       python_test_floor '<label>' <n> <file>...
//                       python_script_floor '<label>' <n> <file>   (python3 <file>; unittest "Ran N")
//                       python_pass_floor '<label>' <n> <file>     (python3 <file>; "PASS " lines)
//   workflows           run_proof <file> <n>
//                       out=$(node --test --test-reporter=tap <file> ...) ... -lt <n>
//   gate-integrity.yml  scripts/run-governance-bootstrap-proof.mjs PROOFS [<file>, <n>]
//
// Usage:
//   node scripts/check-test-floor-consistency.mjs            static check (fast; the gate)
//   node scripts/check-test-floor-consistency.mjs --report   file | floor per gate | manifest
//   node scripts/check-test-floor-consistency.mjs --measure [file...]
//        run each floored file once with its gate's runner and rewrite
//        scripts/test-counts.generated.json (all files, or only those named)
//   node scripts/check-test-floor-consistency.mjs --measure --accept-env-failures file...
//        also record a failing run's count, marked env_failed, when the count cannot depend on
//        the failure: a unittest "Ran N", or a node file with no subtest construct whose file
//        loaded. Every other failure stays unmeasured.
//
// The static check never runs a test. It compares every floor with the committed
// manifest, and proves the manifest fresh by a static fingerprint: the number of test
// declarations (`test(`/`it(` for node, `def test_` for unittest, `print(...PASS` for
// pass-line scripts) recorded when the file was measured. Deleting or adding a test
// declaration without re-measuring changes the fingerprint and fails the check.
import { spawnSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
export const MANIFEST = 'scripts/test-counts.generated.json';
const GATES = 'scripts/ci-local-gates.sh';
const GOVERNANCE_PROOF = 'scripts/run-governance-bootstrap-proof.mjs';
const LABEL = String.raw`(?:'[^']*'|"[^"]*")`;

/** Shell command segments: continuations joined, comments dropped, `&&` chains split. */
function shellSegments(text) {
  const out = [];
  for (const raw of text.replace(/\\\r?\n\s*/g, ' ').split('\n')) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    for (const seg of line.split('&&')) out.push(seg.trim());
  }
  return out;
}

const runnerOf = (file) => (file.endsWith('.py') ? 'python-unittest' : 'node');

/** Every floor declaration: { file, floor, gate, runner }. `file` may name several python modules. */
export function floorDeclarations({ gatesScript, workflows, governanceProof }) {
  const out = [];
  for (const seg of shellSegments(gatesScript)) {
    let m = seg.match(new RegExp(String.raw`^node_test_floor\s+${LABEL}\s+(\S+)\s+(\d+)$`));
    if (m) { out.push({ file: m[1], floor: Number(m[2]), gate: GATES, runner: 'node' }); continue; }
    m = seg.match(new RegExp(String.raw`^python_test_floor\s+${LABEL}\s+(\d+)\s+(.+)$`));
    if (m) {
      out.push({ file: m[2].trim().split(/\s+/).join(' '), floor: Number(m[1]), gate: GATES, runner: 'python-unittest' });
      continue;
    }
    m = seg.match(new RegExp(String.raw`^python_(script|pass)_floor\s+${LABEL}\s+(\d+)\s+(\S+)$`));
    if (m) out.push({ file: m[3], floor: Number(m[2]), gate: GATES, runner: `python-${m[1]}` });
  }
  for (const [name, text] of Object.entries(workflows).sort()) {
    const gate = `.github/workflows/${name}`;
    for (const seg of shellSegments(text)) {
      const m = seg.match(/^run_proof\s+(\S+)\s+(\d+)$/);
      if (m) out.push({ file: m[1], floor: Number(m[2]), gate, runner: runnerOf(m[1]) });
    }
    const inline = /node --test --test-reporter=tap (\S+\.test\.mjs)[^\n]*\n(?:[^\n]*\n){0,8}?[^\n]*"\$tests" -lt (\d+)/g;
    for (const m of text.matchAll(inline)) out.push({ file: m[1], floor: Number(m[2]), gate, runner: 'node' });
  }
  for (const m of (governanceProof ?? '').matchAll(/\[\s*'([^']+\.test\.mjs)',\s*(\d+)\s*\]/g)) {
    out.push({ file: m[1], floor: Number(m[2]), gate: GOVERNANCE_PROOF, runner: 'node' });
  }
  return out;
}

/** Static fingerprint of a test file: the number of test declarations it spells out. */
export function staticCount(text, runner) {
  if (runner === 'python-unittest' || runner === 'python-script') return (text.match(/^\s*def test_\w*\s*\(/gm) ?? []).length;
  if (runner === 'python-pass') return (text.match(/\bprint\(\s*f?["']PASS\b/g) ?? []).length;
  return (text.match(/(?<![\w.$])(?:test|it)(?:\.(?:each|concurrent|serial))?\s*\(/g) ?? []).length;
}

function fingerprint(file, runner, read) {
  return file.split(' ').reduce((n, f) => n + staticCount(read(f), runner), 0);
}

/**
 * Floors in digest-pinned required jobs (INV-VERIFY-050): they change only through governance
 * maintenance, so each is disclosed here with its exact current value. Shrink-only: an entry
 * whose declaration changed, or that already equals the measured count, fails.
 */
export const GOVERNANCE_PENDING = Object.freeze([
  { gate: '.github/workflows/code-quality-gates.yml', file: 'scripts/check-openapi-freshness.test.mjs', floor: 3 },
  { gate: '.github/workflows/gate-integrity.yml', file: 'scripts/portal-typecheck-baseline.test.mjs', floor: 18 },
  { gate: '.github/workflows/gate-integrity.yml', file: 'scripts/scan-edge-unchecked-writes.test.mjs', floor: 14 },
  { gate: '.github/workflows/gate-integrity.yml', file: 'scripts/shrink-only-ratchet.test.mjs', floor: 13 },
  { gate: '.github/workflows/pr-spec-contract.yml', file: 'scripts/check-pr-spec-contract.test.mjs', floor: 99 },
].map(Object.freeze));

/**
 * Counts this cloud measurement could not take (Docker PostgreSQL absent). Their manifest entry
 * records the current floor with an `unverified` reason; shrink-only: `--measure <file>` on a host
 * with Docker replaces the entry and the file leaves this list.
 */
export const UNVERIFIED = Object.freeze([
  'scripts/migration-class.postgres.test.mjs',
  'scripts/required-leaf-scope.postgres.test.mjs',
]);

/**
 * Python test files no gate may run, each with its reason. Shrink-only (INV-VERIFY-206).
 */
export const PYTHON_TEST_EXEMPT = Object.freeze({
  'scripts/sprint2_test.py': 'live HTTP probe of the hosted production backend, not a hermetic suite',
  'scripts/sprint4_test.py': 'live HTTP probe of the hosted production backend, not a hermetic suite',
  'scripts/masterpiece/test_control_plane.py': 'runs in the background block of ci-local-gates.sh under its own floor (_cp_tests), a form this checker does not parse',
  'scripts/test_brightpath_semgrep_rules.py': 'run by ci-local-gates.sh and code-quality-gates.yml as python3 <file>, exit status only, no count floor',
  'scripts/test_code_quality_subgates.py': 'GodFileTests floored by G4_PROOF_COUNT in ci-local-gates.sh; the full module runs in code-quality-gates.yml with no count floor',
});

export const isPythonTestFile = (path) => /(?:^|\/)(?:test_[^/]*|[^/]*_test)\.py$/.test(path);

/** Every Python test file must be floored by a python runner or exempt (INV-VERIFY-206). */
export function pythonOrphanProblems({ pythonTestFiles, declarations, exempt }) {
  const floored = new Set(declarations.filter((d) => d.runner.startsWith('python')).flatMap((d) => d.file.split(' ')));
  const files = new Set(pythonTestFiles.filter(isPythonTestFile));
  const problems = [];
  for (const f of [...files].sort()) {
    if (!floored.has(f) && !(f in exempt)) problems.push(`PY-ORPHAN: ${f} runs under no gate floor`);
  }
  for (const f of Object.keys(exempt).sort()) {
    if (!files.has(f)) problems.push(`STALE-EXEMPT: ${f} is exempt but is not a tracked Python test file`);
    else if (floored.has(f)) problems.push(`STALE-EXEMPT: ${f} is floored now; remove its exemption`);
  }
  return problems;
}

export function floorProblems({ declarations, manifest, read, exists, pending = GOVERNANCE_PENDING }) {
  const problems = [];
  const isPending = (d) => pending.some((p) => p.gate === d.gate && p.file === d.file && p.floor === d.floor);
  for (const p of pending) {
    if (!declarations.some((d) => d.gate === p.gate && d.file === p.file && d.floor === p.floor)) {
      problems.push(`STALE-PENDING: ${p.file} no longer has floor ${p.floor} in ${p.gate}; remove it from GOVERNANCE_PENDING`);
    } else if (manifest[p.file]?.tests === p.floor) {
      problems.push(`STALE-PENDING: ${p.file} floor ${p.floor} in ${p.gate} already equals its measured count`);
    }
  }
  const byFile = new Map();
  for (const d of declarations) {
    if (isPending(d)) continue;
    if (!byFile.has(d.file)) byFile.set(d.file, []);
    byFile.get(d.file).push(d);
  }
  for (const [file, decls] of [...byFile].sort(([a], [b]) => a.localeCompare(b))) {
    const floors = [...new Set(decls.map((d) => d.floor))];
    if (floors.length > 1) {
      problems.push(`DISAGREE: ${file} floors differ between gates: ${decls.map((d) => `${d.gate}=${d.floor}`).join(', ')}`);
    }
    const missing = file.split(' ').filter((f) => !exists(f));
    if (missing.length) { problems.push(`MISSING: ${file} is floored but ${missing.join(', ')} does not exist`); continue; }
    const entry = manifest[file];
    if (!entry) { problems.push(`UNMEASURED: ${file} has no entry in ${MANIFEST}; run --measure ${file}`); continue; }
    if (entry.unverified !== undefined && !UNVERIFIED.includes(file)) problems.push(`UNVERIFIED: ${file} carries an unverified count but is not in the pinned UNVERIFIED list`);
    if (entry.runner !== decls[0].runner) problems.push(`RUNNER: ${file} is measured with ${entry.runner} but floored with ${decls[0].runner}`);
    for (const d of decls) {
      if (d.floor !== entry.tests) problems.push(`FLOOR: ${file} has floor ${d.floor} in ${d.gate} but its measured count is ${entry.tests}`);
    }
    const now = fingerprint(file, entry.runner, read);
    if (now !== entry.static) {
      problems.push(`STALE: ${file} now declares ${now} tests statically, ${entry.static} when measured; run --measure ${file}`);
    }
  }
  for (const file of Object.keys(manifest).sort()) {
    if (!declarations.some((d) => d.file === file)) problems.push(`ORPHAN-ENTRY: ${MANIFEST} measures ${file}, which no gate floors`);
  }
  return problems;
}

/** Run one floored file with the runner its gate uses and return the test count it reports. */
export function measure(file, runner) {
  const env = { ...process.env, PYTHONDONTWRITEBYTECODE: '1' };
  let r;
  if (runner === 'python-unittest') {
    r = spawnSync('python3', ['-m', 'unittest', ...file.split(' ')], { cwd: ROOT, env, encoding: 'utf8', timeout: 1_800_000 });
    const out = `${r.stdout}${r.stderr}`;
    const ran = [...out.matchAll(/^Ran (\d+) tests? in /gm)].at(-1)?.[1];
    return { status: r.status, tests: ran === undefined ? null : Number(ran), pass: r.status === 0 ? Number(ran) : null, out };
  }
  if (runner === 'python-script' || runner === 'python-pass') {
    r = spawnSync('python3', [file], { cwd: ROOT, env, encoding: 'utf8', timeout: 1_800_000 });
    const out = `${r.stdout}${r.stderr}`;
    if (runner === 'python-script') {
      const ran = [...out.matchAll(/^Ran (\d+) tests? in /gm)].at(-1)?.[1];
      return { status: r.status, tests: ran === undefined ? null : Number(ran), pass: r.status === 0 ? Number(ran) : null, out };
    }
    const passes = (out.match(/^PASS /gm) ?? []).length;
    return { status: r.status, tests: passes, pass: passes, out };
  }
  const tsx = new Set(['apps/portal/e2e/enrolment-http-replay.check.ts', 'apps/portal/e2e/role-boundary-evidence.check.ts']);
  r = file === 'scripts/migration-class.postgres.test.mjs' // node_test_floor's own special case
    ? spawnSync('bash', ['scripts/check-migration-replay.sh', '--postgres'], { cwd: ROOT, env, encoding: 'utf8', timeout: 1_800_000, maxBuffer: 256 * 1024 * 1024 })
    : tsx.has(file)
    ? spawnSync('apps/portal/node_modules/.bin/tsx', ['--test', '--test-concurrency=1', '--test-reporter=tap', file], { cwd: ROOT, env, encoding: 'utf8', timeout: 1_800_000 })
    : spawnSync(process.execPath, ['--test', '--test-reporter=tap', file], { cwd: ROOT, env, encoding: 'utf8', timeout: 1_800_000, maxBuffer: 256 * 1024 * 1024 });
  const out = `${r.stdout}${r.stderr}`;
  const last = (key) => [...out.matchAll(new RegExp(`^# ${key} (\\d+)$`, 'gm'))].at(-1)?.[1];
  const tests = last('tests');
  return { status: r.status, tests: tests === undefined ? null : Number(tests), pass: Number(last('pass') ?? NaN), out };
}

/** A failing run still reports the file's full count only when no failure can hide tests. */
export function countSurvivesFailure(file, runner, r, read) {
  if (r.tests === null || r.tests < 1) return false;
  if (runner === 'python-unittest' || runner === 'python-script') return /^Ran \d+ tests? in /m.test(r.out);
  if (runner !== 'node') return false;
  if (new RegExp(`^not ok \\d+ - ${file.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'm').test(r.out)) return false;
  return !file.split(' ').some((f) => /\b(?:t|ctx|context|s)\.test\(|\bdescribe\(|\bsuite\(/.test(read(f)));
}

export function loadSources(root = ROOT) {
  const wfDir = join(root, '.github', 'workflows');
  const workflows = {};
  for (const f of readdirSync(wfDir)) if (/\.ya?ml$/.test(f)) workflows[f] = readFileSync(join(wfDir, f), 'utf8');
  return {
    gatesScript: readFileSync(join(root, GATES), 'utf8'),
    workflows,
    governanceProof: readFileSync(join(root, GOVERNANCE_PROOF), 'utf8'),
  };
}

function main(argv) {
  const declarations = floorDeclarations(loadSources());
  const read = (f) => readFileSync(join(ROOT, f), 'utf8');
  const exists = (f) => existsSync(join(ROOT, f));
  const manifestPath = join(ROOT, MANIFEST);
  const manifest = existsSync(manifestPath) ? JSON.parse(readFileSync(manifestPath, 'utf8')) : {};
  if (argv[0] === '--measure') {
    const runners = new Map(declarations.map((d) => [d.file, d.runner]));
    const acceptEnv = argv.includes('--accept-env-failures');
    const only = argv.slice(1).filter((a) => a !== '--accept-env-failures');
    const targets = only.length ? only : [...runners.keys()];
    let failed = false;
    const next = only.length ? { ...manifest } : {};
    for (const file of targets.sort()) {
      const runner = runners.get(file);
      if (!runner) { console.error(`NOT FLOORED: ${file}`); failed = true; continue; }
      const r = measure(file, runner);
      const green = r.status === 0 && r.tests !== null && r.pass === r.tests && r.tests >= 1;
      if (!green && !(acceptEnv && countSurvivesFailure(file, runner, r, read))) {
        console.error(`FAIL: ${file} (exit ${r.status}, ${r.pass}/${r.tests})`);
        failed = true;
        continue;
      }
      next[file] = { runner, tests: r.tests, static: fingerprint(file, runner, read), ...(green ? {} : { env_failed: true }) };
      console.log(`${file}\t${r.tests}`);
    }
    const sorted = Object.fromEntries(Object.keys(next).sort().map((k) => [k, next[k]]));
    writeFileSync(manifestPath, `${JSON.stringify(sorted, null, 2)}\n`);
    return failed ? 1 : 0;
  }
  if (argv[0] === '--report') {
    const byFile = new Map();
    for (const d of declarations) byFile.set(d.file, [...(byFile.get(d.file) ?? []), `${d.gate}=${d.floor}`]);
    for (const [file, gates] of [...byFile].sort()) console.log(`${file} | ${gates.join(', ')} | ${manifest[file]?.tests ?? 'unmeasured'}`);
    return 0;
  }
  const tracked = spawnSync('git', ['ls-files', '-z', '--', '*.py'], { cwd: ROOT, encoding: 'utf8' });
  if (tracked.status !== 0) { console.error('FAIL: git ls-files could not list Python files'); return 1; }
  const pythonTestFiles = tracked.stdout.split('\0').filter(isPythonTestFile);
  if (pythonTestFiles.length < 20) { console.error(`FAIL: only ${pythonTestFiles.length} Python test files found`); return 1; }
  const problems = [
    ...floorProblems({ declarations, manifest, read, exists }),
    ...pythonOrphanProblems({ pythonTestFiles, declarations, exempt: PYTHON_TEST_EXEMPT }),
  ];
  if (problems.length) {
    for (const p of problems) console.error(p);
    console.error(`FAIL: ${problems.length} test-floor problem(s) across ${declarations.length} declarations`);
    return 1;
  }
  const envFailed = Object.keys(manifest).filter((f) => manifest[f].env_failed);
  const unverified = Object.keys(manifest).filter((f) => manifest[f].unverified !== undefined);
  for (const f of UNVERIFIED) if (!unverified.includes(f)) { console.error(`FAIL: ${f} is measured now; remove it from UNVERIFIED`); return 1; }
  console.log(`PASS: ${declarations.length} floor declarations over ${Object.keys(manifest).length} files equal their measured counts`);
  if (unverified.length) console.log(`NOTE: ${unverified.length} count(s) are unverified floors: ${unverified.join(', ')}`);
  if (envFailed.length) console.log(`NOTE: ${envFailed.length} count(s) were recorded from runs that failed in the measuring environment: ${envFailed.join(', ')}`);
  return 0;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) process.exit(main(process.argv.slice(2)));
