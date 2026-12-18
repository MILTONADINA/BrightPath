import assert from 'node:assert/strict';
import { fixtureRestoreProof } from './revert-proof-fixture.mjs';

test('G6.2 governance disk fixture rejects filtered enforcement and restores', (t) => {
  const violating = { ...current,
    gate: current.gate.replace('  pull_request:\n', '  pull_request:\n    paths: ["scripts/**"]\n') };
  fixtureRestoreProof(t, 'governance-bootstrap-source', violating, current, sourceProblems);
});
import { spawnSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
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

// INV-SEC-084 / INV-VERIFY-050: retain exact action identity, not just SHA shape.
const REQUIRED_ACTION_PINS = [
  ['actions/checkout', '11d5960a326750d5838078e36cf38b85af677262', 'v4'],
  ['pnpm/action-setup', '73e46992e05b19abd31f2f3c20e0e7370d762115', 'v6'],
  ['actions/setup-node', '949feb2413d6458794dcd2491c4babbbce0c15c1', 'v7'],
];
const pinnedGate = REQUIRED_ACTION_PINS.reduce((gate, [action, sha, version]) =>
  gate.replace(`${action}@${version}\n`, `${action}@${sha} # ${version}\n`), current.gate);

test('INV-SEC-084 every required setup action has its reviewed SHA and version comment', () => {
  for (const [action, sha, version] of REQUIRED_ACTION_PINS) {
    assert.ok(current.gate.includes(`- uses: ${action}@${sha} # ${version}\n`), action);
  }
});

test('INV-VERIFY-050 admits the reviewed full-SHA setup steps', () => {
  assert.deepEqual(sourceProblems({ ...current, gate: pinnedGate }), []);
});

test('INV-SEC-084 floating required setup references are refused individually', () => {
  for (const [action, sha, version] of REQUIRED_ACTION_PINS) {
    const gate = pinnedGate.replace(`${action}@${sha} # ${version}`, `${action}@${version}`);
    assert.notEqual(gate, pinnedGate, `${action}: mutation must change the fixture`);
    reject({ gate }, /source and proof commands/);
  }
});

test('INV-VERIFY-050 short, substituted, lookalike and reordered setup pins are refused', () => {
  for (const [action, sha] of REQUIRED_ACTION_PINS) {
    for (const ref of [`${action}@${sha.slice(0, 7)}`, `${action}@${'0'.repeat(40)}`,
      `unreviewed/${action.split('/')[1]}@${sha}`]) {
      const gate = pinnedGate.replace(`${action}@${sha}`, ref);
      assert.notEqual(gate, pinnedGate);
      reject({ gate }, /source and proof commands/);
    }
  }
  const checkout = `      - uses: actions/checkout@${REQUIRED_ACTION_PINS[0][1]} # v4\n`;
  const pnpm = `      - uses: pnpm/action-setup@${REQUIRED_ACTION_PINS[1][1]} # v6\n`;
  const gate = pinnedGate.replace(checkout + pnpm, pnpm + checkout);
  assert.notEqual(gate, pinnedGate);
  reject({ gate }, /source and proof commands/);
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
  assert.match(graphSummaryProblems('', 0), /passed=0\/7/);
  assert.match(graphSummaryProblems('PASS: two complete release\/reconciliation cycles\n', 0), /passed=1\/7/);
});

// The merged required context retains the stack's detectors alongside bootstrap.
test('removing an inherited detector or proof command is refused', () => {
  for (const command of [
    'node scripts/scan-edge-unchecked-writes.mjs',
    'node scripts/check-direct-db-calls.mjs --selftest && node scripts/check-direct-db-calls.mjs',
    'run_proof scripts/shrink-only-ratchet.test.mjs 13',
    'node scripts/check-spec-traceability.mjs --selftest',
    'python3 scripts/check-flutter-money-scale.py',
  ]) {
    reject({ gate: current.gate.replace(command, 'true') }, /source and proof commands/);
  }
});

const ON_VARIABLE = RUNNER_EXPRESSION;
const jobYaml = (extra, runsOn = ON_VARIABLE, header = 'on: push') => `name: x
${header}
jobs:
  build:
    name: Build
    runs-on: ${runsOn}
${extra}    steps:
      - run: echo hi
`;
const withWorkflow = (name, source) => ({ workflows: [{ path: `.github/workflows/${name}.yml`, source }] });

test('every current workflow keeps secret-bearing and privileged jobs off the variable runner', () => {
  const names = readdirSync('.github/workflows').filter((name) => /\.ya?ml$/.test(name));
  const workflows = names.map((name) => ({
    path: `.github/workflows/${name}`, source: readFileSync(`.github/workflows/${name}`, 'utf8'),
  }));
  assert.ok(workflows.length > 0);
  assert.deepEqual(sourceProblems({ ...current, workflows, completeWorkflows: true }), []);
});

test('a pull_request_target job on the runner variable is refused', () => {
  reject(withWorkflow('triage', jobYaml('', ON_VARIABLE, 'on:\n  pull_request_target:')),
    /triage\.yml job build runs in a pull_request_target workflow/);
});

test('an environment job on the runner variable is refused', () => {
  reject(withWorkflow('release', jobYaml('    environment: production\n')),
    /release\.yml job build declares environment/);
});

test('a secrets.X job on the runner variable is refused', () => {
  reject(withWorkflow('notify', jobYaml('    env:\n      TOKEN: ${{ secrets.SLACK_WEBHOOK }}\n')),
    /notify\.yml job build references secrets\.SLACK_WEBHOOK/);
});

test('privileged workflow names on the runner variable are refused', () => {
  for (const name of ['deploy-staging', 'backup-database', 'branch-protection-check', 'pr-spec-contract']) {
    reject(withWorkflow(name, jobYaml('')), new RegExp(`${name}\\.yml job build is in privileged workflow`));
  }
});

test('privileged jobs on a self-hosted label array are refused, GITHUB_TOKEN and hosted runners are allowed', () => {
  reject(withWorkflow('notify', jobYaml('    environment: x\n', '[self-hosted, bp-local]')), /not GitHub-hosted/);
  const ok = (name, source) => assert.deepEqual(sourceProblems({ ...current, ...withWorkflow(name, source) }), []);
  ok('notify', jobYaml('    environment: x\n', 'ubuntu-latest'));
  ok('plain', jobYaml('    env:\n      T: ${{ secrets.GITHUB_TOKEN }}\n'));
});

test('every spelling of the secrets context on the runner variable is refused', () => {
  const forms = {
    bracket: "${{ secrets['FOO'] }}",
    json: '${{ toJSON(secrets) }}',
    bare: '${{ format(\'{0}\', secrets) }}',
    spaced: '${{ secrets . FOO }}',
    upper: '${{ SECRETS.FOO }}',
  };
  for (const expression of Object.values(forms)) {
    reject(withWorkflow('notify', jobYaml(`    env:\n      T: "${expression.replaceAll('"', '\\"')}"\n`)),
      /notify\.yml job build references (secrets\.FOO|the secrets context)/);
  }
  reject(withWorkflow('notify', `name: x\non: push\nenv:\n  T: \${{ toJSON(secrets) }}\njobs:\n  build:\n    runs-on: ${ON_VARIABLE}\n    steps:\n      - run: echo hi\n`),
    /notify\.yml job build references the secrets context/);
  reject(withWorkflow('notify', jobYaml('    steps2: x\n    container:\n      image: x\n      credentials:\n        password: ${{ secrets.REG }}\n')),
    /references secrets\.REG/);
  const ok = (source) => assert.deepEqual(sourceProblems({ ...current, ...withWorkflow('plain', source) }), []);
  ok(jobYaml('    env:\n      T: ${{ secrets.GITHUB_TOKEN }}\n      N: no secrets here\n'));
});

test('id-token permissions on the runner variable are refused', () => {
  reject(withWorkflow('oidc', jobYaml('    permissions:\n      id-token: write\n')), /oidc\.yml job build requests id-token: write permissions/);
  reject(withWorkflow('oidc', jobYaml('', ON_VARIABLE, 'on: push\npermissions: write-all')), /requests write-all permissions/);
  reject(withWorkflow('oidc', jobYaml('', ON_VARIABLE, 'on: push\npermissions:\n  id-token: write')), /requests id-token: write/);
  const ok = withWorkflow('oidc', jobYaml('    permissions:\n      id-token: none\n      contents: read\n'));
  assert.deepEqual(sourceProblems({ ...current, ...ok }), []);
});

const callerYaml = (callJob, header = 'on: push') => `name: caller\n${header}\njobs:\n  call:\n${callJob}`;
const calleeYaml = (runsOn, extra = '') => `name: callee\non:\n  workflow_call:\n${extra}jobs:\n  work:\n    runs-on: ${runsOn}\n    steps:\n      - run: echo hi\n`;
const withTwo = (caller, callee) => ({ workflows: [
  { path: '.github/workflows/caller.yml', source: caller },
  { path: '.github/workflows/callee.yml', source: callee },
] });

test('a reusable workflow called with secrets must run its jobs GitHub-hosted', () => {
  const inherit = callerYaml('    uses: ./.github/workflows/callee.yml\n    secrets: inherit\n');
  reject(withTwo(inherit, calleeYaml(ON_VARIABLE)), /callee\.yml job work is called by \.github\/workflows\/caller\.yml job call which references a secrets: block but its runs-on is not GitHub-hosted/);
  const mapped = callerYaml('    uses: ./.github/workflows/callee.yml\n    secrets:\n      K: ${{ secrets.K }}\n');
  reject(withTwo(mapped, calleeYaml(ON_VARIABLE)), /callee\.yml job work is called by/);
  const nested = callerYaml('    uses: ./.github/workflows/mid.yml\n    secrets: inherit\n');
  const mid = 'name: mid\non:\n  workflow_call:\njobs:\n  hop:\n    uses: ./.github/workflows/callee.yml\n';
  reject({ workflows: [
    { path: '.github/workflows/caller.yml', source: nested },
    { path: '.github/workflows/mid.yml', source: mid },
    { path: '.github/workflows/callee.yml', source: calleeYaml(ON_VARIABLE) },
  ] }, /callee\.yml job work is called by \.github\/workflows\/mid\.yml job hop/);
  const pull = callerYaml('    uses: ./.github/workflows/callee.yml\n', 'on: pull_request_target');
  reject(withTwo(pull, calleeYaml(ON_VARIABLE)), /callee\.yml job work is called by .*pull_request_target/);
  const remote = callerYaml('    uses: other/repo/.github/workflows/x.yml@main\n    secrets: inherit\n');
  reject(withTwo(remote, calleeYaml('ubuntu-latest')), /cannot be inspected/);
  const matrix = callerYaml('    uses: ./.github/workflows/callee.yml\n    secrets: inherit\n');
  reject(withTwo(matrix, calleeYaml('${{ matrix.os }}')), /callee\.yml job work .* not GitHub-hosted/);
});

test('reusable workflows without secrets, and hosted callees, stay allowed', () => {
  const ok = (caller, callee) => assert.deepEqual(sourceProblems({ ...current, ...withTwo(caller, callee) }), []);
  ok(callerYaml('    uses: ./.github/workflows/callee.yml\n    with:\n      target_url: x\n'), calleeYaml(ON_VARIABLE));
  ok(callerYaml('    uses: ./.github/workflows/callee.yml\n    secrets: inherit\n'), calleeYaml('ubuntu-latest'));
  ok(callerYaml('    uses: ./.github/workflows/callee.yml\n', 'on: push'), calleeYaml(ON_VARIABLE));
  // a deploy-* caller does not drag a no-secrets callee off the runner
  const deploy = { workflows: [
    { path: '.github/workflows/deploy-staging.yml', source: callerYaml('    uses: ./.github/workflows/callee.yml\n') },
    { path: '.github/workflows/callee.yml', source: calleeYaml(ON_VARIABLE) },
  ] };
  assert.deepEqual(sourceProblems({ ...current, ...deploy }), []);
});

test('a matrix runs-on on a privileged job is refused', () => {
  reject(withWorkflow('release', jobYaml('    environment: x\n', '${{ matrix.os }}')), /release\.yml job build declares environment/);
});

test('a workflow_run or issue_comment job on the runner variable is refused', () => {
  reject(withWorkflow('chain', jobYaml('', ON_VARIABLE, 'on:\n  workflow_run:\n    workflows: [x]')),
    /chain\.yml job build runs in a workflow_run workflow/);
  reject(withWorkflow('chat', jobYaml('', ON_VARIABLE, 'on:\n  issue_comment:')),
    /chat\.yml job build runs in a issue_comment workflow/);
});

const twoJobs = (consumer) => `name: x
on: push
jobs:
  prep:
    name: Prep
    runs-on: ubuntu-latest
    environment: staging
    outputs:
      o: \${{ secrets.TOKEN }}
    steps:
      - run: echo hi
  use:
    name: Use
    needs: [prep]
    runs-on: ${ON_VARIABLE}
    steps:
      - run: ${consumer}
`;

test('a runner-variable job consuming outputs of a privileged job is refused', () => {
  reject(withWorkflow('relay', twoJobs('echo ${{ needs.prep.outputs.o }}')),
    /relay\.yml job use consumes outputs of prep which outputs secrets\.TOKEN/);
  reject(withWorkflow('relay', twoJobs("echo ${{ needs['prep'].outputs['o'] }}")),
    /relay\.yml job use consumes outputs of prep/);
  // an output that is not a secret (a deployment URL) stays allowed
  const url = twoJobs('echo ${{ needs.prep.outputs.o }}').replace('${{ secrets.TOKEN }}', '${{ steps.s.outputs.url }}');
  assert.deepEqual(sourceProblems({ ...current, ...withWorkflow('relay', url) }), []);
  // needs.<id>.result carries no secret and stays allowed
  assert.deepEqual(sourceProblems({ ...current, ...withWorkflow('relay', twoJobs('echo ${{ needs.prep.result }}')) }), []);
});

test('sourceProblems surfaces a routing error and passes the complete flag through', () => {
  const routed = (extra) => sourceProblems({ ...current, ...extra });
  const unrouted = withWorkflow('plain', jobYaml('', 'ubuntu-latest', 'on: pull_request'));
  assert.match(routed(unrouted).join('\n'), /plain\.yml#build is non-privileged and runs on pull_request/);
  assert.doesNotMatch(routed(withWorkflow('plain', jobYaml('', ON_VARIABLE, 'on: pull_request'))).join('\n'), /runs on pull_request/);
  assert.doesNotMatch(routed(unrouted).join('\n'), /workflow file does not exist/);
  assert.match(routed({ ...unrouted, completeWorkflows: true }).join('\n'), /workflow file does not exist/);
});

test('the CLI entrypoint rejects an exemption or macOS route whose workflow file was deleted', () => {
  const tree = mkdtempSync(join(tmpdir(), 'bp-bootstrap-'));
  try {
    mkdirSync(join(tree, 'docs/architecture/specs'), { recursive: true });
    cpSync('.github', join(tree, '.github'), { recursive: true });
    cpSync('docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md',
      join(tree, 'docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md'));
    symlinkSync(resolve('scripts'), join(tree, 'scripts'));
    const run = () => spawnSync(process.execPath,
      [resolve('scripts/check-governance-bootstrap-source.mjs')], { cwd: tree, encoding: 'utf8' });
    assert.equal(run().status, 0);
    // HOSTED_EXEMPTIONS is empty (INV-VERIFY-224/225), so deleting a formerly
    // exempt workflow leaves no stale entry. The stale-file rule for a hosted
    // exemption is proven on an injected list, through the same `complete` flag
    // this CLI passes, by scripts/privileged-runner-rule.test.mjs ('routing: an
    // exemption whose workflow file is gone is stale once the inventory is complete').
    rmSync(join(tree, '.github/workflows/e2e-tests.yml'));
    const result = run();
    assert.equal(result.status, 0, result.stderr);
    assert.doesNotMatch(result.stderr, /HOSTED_EXEMPTIONS/);
    cpSync('.github/workflows/e2e-tests.yml', join(tree, '.github/workflows/e2e-tests.yml'));
    assert.equal(run().status, 0);
    rmSync(join(tree, '.github/workflows/flutter-ci.yml'));
    const macResult = run();
    assert.equal(macResult.status, 1);
    assert.match(macResult.stderr, /flutter-ci\.yml#analyze-and-test is listed in MACOS_ROUTED_JOBS but its workflow file does not exist/);
  } finally {
    rmSync(tree, { recursive: true, force: true });
  }
});
