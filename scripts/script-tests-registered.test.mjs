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

/** Logical command lines: continuations joined, comments and echo/printf dropped. */
export function commandLines(text) {
  const joined = text.replace(/\\\r?\n\s*/g, ' ');
  return joined
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith('#') && !/^(?:-\s*)?(?:echo|printf)\b/.test(l));
}

/** Map of registered test path -> { form, floor } extracted from gate sources. */
export function registrations({ workflows, gatesScript }) {
  const out = new Map();
  const add = (path, entry) => { if (!out.has(path) || entry.floor !== null) out.set(path, entry); };
  for (const [name, text] of Object.entries(workflows)) {
    for (const line of commandLines(text)) {
      const rp = line.match(/^run_proof\s+(scripts\/\S+\.test\.mjs)\s+(\d+)\s*$/);
      if (rp) { add(rp[1], { form: `run_proof (${name})`, floor: Number(rp[2]) }); continue; }
      if (/\bnode\s+--test\b/.test(line)) for (const p of line.match(TEST_PATH) ?? []) add(p, { form: `node --test (${name})`, floor: null });
    }
  }
  for (const line of commandLines(gatesScript)) {
    const nf = line.match(/^node_test_floor\s+(?:'[^']*'|"[^"]*")\s+(scripts\/\S+\.test\.mjs)\s+(\d+)\s*$/);
    if (nf) { add(nf[1], { form: 'node_test_floor (ci-local-gates.sh)', floor: Number(nf[2]) }); continue; }
    if (/\bnode\s+--test\b/.test(line)) for (const p of line.match(TEST_PATH) ?? []) add(p, { form: 'node --test (ci-local-gates.sh)', floor: null });
  }
  return out;
}

/**
 * Disclosed debt: files executed only by the engineering graph's own task runner (they need
 * Playwright/Chromium or the installed workspace, which the lightweight guard workflow does not
 * provision), so no gate runs them yet. This list may only shrink: an entry that is registered or
 * missing fails below, and its size is pinned.
 */
export const UNREGISTERED_DEBT = [
  'scripts/masterpiece/dashboard/browser.test.mjs',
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

function walk(dir, out = []) {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    if (e.name === 'node_modules') continue;
    const p = join(dir, e.name);
    if (e.isDirectory()) walk(p, out);
    else if (e.isFile() && e.name.endsWith('.test.mjs')) out.push(relative(root, p).split('\\').join('/'));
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
});

test('fixture: a registration whose file does not exist is reported as stale', () => {
  const registered = registrations({ workflows: FIX_WF, gatesScript: FIX_GATES });
  const p = registrationProblems({ testFiles: ['scripts/a.test.mjs'], registered, debt: [] });
  assert.deepEqual(p, ['STALE: scripts/b.test.mjs is registered (run_proof (workflow-guard-tests.yml)) but does not exist']);
});

test('fixture: a node --test command line registers its files; a mere mention does not', () => {
  const r = registrations({ workflows: {}, gatesScript: 'node --test scripts/p.test.mjs && \\\n  node --test scripts/q.test.mjs\nstatus "see scripts/r.test.mjs"\n' });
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

test('every scripts/**/*.test.mjs is executed by a registered gate and every registration exists', () => {
  const testFiles = walk(join(root, 'scripts'));
  assert.ok(testFiles.length >= 50, `suspiciously few test files found: ${testFiles.length}`);
  const registered = registrations(loadSources());
  assert.deepEqual(registrationProblems({ testFiles, registered, debt: UNREGISTERED_DEBT }), []);
  for (const p of UNREGISTERED_DEBT) assert.ok(existsSync(join(root, p)), p);
});

test('unregistered debt may only shrink (pinned at 5)', () => {
  assert.ok(UNREGISTERED_DEBT.length <= 2);
});

test('the former orphans and this guard are registered with run_proof in workflow-guard-tests.yml', () => {
  const wf = readFileSync(join(root, GUARD_WORKFLOW), 'utf8');
  for (const f of [
    'branch-governance-maintenance', 'check-governance-bootstrap-source', 'check-portal-coverage-surface',
    'verify-vercel-deployment', 'owner-pending-migrations-runbook', 'script-tests-registered',
  ]) assert.match(wf, new RegExp(`^\\s*run_proof scripts/${f}\\.test\\.mjs \\d+\\s*$`, 'm'), f);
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
