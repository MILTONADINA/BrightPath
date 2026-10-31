#!/usr/bin/env node
// BPA-LIBRARY (feature 23) mutation proof (INV-VERIFY-002/013; BP-GLOBAL-AC-012: every controlling check
// must fail a test when it is removed). Every guard MUST be proven able to
// fail; this is that proof for the library predicates. Gate [65] executes it
// with --no-write; retained receipts are also checked in CI by
// backend/src/library/library-mutation-receipts.spec.ts.
//
// Applies each single-site mutation of backend/test/support/library-mutations.json to
// its production file, runs the six BPA-LIBRARY anchor suites against it, restores the
// file, and records whether the suites caught it. The catalogue covers every school
// scope predicate, the tenant predicate beside it, every audit write and the named
// compare-and-set / ownership / return guards of the library helpers.
//
// usage:
//   node scripts/library-mutation-proof.mjs                 run all, write the receipts
//   node scripts/library-mutation-proof.mjs --list          print the catalogue
//   node scripts/library-mutation-proof.mjs --only school:  run ids containing a substring
//   node scripts/library-mutation-proof.mjs --no-write      do not write the receipts
//   node scripts/library-mutation-proof.mjs --selftest-survivor  negative canary; must exit 1
//
// Exit status is non-zero when any mutant is not caught, or caught for the wrong
// reason (the suites fail to load), or when the unmutated tree is not green.
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import {
  existsSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const BACKEND = join(ROOT, 'backend');
const CATALOGUE = join(BACKEND, 'test/support/library-mutations.json');
const RECEIPTS = join(BACKEND, 'test/support/library-mutation-receipts.json');
// The six anchor suites of BPA-LIBRARY (features/anchors/BPA-LIBRARY.json).
const ANCHOR_SPECS = [
  'src/common/graph-library-policy-helper.spec.ts',
  'src/library/library.controller.spec.ts',
  'src/library/library-fines.controller.spec.ts',
  'src/library/library.service.spec.ts',
  'src/library/library-fine-transitions.helper.spec.ts',
  'src/common/graph-library-acceptance.spec.ts',
];

const args = process.argv.slice(2);
const flag = (name) => args.includes(name);
const option = (name) => {
  const at = args.indexOf(name);
  return at >= 0 ? args[at + 1] : undefined;
};

const catalogue = JSON.parse(readFileSync(CATALOGUE, 'utf8'));
const only = option('--only');
const survivorCanary = flag('--selftest-survivor');
const selected = survivorCanary
  ? catalogue.mutants
      .filter((m) => m.id === 'tenant:recordLibraryReturn:inner')
      .map((m) => ({ ...m, expect: 'KILLED' }))
  : catalogue.mutants.filter(
      (m) => !only || only.split(',').some((part) => m.id.includes(part)),
    );
if (selected.length === 0) {
  console.error('FAIL: no library mutants selected.');
  process.exit(1);
}

if (flag('--list')) {
  for (const m of selected) console.log(`${m.id}\t${m.file}\t${m.description}`);
  console.log(`${selected.length} mutants`);
  process.exit(0);
}

const sha256 = (text) => createHash('sha256').update(text).digest('hex');
const originals = new Map(); // absolute path -> original text
function restoreAll() {
  for (const [path, text] of originals) writeFileSync(path, text);
}
// Whatever happens, the working tree is put back.
for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP']) {
  process.on(signal, () => {
    restoreAll();
    process.exit(130);
  });
}
process.on('exit', restoreAll);

function runJest(specs) {
  const scratch = mkdtempSync(join(tmpdir(), 'library-mutation-'));
  const outputFile = join(scratch, 'result.json');
  const run = spawnSync(
    join(BACKEND, 'node_modules/.bin/jest'),
    [
      '--runTestsByPath',
      ...specs,
      '--silent',
      '--coverage=false',
      '--bail=1',
      '--json',
      `--outputFile=${outputFile}`,
    ],
    {
      cwd: BACKEND,
      encoding: 'utf8',
      env: { ...process.env, CI: '1' },
      // A mutation that makes a suite spin is caught by the clock, not left hanging.
      timeout: 300_000,
    },
  );
  let json = null;
  if (existsSync(outputFile)) json = JSON.parse(readFileSync(outputFile, 'utf8'));
  rmSync(scratch, { recursive: true, force: true });
  return {
    status: run.status,
    json,
    stderr: run.stderr,
    timedOut: run.error?.code === 'ETIMEDOUT',
  };
}

function failingTests(json) {
  const names = [];
  for (const suite of json?.testResults ?? []) {
    for (const test of suite.assertionResults ?? []) {
      if (test.status === 'failed') names.push(test.fullName);
    }
  }
  return names;
}

// The unmutated tree must be green, or a "kill" proves nothing.
const baseline = runJest(ANCHOR_SPECS);
if (baseline.status !== 0 || !baseline.json) {
  console.error('FAIL: the unmutated anchor suites are not green; nothing was mutated.');
  process.exit(1);
}
console.log(
  `baseline: ${baseline.json.numPassedTests}/${baseline.json.numTotalTests} tests, ` +
    `${baseline.json.numPassedTestSuites}/${baseline.json.numTotalTestSuites} suites`,
);

const results = [];
for (const mutant of selected) {
  const path = join(ROOT, mutant.file);
  const original = readFileSync(path, 'utf8');
  originals.set(path, original);
  const occurrences = original.split(mutant.find).length - 1;
  let result;
  let failing = [];
  if (occurrences !== 1) {
    result = 'INVALID';
    failing = [`the mutation site occurs ${occurrences} times (expected exactly 1)`];
  } else {
    writeFileSync(path, original.replace(mutant.find, () => mutant.replace));
    const run = runJest(ANCHOR_SPECS);
    writeFileSync(path, original);
    if (run.timedOut) {
      result = 'KILLED';
      failing = ['the anchor suites did not finish: the mutation makes them hang'];
    } else if (!run.json) {
      result = 'INVALID';
      failing = ['jest produced no result'];
    } else if (run.json.numRuntimeErrorTestSuites > 0) {
      // A suite that cannot load caught nothing: it is not a kill.
      result = 'INVALID';
      failing = ['a suite failed to load under the mutation'];
    } else if (run.json.numFailedTests > 0) {
      result = 'KILLED';
      failing = failingTests(run.json).slice(0, 5);
    } else {
      result = 'SURVIVED';
    }
  }
  originals.delete(path);
  const verdict =
    result === mutant.expect || (result === 'SURVIVED' && mutant.expect === 'EQUIVALENT')
      ? 'ok  '
      : 'FAIL';
  console.log(`${verdict} ${result.padEnd(8)} ${mutant.id}`);
  results.push({
    id: mutant.id,
    kind: mutant.kind,
    file: mutant.file,
    expect: mutant.expect,
    result,
    failing_tests: failing,
  });
}

const unexpected = results.filter(
  (r) => !(r.result === r.expect || (r.result === 'SURVIVED' && r.expect === 'EQUIVALENT')),
);
const head = spawnSync('git', ['rev-parse', 'HEAD'], { cwd: ROOT, encoding: 'utf8' });
const files = [...new Set(catalogue.mutants.map((m) => m.file))].sort();
const receipt = {
  version: 1,
  generated_at: new Date().toISOString(),
  base_commit: head.stdout.trim(),
  specs: ANCHOR_SPECS,
  baseline: {
    tests: baseline.json.numTotalTests,
    passed: baseline.json.numPassedTests,
  },
  source_sha256: Object.fromEntries(
    files.map((file) => [file, sha256(readFileSync(join(ROOT, file), 'utf8'))]),
  ),
  summary: {
    mutants: results.length,
    killed: results.filter((r) => r.result === 'KILLED').length,
    survived: results.filter((r) => r.result === 'SURVIVED').length,
    invalid: results.filter((r) => r.result === 'INVALID').length,
    unexpected: unexpected.length,
  },
  results,
};
console.log(JSON.stringify(receipt.summary));
if (!flag('--no-write') && !only && !survivorCanary) {
  writeFileSync(RECEIPTS, `${JSON.stringify(receipt, null, 2)}\n`);
  console.log(`receipts: ${RECEIPTS}`);
}
process.exit(unexpected.length === 0 ? 0 : 1);
