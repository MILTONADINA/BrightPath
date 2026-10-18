import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

import { sourceProblems } from './check-governance-bootstrap-source.mjs';
import { graphSummaryProblems, summaryProblems } from './run-governance-bootstrap-proof.mjs';

const current = {
  gate: readFileSync('.github/workflows/gate-integrity.yml', 'utf8'),
  quality: readFileSync('.github/workflows/code-quality-gates.yml', 'utf8'),
  verifier: readFileSync('.github/workflows/branch-protection-check.yml', 'utf8'),
  prWorkflow: readFileSync('.github/workflows/pr-spec-contract.yml', 'utf8'),
  root: readFileSync('.github/branch-governance-root.json', 'utf8'),
  spec: readFileSync('docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md', 'utf8'),
};

const RUNNER_EXPRESSION = '${{ fromJSON(vars.BP_LINUX_RUNNER || \'"ubuntu-latest"\') }}';

function reject(change, expected) {
  assert.match(sourceProblems({ ...current, ...change }).join('\n'), expected);
}

test('the admitted source has a real unfiltered governance job', () => {
  assert.deepEqual(sourceProblems(current), []);
});

test('a path-filtered required job is refused', () => {
  reject({ gate: current.gate.replace('  pull_request:\n', '  pull_request:\n    paths: ["scripts/**"]\n') },
    /every pull request/);
});

test('a conditional required job is refused', () => {
  reject({ gate: current.gate.replace(`    runs-on: ${RUNNER_EXPRESSION}`,
    `    runs-on: ${RUNNER_EXPRESSION}\n    if: false`) }, /cannot declare if/);
});

test('a required job on a hard-coded or altered runner is refused', () => {
  for (const runsOn of ['ubuntu-latest', 'self-hosted', '[self-hosted, bp-local]',
    "${{ fromJSON(vars.OTHER_RUNNER || '\"ubuntu-latest\"') }}",
    "${{ fromJSON(vars.BP_LINUX_RUNNER || '\"self-hosted\"') }}"]) {
    reject({ gate: current.gate.replace(RUNNER_EXPRESSION, runsOn) }, /Enforcement machinery job is missing/);
    const at = current.quality.indexOf('  openapi-freshness:\n');
    const head = current.quality.slice(0, at);
    const tail = current.quality.slice(at).replace(RUNNER_EXPRESSION, runsOn);
    reject({ quality: head + tail }, /OpenAPI spec freshness job is missing/);
  }
});

test('a conditional OpenAPI required job is refused', () => {
  reject({ quality: current.quality.replace('  openapi-freshness:\n',
    '  openapi-freshness:\n    if: github.event_name == \'pull_request\'\n') },
  /required OpenAPI job cannot declare if/);
});

test('removing the source proof command is refused', () => {
  reject({ gate: current.gate.replace('node scripts/check-governance-bootstrap-source.mjs',
    'node -e "process.exit(0)"') }, /source and proof commands/);
});

test('renaming the required status in the live verifier is refused', () => {
  reject({ verifier: current.verifier.replace("context: 'Enforcement machinery',",
    "context: 'Unbound machinery',") }, /does not bind this job/);
});

test('changing the live status App binding is refused', () => {
  reject({ verifier: current.verifier.replace(': ACTIONS_APP_ID;', ': 0;') },
    /declared Apps/);
  reject({ verifier: current.verifier.replace('? prSpecAppId', '? ACTIONS_APP_ID') },
    /declared Apps/);
});

test('a mutable privileged PR action is refused', () => {
  reject({ prWorkflow: current.prWorkflow.replace(
    'actions/checkout@11d5960a326750d5838078e36cf38b85af677262',
    'actions/checkout@v4') }, /unapproved privileged action/);
});

test('a scanner allowlist removed from the maintenance boundary is refused', () => {
  reject({ root: current.root.replace('    ".gitleaksignore",\n', '') },
    /must protect scanner policy \.gitleaksignore/);
});

test('a spec clause naming a missing enforcer is refused', () => {
  reject({ spec: current.spec.replace('`scripts/branch-governance-maintenance.mjs`',
    '`scripts/missing-governance-control.mjs`') }, /missing enforcer/);
});

test('a passing process with no test summary cannot satisfy the proof floor', () => {
  assert.match(summaryProblems('', 0, 6), /missing/);
  assert.match(summaryProblems('# tests 5\n# pass 5\n# fail 0\n', 0, 6), /floor=6/);
  assert.match(summaryProblems('# tests 6\n# pass 5\n# fail 1\n', 1, 6), /fail=1/);
  assert.equal(summaryProblems('# tests 6\n# pass 6\n# fail 0\n', 0, 6), null);
});

test('a partial two-cycle graph proof cannot satisfy the required gate', () => {
  assert.match(graphSummaryProblems('', 0), /passed=0\/6/);
  assert.match(graphSummaryProblems('PASS: two complete release\/reconciliation cycles\n', 0), /passed=1\/6/);
});
