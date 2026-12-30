import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import test from 'node:test';

import {
  HOSTED_EXEMPTIONS, MACOS_ROUTED_JOBS, MACOS_RUNNER_EXPRESSION, RUNNER_EXPRESSION,
  localRunnerRoutingProblems, privilegedRunnerProblems,
} from './privileged-runner-rule.mjs';

const PATH = '.github/workflows/example.yml';

test('a workflow with no jobs fails the zero-job floor', () => {
  for (const workflow of [{ on: 'push', jobs: {} }, { on: 'push' }]) {
    assert.deepEqual(privilegedRunnerProblems(PATH, workflow), [
      `${PATH} walked 0 jobs; floor is 1, so no runner placement was proven`,
    ]);
  }
});

test('a workflow with a hosted job walks one job and passes the floor', () => {
  const workflow = { on: 'push', jobs: { build: { 'runs-on': 'ubuntu-latest', steps: [] } } };
  assert.deepEqual(privilegedRunnerProblems(PATH, workflow), []);
});

const wf = (jobs, on = { pull_request: null }) => new Map([['.github/workflows/example.yml', { on, jobs }]]);

test('routing: a non-privileged pull_request job on the runner expression passes', () => {
  assert.deepEqual(localRunnerRoutingProblems(wf({ a: { 'runs-on': RUNNER_EXPRESSION } })), []);
});

test('routing: a hard-coded ubuntu-latest non-privileged pull_request job fails', () => {
  const [error] = localRunnerRoutingProblems(wf({ a: { 'runs-on': 'ubuntu-latest' } }));
  assert.match(error, /example\.yml#a is non-privileged and runs on pull_request/);
});

test('routing: privileged, macos, push-only and not-on-PR jobs may stay hosted', () => {
  assert.deepEqual(localRunnerRoutingProblems(wf({
    secret: { 'runs-on': 'ubuntu-latest', env: { K: '${{ secrets.K }}' } },
    ios: { 'runs-on': 'macos-latest' },
    scan: { 'runs-on': 'ubuntu-latest', if: "github.event_name != 'pull_request'" },
  })), []);
  assert.deepEqual(localRunnerRoutingProblems(wf({ a: { 'runs-on': 'ubuntu-latest' } }, { push: null })), []);
});

test('routing: a matrix runs-on is not the routed expression', () => {
  assert.equal(localRunnerRoutingProblems(wf({ a: { 'runs-on': '${{ matrix.os }}' } })).length, 1);
});

test('routing: an exemption that is stale or now privileged is rejected', () => {
  const [path, id] = [...HOSTED_EXEMPTIONS.keys()][0].split('#');
  const routed = new Map([[path, { on: { pull_request: null }, jobs: { [id]: { 'runs-on': RUNNER_EXPRESSION } } }]]);
  assert.match(localRunnerRoutingProblems(routed)[0], /not hosted ubuntu-latest; remove the stale exemption/);
  const gone = new Map([[path, { on: { pull_request: null }, jobs: { other: { 'runs-on': RUNNER_EXPRESSION } } }]]);
  assert.match(localRunnerRoutingProblems(gone)[0], /no such job exists/);
  const privileged = new Map([[path, { on: { pull_request: null },
    jobs: { [id]: { 'runs-on': 'ubuntu-latest', environment: 'x' } } }]]);
  assert.match(localRunnerRoutingProblems(privileged)[0], /is privileged; remove the stale exemption/);
});

test('routing: an if that only starts with the not-pull_request test still runs on PRs and must be routed', () => {
  for (const cond of [
    "github.event_name != 'pull_request' || github.ref == 'refs/heads/main'",
    "${{ github.event_name != 'pull_request' || vars.X == '1' }}",
    "vars.X == '1' && github.event_name != 'pull_request'",
  ]) {
    const errors = localRunnerRoutingProblems(wf({ a: { 'runs-on': 'ubuntu-latest', if: cond } }));
    assert.equal(errors.length, 1, cond);
  }
  for (const cond of ["github.event_name != 'pull_request'", "${{ github.event_name != 'pull_request' }}"]) {
    assert.deepEqual(localRunnerRoutingProblems(wf({ a: { 'runs-on': 'ubuntu-latest', if: cond } })), [], cond);
  }
});

const [EXEMPT_PATH, EXEMPT_ID] = [...HOSTED_EXEMPTIONS.keys()][0].split('#');
const exemptWorkflow = (job, on = { pull_request: null }) => new Map([[EXEMPT_PATH, { on, jobs: { [EXEMPT_ID]: job } }]]);

test('routing: a listed exemption that is a hosted ubuntu-latest pull_request job passes cleanly', () => {
  const workflows = exemptWorkflow({ 'runs-on': 'ubuntu-latest' });
  assert.deepEqual(localRunnerRoutingProblems(workflows), []);
  assert.equal(localRunnerRoutingProblems(workflows, { complete: true }).length,
    HOSTED_EXEMPTIONS.size - 1 + MACOS_ROUTED_JOBS.size);
});

test('routing: an exemption on a job that is not a pull_request job is stale', () => {
  const [error] = localRunnerRoutingProblems(exemptWorkflow({ 'runs-on': 'ubuntu-latest' }, { push: null }));
  assert.match(error, /is listed in HOSTED_EXEMPTIONS but is not a pull_request job; remove the stale exemption/);
  const guarded = exemptWorkflow({ 'runs-on': 'ubuntu-latest', if: "github.event_name != 'pull_request'" });
  assert.match(localRunnerRoutingProblems(guarded)[0], /but is not a pull_request job/);
});

test('routing: an exemption whose workflow file is gone is stale once the inventory is complete', () => {
  const none = new Map([['.github/workflows/other.yml', { on: { pull_request: null }, jobs: { a: { 'runs-on': RUNNER_EXPRESSION } } }]]);
  assert.deepEqual(localRunnerRoutingProblems(none), []);
  const errors = localRunnerRoutingProblems(none, { complete: true });
  assert.equal(errors.length, HOSTED_EXEMPTIONS.size + MACOS_ROUTED_JOBS.size);
  assert.match(errors[0], /its workflow file does not exist; remove the stale exemption/);
});

const callerOf = (uses, on = { pull_request: null }) => ({ on, jobs: { call: { uses } } });
const calleeOf = (runsOn) => ({ on: { workflow_call: null }, jobs: { work: { 'runs-on': runsOn } } });
const CALLEE = '.github/workflows/callee.yml';
const withCallee = (callee, uses = `./${CALLEE}`, on) => new Map([
  ['.github/workflows/caller.yml', callerOf(uses, on)], [CALLEE, callee],
]);

test('routing: a pull_request job that only calls a reusable workflow has its callee jobs routed', () => {
  assert.deepEqual(localRunnerRoutingProblems(withCallee(calleeOf(RUNNER_EXPRESSION))), []);
  const [error] = localRunnerRoutingProblems(withCallee(calleeOf('ubuntu-latest')));
  assert.match(error, /callee\.yml#work is called by pull_request job .*caller\.yml#call but its runs-on is not/);
  const nested = withCallee({ on: { workflow_call: null }, jobs: { hop: { uses: './.github/workflows/leaf.yml' } } });
  nested.set('.github/workflows/leaf.yml', calleeOf('ubuntu-latest'));
  assert.match(localRunnerRoutingProblems(nested)[0], /leaf\.yml#work is called by pull_request job .*callee\.yml#hop/);
});

test('routing: a remote or missing callee of a pull_request job cannot be proven routed', () => {
  for (const uses of ['octo/repo/.github/workflows/x.yml@v1', './.github/workflows/absent.yml']) {
    assert.match(localRunnerRoutingProblems(withCallee(calleeOf(RUNNER_EXPRESSION), uses))[0], /which cannot be inspected/);
  }
  assert.deepEqual(localRunnerRoutingProblems(withCallee(calleeOf('ubuntu-latest'), undefined, { push: null })), []);
});

test('routing: the not-pull_request test needs a balanced ${{ }} and single quotes', () => {
  const routed = (cond) => localRunnerRoutingProblems(wf({ a: { 'runs-on': 'ubuntu-latest', if: cond } })).length;
  assert.equal(routed("github.event_name != 'pull_request' }}"), 1);
  assert.equal(routed("${{ github.event_name != 'pull_request'"), 1);
  assert.equal(routed('github.event_name != "pull_request"'), 1);
  assert.equal(routed("  ${{   github.event_name != 'pull_request'   }}  "), 0);
});

test('routing: a macos-latest callee job is admitted, any other hosted callee job is not', () => {
  assert.deepEqual(localRunnerRoutingProblems(withCallee(calleeOf('macos-latest'))), []);
  assert.equal(localRunnerRoutingProblems(withCallee(calleeOf('ubuntu-latest'))).length, 1);
});

test('routing: a self-calling reusable workflow stops at the depth guard instead of overflowing', () => {
  const self = '.github/workflows/self.yml';
  const loop = new Map([[self, { on: { pull_request: null }, jobs: { again: { uses: `./${self}` } } }]]);
  assert.match(localRunnerRoutingProblems(loop)[0], /calls reusable workflows nested deeper than 8/);
  const privilegedLoop = new Map([[self, { on: { push: null }, jobs: { again: { environment: 'x', uses: `./${self}` } } }]]);
  assert.match(privilegedRunnerProblems(self, privilegedLoop.get(self), privilegedLoop).join('\n'),
    /nested deeper than 8/);
});

test('routing: a null job in a callee is skipped, its siblings are still checked', () => {
  const callee = { on: { workflow_call: null }, jobs: { hole: null, work: { 'runs-on': 'ubuntu-latest' } } };
  const errors = localRunnerRoutingProblems(withCallee(callee));
  assert.equal(errors.length, 1);
  assert.match(errors[0], /callee\.yml#work is called by pull_request job/);
});

test('routing: only pull_request is a pull_request job; a pull_request_target job is privileged, not routed', () => {
  assert.deepEqual(localRunnerRoutingProblems(wf({ a: { 'runs-on': 'ubuntu-latest' } }, { pull_request_target: null })), []);
  const [path, id] = [...HOSTED_EXEMPTIONS.keys()][0].split('#');
  const targeted = new Map([[path, { on: { pull_request_target: null }, jobs: { [id]: { 'runs-on': 'ubuntu-latest' } } }]]);
  assert.match(localRunnerRoutingProblems(targeted)[0], /is privileged; remove the stale exemption/);
});

test('routing: callee jobs are not routed as jobs of their own workflow', () => {
  const alone = new Map([[CALLEE, calleeOf('ubuntu-latest')]]);
  assert.deepEqual(localRunnerRoutingProblems(alone), []);
});

test('e2e-backend stays secret-free: no secrets context in the workflow, and it is a listed hosted exemption', () => {
  const path = '.github/workflows/e2e-tests.yml';
  const source = readFileSync(path, 'utf8');
  assert.doesNotMatch(source.replace(/^\s*#.*$/gm, ''), /\bsecrets\b/i);
  assert.ok(HOSTED_EXEMPTIONS.has(`${path}#e2e-backend`));
});

// ---- routing depth, trigger and exemption boundaries ----

// w0 (pull_request) -> w1 -> ... -> w<length>; every hop is a job that only calls.
const chain = (length, leafRunsOn) => {
  const map = new Map();
  for (let index = 0; index <= length; index += 1) {
    const jobs = index === length
      ? { work: { 'runs-on': leafRunsOn } }
      : { hop: { uses: `./.github/workflows/w${index + 1}.yml` } };
    map.set(`.github/workflows/w${index}.yml`, { on: index === 0 ? { pull_request: null } : { workflow_call: null }, jobs });
  }
  return map;
};

test('routing: callee nesting is followed to depth 8 and refused at depth 9', () => {
  assert.deepEqual(localRunnerRoutingProblems(chain(8, RUNNER_EXPRESSION)), []);
  assert.match(localRunnerRoutingProblems(chain(8, 'ubuntu-latest'))[0], /w8\.yml#work is called by pull_request job/);
  assert.match(localRunnerRoutingProblems(chain(9, RUNNER_EXPRESSION))[0], /w8\.yml#hop calls reusable workflows nested deeper than 8/);
});

test('privileged: callee nesting is followed to depth 8 and refused at depth 9', () => {
  const privileged = (map) => {
    const top = map.get('.github/workflows/w0.yml');
    top.on = { push: null };
    top.jobs.hop.environment = 'prod';
    return privilegedRunnerProblems('.github/workflows/w0.yml', top, map);
  };
  assert.deepEqual(privileged(chain(8, 'ubuntu-latest')), []);
  assert.match(privileged(chain(8, RUNNER_EXPRESSION))[0],
    /w8\.yml job work is called by .*w7\.yml job hop which .* but its runs-on is not GitHub-hosted/);
  assert.match(privileged(chain(9, 'ubuntu-latest'))[0], /w8\.yml job hop calls reusable workflows nested deeper than 8/);
});

test('routing: only the exact pull_request event routes a job, not events that merely start with it', () => {
  for (const event of ['pull_request_review', 'pull_request_review_comment']) {
    assert.deepEqual(localRunnerRoutingProblems(wf({ a: { 'runs-on': 'ubuntu-latest' } }, { [event]: null })), [], event);
    const [path, id] = [...HOSTED_EXEMPTIONS.keys()][0].split('#');
    const listed = new Map([[path, { on: [event], jobs: { [id]: { 'runs-on': 'ubuntu-latest' } } }]]);
    assert.match(localRunnerRoutingProblems(listed)[0], /but is not a pull_request job/, event);
  }
  assert.equal(localRunnerRoutingProblems(wf({ a: { 'runs-on': 'ubuntu-latest' } }, ['pull_request'])).length, 1);
  assert.equal(localRunnerRoutingProblems(wf({ a: { 'runs-on': 'ubuntu-latest' } }, 'pull_request')).length, 1);
});

test('routing: an exemption on a macos-latest or self-hosted job is stale', () => {
  const [path, id] = [...HOSTED_EXEMPTIONS.keys()][0].split('#');
  for (const runsOn of ['macos-latest', 'ubuntu-22.04', ['self-hosted']]) {
    const listed = new Map([[path, { on: { pull_request: null }, jobs: { [id]: { 'runs-on': runsOn } } }]]);
    assert.match(localRunnerRoutingProblems(listed)[0], /but is not hosted ubuntu-latest; remove the stale exemption/, String(runsOn));
  }
});

test('routing: the not-pull_request test needs both ${{ and }} and nothing else around it', () => {
  const routed = (cond) => localRunnerRoutingProblems(wf({ a: { 'runs-on': 'ubuntu-latest', if: cond } })).length;
  for (const cond of [
    "${{ github.event_name != 'pull_request' }",
    "${ github.event_name != 'pull_request' }}",
    "{{ github.event_name != 'pull_request' }}",
    "$ {{ github.event_name != 'pull_request' }}",
    "${{ github.event_name != 'pull_request' }} ${{ x }}",
    "x ${{ github.event_name != 'pull_request' }}",
    "${{ github.event_name != 'pull_request' }} && true",
    "github.event_name !== 'pull_request'",
    "github.event_name == 'pull_request'",
    "github.event_name != 'pull_requests'",
    "github.event_name != 'xpull_request'",
    "github.eventXname != 'pull_request'",
  ]) assert.equal(routed(cond), 1, cond);
  for (const cond of ["github.event_name!='pull_request'", "${{github.event_name != 'pull_request'}}"]) {
    assert.equal(routed(cond), 0, cond);
  }
  assert.equal(localRunnerRoutingProblems(wf({ a: { 'runs-on': 'ubuntu-latest', if: ['x'] } })).length, 1);
});

test('routing: error messages name the job, the expression and the reason', () => {
  assert.deepEqual(localRunnerRoutingProblems(wf({ a: { 'runs-on': 'ubuntu-latest' } })), [
    `.github/workflows/example.yml#a is non-privileged and runs on pull_request but its runs-on is not ${RUNNER_EXPRESSION}; ` +
    'route it through vars.BP_LINUX_RUNNER',
  ]);
  assert.deepEqual(localRunnerRoutingProblems(withCallee(calleeOf('ubuntu-latest'))), [
    `${CALLEE}#work is called by pull_request job .github/workflows/caller.yml#call but its runs-on is not ` +
    `${RUNNER_EXPRESSION}; route it through vars.BP_LINUX_RUNNER`,
  ]);
  assert.deepEqual(localRunnerRoutingProblems(withCallee(calleeOf('x'), 'octo/r/.github/workflows/x.yml@v1')), [
    '.github/workflows/caller.yml#call runs on pull_request and calls octo/r/.github/workflows/x.yml@v1, which cannot be inspected; ' +
    'its jobs cannot be proven routed through vars.BP_LINUX_RUNNER',
  ]);
});

test('routing: a privileged pull_request job and a job without runs-on or uses are not routed', () => {
  assert.deepEqual(localRunnerRoutingProblems(wf({ a: { 'runs-on': 'ubuntu-latest', environment: 'x' }, b: { steps: [] } })), []);
});

// ---- privileged side ----

const problems = (jobs, { on = { push: null }, header = {}, path = PATH, extra = [] } = {}) => {
  const workflow = { on, ...header, jobs };
  return privilegedRunnerProblems(path, workflow, new Map([[path, workflow], ...extra]));
};
const SELF_HOSTED = { 'runs-on': RUNNER_EXPRESSION };
const refused = (jobs, options) => problems(jobs, options).filter((line) => /not GitHub-hosted/.test(line));

test('privileged: only ubuntu-latest and macos-latest admit a privileged job', () => {
  for (const runsOn of ['ubuntu-latest', 'macos-latest']) {
    assert.deepEqual(problems({ a: { 'runs-on': runsOn, environment: 'x' } }), [], runsOn);
  }
  for (const runsOn of [RUNNER_EXPRESSION, 'ubuntu-22.04', 'ubuntu-latest-8-cores', 'self-hosted', ['ubuntu-latest'], '${{ matrix.os }}', 'macos-14']) {
    assert.deepEqual(problems({ a: { 'runs-on': runsOn, environment: 'x' } }), [
      `${PATH} job a declares environment but its runs-on is not GitHub-hosted ubuntu-latest; ` +
      'privileged jobs never run on the shared self-hosted runner',
    ], String(runsOn));
  }
  assert.deepEqual(problems({ a: { 'runs-on': RUNNER_EXPRESSION } }), []);
});

test('privileged: workflow names deploy-*, backup-database, branch-protection-check and pr-spec-contract are privileged', () => {
  const dir = '.github/workflows/';
  for (const name of ['deploy-production', 'deploy-staging', 'deploy-', 'backup-database', 'branch-protection-check', 'pr-spec-contract']) {
    assert.deepEqual(problems({ a: SELF_HOSTED }, { path: `${dir}${name}.yml` }), [
      `${dir}${name}.yml job a is in privileged workflow ${name} but its runs-on is not GitHub-hosted ubuntu-latest; ` +
      'privileged jobs never run on the shared self-hosted runner',
    ], name);
  }
  assert.equal(refused({ a: SELF_HOSTED }, { path: `${dir}x.yaml` }).length, 0);
  assert.equal(refused({ a: SELF_HOSTED }, { path: `${dir}deploy-x.yaml` }).length, 1);
  for (const name of ['deploy', 'deployx', 'predeploy-x', 'my-deploy-x', 'backup-database-x', 'xbackup-database', 'branch-protection-checks',
    'pr-spec-contracts', 'xpr-spec-contract', 'post-deploy-smoke']) {
    assert.equal(refused({ a: SELF_HOSTED }, { path: `${dir}${name}.yml` }).length, 0, name);
  }
});

test('privileged: workflow_run, issue_comment and pull_request_target workflows are privileged in every `on` spelling', () => {
  for (const trigger of ['workflow_run', 'issue_comment', 'pull_request_target']) {
    for (const on of [{ [trigger]: null }, [trigger], trigger, { push: null, [trigger]: { types: ['created'] } }]) {
      assert.deepEqual(problems({ a: SELF_HOSTED }, { on }), [
        `${PATH} job a runs in a ${trigger} workflow but its runs-on is not GitHub-hosted ubuntu-latest; ` +
        'privileged jobs never run on the shared self-hosted runner',
      ], JSON.stringify(on));
    }
  }
  assert.equal(refused({ a: SELF_HOSTED }, { on: { true: { issue_comment: null } } }).length, 0);
  assert.equal(problems({ a: SELF_HOSTED }, { on: undefined }).length, 0);
  const parsedAsBoolean = { true: { workflow_run: null }, jobs: { a: SELF_HOSTED } };
  assert.equal(privilegedRunnerProblems(PATH, parsedAsBoolean).length, 1);
  for (const on of [{ pull_request: null }, { push: null }, ['issues'], 'workflow_dispatch', { workflow_call: null }]) {
    assert.deepEqual(problems({ a: SELF_HOSTED }, { on }), [], JSON.stringify(on));
  }
});

test('privileged: any secrets context except secrets.GITHUB_TOKEN makes a job privileged', () => {
  const flagged = {
    'env value': { env: { K: '${{ secrets.K }}' } },
    'env value, padded': { env: { K: '${{secrets . K}}' } },
    'upper case': { env: { K: '${{ SECRETS.K }}' } },
    'dashed name': { env: { K: '${{ secrets.MY-KEY }}' } },
    'bracket': { env: { K: "${{ secrets['K'] }}" } },
    'padded bracket': { env: { K: '${{ secrets [ "K" ] }}' } },
    'toJSON': { env: { K: '${{ toJSON(secrets) }}' } },
    'bare': { env: { K: '${{ secrets }}' } },
    'step with': { steps: [{ uses: 'x/y@v1', with: { token: '${{ secrets.T }}' } }] },
    'step run': { steps: [{ run: 'echo ${{ secrets.T }}' }] },
    'multi expression': { steps: [{ run: 'echo ${{ github.sha }} ${{ secrets.T }}' }] },
    'multi-line expression': { steps: [{ run: 'echo ${{ format(\n  secrets.T) }}' }] },
    'secrets: inherit': { secrets: 'inherit' },
    'secrets: block': { secrets: { T: 'x' } },
    'if expression': { if: "secrets.K != ''" },
    'if wrapped': { if: "${{ secrets.K != '' }}" },
    'step if': { steps: [{ if: "secrets.K != ''", run: 'true' }] },
    'if with bracket': { if: "secrets['K'] != ''" },
    'GITHUB_TOKEN alongside another': { env: { A: '${{ secrets.GITHUB_TOKEN }}', B: '${{ secrets.B }}' } },
  };
  for (const [label, extra] of Object.entries(flagged)) {
    const errors = refused({ a: { 'runs-on': RUNNER_EXPRESSION, ...extra } });
    assert.equal(errors.length, 1, label);
    assert.match(errors[0], /job a references (secrets\.\S+|the secrets context|a secrets: block) but its runs-on is not GitHub-hosted/, label);
  }
  assert.match(refused({ a: { 'runs-on': RUNNER_EXPRESSION, env: { K: '${{ secrets.K }}' } } })[0], /references secrets\.K but/);
  assert.match(refused({ a: { 'runs-on': RUNNER_EXPRESSION, env: { K: '${{ toJSON(secrets) }}' } } })[0], /references the secrets context but/);
  assert.match(refused({ a: { 'runs-on': RUNNER_EXPRESSION, secrets: 'inherit' } })[0], /references a secrets: block but/);
  const harmless = {
    'GITHUB_TOKEN': { env: { T: '${{ secrets.GITHUB_TOKEN }}' } },
    'github_token lower case': { env: { T: '${{ secrets.github_token }}' } },
    'token in if': { if: "secrets.GITHUB_TOKEN != ''" },
    'word contains secrets': { env: { T: '${{ vars.mysecrets }} ${{ github.secretsx }}' } },
    'secrets outside an expression': { steps: [{ run: 'echo secrets.K' }] },
    'unclosed expression': { steps: [{ run: 'echo ${{ secrets.K' }] },
    'name only': { name: 'secrets', steps: [{ run: 'true' }] },
  };
  for (const [label, extra] of Object.entries(harmless)) {
    assert.equal(refused({ a: { 'runs-on': RUNNER_EXPRESSION, ...extra } }).length, 0, label);
  }
});

test('privileged: workflow-level env, defaults, on and secrets taint every job', () => {
  for (const header of [
    { env: { K: '${{ secrets.K }}' } },
    { defaults: { run: { shell: '${{ secrets.K }}' } } },
    { concurrency: { group: '${{ secrets.K }}' } },
  ]) {
    assert.equal(refused({ a: SELF_HOSTED, b: SELF_HOSTED }, { header }).length, 2, JSON.stringify(header));
  }
  assert.equal(refused({ a: SELF_HOSTED }, { on: { workflow_call: { secrets: { K: { required: true } } } } }).length, 1);
  assert.equal(refused({ a: SELF_HOSTED }, { header: { env: { T: '${{ secrets.GITHUB_TOKEN }}' } } }).length, 0);
});

test('privileged: id-token: write and write-all permissions make a job privileged, other permissions do not', () => {
  const at = (permissions, where) => where === 'job'
    ? refused({ a: { ...SELF_HOSTED, permissions } })
    : refused({ a: SELF_HOSTED, b: SELF_HOSTED }, { header: { permissions } });
  for (const [permissions, label] of [[{ 'id-token': 'write' }, 'id-token: write'], ['write-all', 'write-all'], ['WRITE-ALL', 'write-all'],
    [{ 'id-token': 'Write' }, 'id-token: write']]) {
    assert.match(at(permissions, 'job')[0], new RegExp(`job a requests ${label} permissions but`), label);
    assert.equal(at(permissions, 'workflow').length, 2, label);
  }
  for (const permissions of [{ 'id-token': 'read' }, { 'id-token': 'none' }, 'read-all', {}, null]) {
    assert.equal(at(permissions, 'job').length, 0, JSON.stringify(permissions));
    assert.equal(at(permissions, 'workflow').length, 0, JSON.stringify(permissions));
  }
});

test('privileged: every write-scoped token stays off the shared runner', () => {
  for (const scope of [
    'contents',
    'actions',
    'packages',
    'pull-requests',
    'statuses',
    'security-events',
  ]) {
    const permissions = { [scope]: 'write' };
    assert.equal(refused({ a: { ...SELF_HOSTED, permissions } }).length, 1, scope);
    assert.equal(refused({ a: SELF_HOSTED }, { header: { permissions } }).length, 1, scope);
    assert.deepEqual(problems({ a: { 'runs-on': 'ubuntu-latest', permissions } }), [], scope);
  }
});

test('privileged: a job permission mapping replaces the workflow token scope', () => {
  const header = { permissions: { contents: 'write', 'id-token': 'write' } };
  for (const permissions of [{ contents: 'read' }, {}]) {
    assert.deepEqual(problems({ a: { ...SELF_HOSTED, permissions } }, { header }), []);
  }
  assert.equal(refused({ a: SELF_HOSTED }, { header }).length, 1);
});

test('privileged: a write-token reusable caller cannot launder authority into a local callee', () => {
  const callee = { on: { workflow_call: null }, jobs: { work: SELF_HOSTED } };
  assert.match(
    problems(
      { call: { permissions: { contents: 'write' }, uses: `./${CALLEE}` } },
      {
        extra: [[CALLEE, callee]],
      }
    )[0],
    /requests contents: write permissions/
  );
});

test('privileged: a job consuming needs.<id>.outputs of a secret-exposing job is privileged', () => {
  const producer = { 'runs-on': 'ubuntu-latest', outputs: { token: '${{ secrets.T }}' } };
  const consumer = (text, extra = {}) => ({ ...SELF_HOSTED, needs: ['p'], steps: [{ run: text }], ...extra });
  const [error] = refused({ p: producer, c: consumer('echo ${{ needs.p.outputs.token }}') });
  assert.match(error, /job c consumes outputs of p which outputs secrets\.T but its runs-on is not GitHub-hosted/);
  for (const text of ['${{ needs.p.outputs.token }}', "${{ needs['p'].outputs.token }}", '${{ needs.p["outputs"].token }}',
    "${{ needs [ 'p' ] [ 'outputs' ].token }}", '${{ needs . p . outputs.token }}', '${{ needs.p.outputs }}', '${{ toJSON(needs.p.outputs) }}']) {
    assert.equal(refused({ p: producer, c: consumer(text) }).length, 1, text);
  }
  assert.equal(refused({ p: producer, c: consumer('${{ needs.p.result }}') }).length, 0);
  assert.equal(refused({ p: producer, c: consumer('${{ needs.p2.outputs.token }}', { needs: ['p'] }) }).length, 0);
  assert.equal(refused({ p: producer, pp: SELF_HOSTED, c: consumer('${{ needs.pp.outputs.x }}', { needs: ['pp'] }) }).length, 0);
  assert.equal(refused({ 'p-1': producer, c: consumer('${{ needs.p.outputs.token }}') }).length, 0);
  assert.equal(refused({ 'p.1': producer, c: consumer('${{ needs.p_1.outputs.token }}') }).length, 0);
  assert.equal(refused({ 'p.1': producer, c: consumer('${{ needs["p.1"].outputs.token }}') }).length, 1);
  assert.equal(refused({ p: producer, c: consumer('${{ needs.p.outputs.token }}', { 'runs-on': 'ubuntu-latest' }) }).length, 0);
});

test('privileged: outputs relayed through another job leak, and step-only outputs do not', () => {
  const producer = { 'runs-on': 'ubuntu-latest', outputs: { token: '${{ secrets.T }}' } };
  const relay = { 'runs-on': 'ubuntu-latest', needs: ['p'], outputs: { copy: '${{ needs.p.outputs.token }}' } };
  const reader = { ...SELF_HOSTED, needs: ['r'], steps: [{ run: 'echo ${{ needs.r.outputs.copy }}' }] };
  const [error] = refused({ p: producer, r: relay, c: reader });
  assert.match(error, /job c consumes outputs of r which relays outputs of p but its runs-on is not GitHub-hosted/);
  const second = { 'runs-on': 'ubuntu-latest', needs: ['r'], outputs: { again: "${{ needs['r'].outputs.copy }}" } };
  const last = { ...SELF_HOSTED, needs: ['s'], steps: [{ run: '${{ needs.s.outputs.again }}' }] };
  assert.equal(refused({ c: last, s: second, r: relay, p: producer }).length, 1);
  const stepOnly = { 'runs-on': 'ubuntu-latest', environment: 'prod', outputs: { url: '${{ steps.deploy.outputs.url }}' } };
  assert.equal(refused({ d: stepOnly, c: { ...SELF_HOSTED, needs: ['d'], steps: [{ run: '${{ needs.d.outputs.url }}' }] } }).length, 0);
  const tokenOutput = { 'runs-on': 'ubuntu-latest', outputs: { t: '${{ secrets.GITHUB_TOKEN }}' } };
  assert.equal(refused({ d: tokenOutput, c: { ...SELF_HOSTED, steps: [{ run: '${{ needs.d.outputs.t }}' }] } }).length, 0);
  const selfRelay = { 'runs-on': 'ubuntu-latest', outputs: { a: '${{ needs.p.outputs.a }}' } };
  assert.equal(refused({ p: selfRelay }).length, 0);
});

test('privileged: a privileged job calling a reusable workflow privileges every job of the callee', () => {
  const callee = '.github/workflows/callee.yml';
  const caller = { environment: 'prod', uses: `./${callee}` };
  const hosted = new Map([[callee, { on: { workflow_call: null }, jobs: { work: { 'runs-on': 'ubuntu-latest' } } }]]);
  assert.deepEqual(problems({ call: caller }, { extra: [...hosted] }), []);
  const local = new Map([[callee, { on: { workflow_call: null }, jobs: { work: SELF_HOSTED, ok: { 'runs-on': 'ubuntu-latest' } } }]]);
  assert.deepEqual(problems({ call: caller }, { extra: [...local] }), [
    `${callee} job work is called by ${PATH} job call which declares environment but its runs-on is not GitHub-hosted ubuntu-latest; ` +
    'privileged jobs never run on the shared self-hosted runner',
  ]);
  assert.equal(problems({ call: { secrets: 'inherit', uses: `./${callee}` } }, { extra: [...local] }).length, 1);
  assert.equal(problems({ call: { uses: `./${callee}` } }, { extra: [...local] }).length, 0);
  assert.equal(problems({ call: { uses: `./${callee}` } }, { path: '.github/workflows/deploy-x.yml', extra: [...local] }).length, 0);
  const emptyCallee = new Map([[callee, { on: { workflow_call: null }, jobs: {} }]]);
  assert.deepEqual(problems({ call: caller }, { extra: [...emptyCallee] }), [
    `${callee} walked 0 jobs; floor is 1, so no runner placement was proven`,
  ]);
  const nullJob = new Map([[callee, { on: { workflow_call: null }, jobs: { hole: null, work: SELF_HOSTED } }]]);
  assert.equal(problems({ call: caller }, { extra: [...nullJob] }).length, 1);
});

test('privileged: an unreadable callee of a privileged job is refused', () => {
  for (const uses of ['octo/repo/.github/workflows/x.yml@v1', './.github/workflows/absent.yml', 'docker://alpine']) {
    assert.deepEqual(problems({ call: { environment: 'prod', uses } }), [
      `${PATH} job call declares environment but calls ${uses}, which cannot be inspected; ` +
      'privileged jobs never run on the shared self-hosted runner',
    ], uses);
    assert.deepEqual(problems({ call: { uses } }), [], uses);
  }
  assert.deepEqual(problems({ hole: null, text: 'x' }), [`${PATH} walked 0 jobs; floor is 1, so no runner placement was proven`]);
});

// ---- parser edges ----

test('rule: RUNNER_EXPRESSION is the exact literal every routed workflow uses', () => {
  assert.equal(RUNNER_EXPRESSION, "${{ fromJSON(vars.BP_LINUX_RUNNER || '\"ubuntu-latest\"') }}");
});

test('privileged: whitespace around secrets.NAME is read and a null workflow is tolerated', () => {
  const named = (expression) => refused({ a: { ...SELF_HOSTED, env: { K: `\${{ ${expression} }}` } } })[0];
  assert.match(named('secrets . K'), /job a references secrets\.K but/);
  assert.match(named('secrets\t.\tK'), /job a references secrets\.K but/);
  assert.match(named('secrets.\nK'), /job a references secrets\.K but/);
  assert.match(named("secrets [ 'K' ]"), /job a references the secrets context but/);
  assert.deepEqual(privilegedRunnerProblems(PATH, null), [`${PATH} walked 0 jobs; floor is 1, so no runner placement was proven`]);
  assert.deepEqual(privilegedRunnerProblems(PATH, undefined), [`${PATH} walked 0 jobs; floor is 1, so no runner placement was proven`]);
  assert.deepEqual(localRunnerRoutingProblems(new Map([[PATH, null]])), []);
});

test('privileged: needs.<id>.outputs must be the whole reference, not a prefix or suffix of one', () => {
  const producer = { 'runs-on': 'ubuntu-latest', outputs: { token: '${{ secrets.T }}' } };
  const reads = (text) => refused({ p: producer, c: { ...SELF_HOSTED, steps: [{ run: text }] } }).length;
  assert.equal(reads('${{ needs.p.outputs.token }}'), 1);
  assert.equal(reads('${{ needs.p.outputsX.token }}'), 0);
  assert.equal(reads('${{ needs.p.outputs_x }}'), 0);
  assert.equal(reads('${{ xneeds.p.outputs.token }}'), 0);
  assert.equal(reads('${{ needs_.p.outputs.token }}'), 0);
  assert.equal(reads('${{ needs.p.output.token }}'), 0);
  assert.equal(reads("${{ needs['p'].outputsX }}"), 0);
  assert.equal(reads("${{ needs['p']['outputsX'] }}"), 0);
});

test('callee paths: only a leading ./ names a local workflow', () => {
  const lookalike = 'ab./x/y.yml';
  const key = './x/y.yml';
  const callee = { on: { workflow_call: null }, jobs: { work: { 'runs-on': 'ubuntu-latest' } } };
  const routed = new Map([['.github/workflows/c.yml', callerOf(lookalike)], [key, callee]]);
  assert.match(localRunnerRoutingProblems(routed)[0], /which cannot be inspected/);
  const privileged = { on: { push: null }, jobs: { call: { environment: 'x', uses: lookalike } } };
  assert.match(privilegedRunnerProblems(PATH, privileged, new Map([[PATH, privileged], [key, callee]]))[0], /which cannot be inspected/);
});

test('routing: a null callee workflow has no jobs to route', () => {
  assert.deepEqual(localRunnerRoutingProblems(new Map([['.github/workflows/caller.yml', callerOf(`./${CALLEE}`)], [CALLEE, null]])), []);
});

test('repository workflow corpus and shipped fork-policy verifier deny hostile posture', () => {
  const result = spawnSync('python3', ['-B', 'scripts/security-build-posture.py', '--workflows'], {
    encoding: 'utf8',
    timeout: 90_000,
  });
  assert.equal(result.status, 0, result.stderr || result.error?.message);
  assert.match(result.stdout, /PASS: runner corpus/);
  assert.match(result.stdout, /8 governance denials; cloud settings NOT verified/);
});

// INV-VERIFY-050 macOS route: a closed list, never a privileged job.
const [MAC_PATH, MAC_ID] = [...MACOS_ROUTED_JOBS.keys()][0].split('#');
const macWorkflow = (job, on = { pull_request: null }) => new Map([[MAC_PATH, { on, jobs: { [MAC_ID]: job } }]]);

test('macOS route: a listed non-privileged pull_request job on the macOS expression passes', () => {
  assert.deepEqual(localRunnerRoutingProblems(macWorkflow({ 'runs-on': MACOS_RUNNER_EXPRESSION })), []);
  assert.equal(MACOS_RUNNER_EXPRESSION, '${{ fromJSON(vars.BP_MACOS_RUNNER || \'"ubuntu-latest"\') }}');
});

test('macOS route: an unlisted job on the macOS expression fails', () => {
  const [error, ...rest] = localRunnerRoutingProblems(wf({ a: { 'runs-on': MACOS_RUNNER_EXPRESSION } }));
  assert.match(error, /example\.yml#a runs on .*BP_MACOS_RUNNER.* but is not listed with its reason in MACOS_ROUTED_JOBS/);
  assert.equal(rest.length, 1);
  assert.match(rest[0], /is non-privileged and runs on pull_request but its runs-on is not/);
});

test('macOS route: a listed job on any other runs-on, or not on pull_request, is stale', () => {
  for (const runsOn of ['ubuntu-latest', 'macos-latest', RUNNER_EXPRESSION, '${{ matrix.os }}']) {
    const errors = localRunnerRoutingProblems(macWorkflow({ 'runs-on': runsOn }));
    assert.match(errors[0], /is listed in MACOS_ROUTED_JOBS but is not on .*; remove the stale entry/, runsOn);
  }
  const push = localRunnerRoutingProblems(macWorkflow({ 'runs-on': MACOS_RUNNER_EXPRESSION }, { push: null }));
  assert.match(push[0], /is listed in MACOS_ROUTED_JOBS but is not a pull_request job/);
});

test('macOS route: a privileged job may never use the macOS expression', () => {
  const job = { 'runs-on': MACOS_RUNNER_EXPRESSION, env: { K: '${{ secrets.K }}' } };
  assert.match(localRunnerRoutingProblems(macWorkflow(job))[0], /is listed in MACOS_ROUTED_JOBS but is privileged/);
  const placement = privilegedRunnerProblems(MAC_PATH, { on: { pull_request: null }, jobs: { [MAC_ID]: job } });
  assert.match(placement[0], /references secrets\.K but its runs-on is not GitHub-hosted/);
  const unlisted = localRunnerRoutingProblems(wf({ ios: { 'runs-on': MACOS_RUNNER_EXPRESSION, environment: 'x' } }));
  assert.match(unlisted[0], /is not listed with its reason in MACOS_ROUTED_JOBS/);
});

test('macOS route: a listed job that no longer exists, or whose file is gone, is stale', () => {
  const gone = new Map([[MAC_PATH, { on: { pull_request: null }, jobs: { other: { 'runs-on': RUNNER_EXPRESSION } } }]]);
  assert.match(localRunnerRoutingProblems(gone).join('\n'), /is listed in MACOS_ROUTED_JOBS but no such job exists/);
  const none = new Map([['.github/workflows/other.yml', { on: { pull_request: null }, jobs: { a: { 'runs-on': RUNNER_EXPRESSION } } }]]);
  assert.deepEqual(localRunnerRoutingProblems(none), []);
  const errors = localRunnerRoutingProblems(none, { complete: true }).filter((e) => e.includes('MACOS_ROUTED_JOBS'));
  assert.equal(errors.length, MACOS_ROUTED_JOBS.size);
  assert.match(errors[0], /its workflow file does not exist; remove the stale entry/);
});

test('macOS route and hosted exemptions are disjoint and every entry carries a reason', () => {
  for (const [key, reason] of [...HOSTED_EXEMPTIONS, ...MACOS_ROUTED_JOBS]) {
    assert.ok(typeof reason === 'string' && reason.length > 20, key);
  }
  for (const key of MACOS_ROUTED_JOBS.keys()) assert.ok(!HOSTED_EXEMPTIONS.has(key), key);
});

// The macOS route runs natively on a Mac with no image, so the runbook is the only place its host
// prerequisites and its threat model are pinned (b80 verdict hosted-jobs findings 1-2, 2026-12-18).
const macSection = () => {
  const doc = readFileSync('docs/ops/LOCAL_ACTIONS_RUNNER.md', 'utf8');
  const start = doc.indexOf('## Switching: `BP_MACOS_RUNNER`');
  const end = doc.indexOf('\n## ', start + 1);
  assert.ok(start !== -1 && end > start, 'macOS route section missing');
  return doc.slice(start, end).replace(/\s+/g, ' ');
};

test('runbook: the macOS host must provide the exact Node the routed workflows pin', () => {
  const pins = new Set();
  for (const key of MACOS_ROUTED_JOBS.keys()) {
    const src = readFileSync(key.split('#')[0], 'utf8');
    for (const m of src.matchAll(/^\s*node-version:\s*['"]?([0-9]+\.[0-9]+\.[0-9]+)['"]?\s*$/gm)) pins.add(m[1]);
  }
  assert.equal(pins.size, 1, `routed workflows pin one Node version: ${[...pins]}`);
  const [pin] = pins;
  const section = macSection();
  assert.ok(section.includes(`Node.js ${pin}`), `runbook macOS prerequisites must name Node.js ${pin}`);
  assert.ok(section.includes(`\`v${pin}\``), 'runbook must give the node --version check');
  for (const key of MACOS_ROUTED_JOBS.keys()) {
    const [file, job] = key.split('#');
    assert.ok(section.includes(`${file.split('/').pop().replace(/\.yml$/, '')}#${job}`), `runbook names ${key}`);
  }
});

test('runbook: the macOS route names the dependency-PR threat and its preconditions', () => {
  const section = macSection();
  const ecosystems = [...readFileSync('.github/dependabot.yml', 'utf8').matchAll(/package-ecosystem:\s*"([^"]+)"/g)].map((m) => m[1]);
  assert.ok(ecosystems.length >= 3);
  for (const e of new Set(ecosystems)) {
    assert.ok(section.includes(e === 'github-actions' ? 'GitHub Actions' : e), `threat names the ${e} ecosystem`);
  }
  for (const phrase of [
    '`dependabot/*`', 'lifecycle scripts', '`npx --yes`', '`flutter pub get`',
    'dedicated non-admin macOS account', 'no login-keychain secrets', 'no other checkouts',
    'independently reviewed macOS runner entry', '`docs/security/agent-runner-permissions.json`',
    'Without all three the route stays unset',
  ]) assert.ok(section.includes(phrase), `runbook macOS section must state: ${phrase}`);
  assert.ok(section.indexOf('Without all three') < section.indexOf('gh variable set BP_MACOS_RUNNER'),
    'preconditions come before the command that sets the variable');
});
