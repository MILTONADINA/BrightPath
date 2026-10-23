#!/usr/bin/env node

import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import {
  clauseFieldValues,
  clauseStructureProblems,
  parseClauses,
} from './spec-clause-grammar.mjs';

export const CANONICAL_REPOSITORY = 'MILTONADINA/BrightPath';
export const CANONICAL_REPOSITORY_ID = 1067021582;
export const DEPENDABOT = Object.freeze({ login: 'dependabot[bot]', id: 49699333 });
export const GITHUB_WEB_FLOW = Object.freeze({ login: 'web-flow', id: 19864447 });
export const GITHUB_ACTIONS_APP = Object.freeze({ id: 15368, slug: 'github-actions' });
export const GOVERNANCE_ACTOR = Object.freeze({ login: 'MILTONADINA', id: 106546372 });
export const CONTRACT_PATH = '.github/brightpath-pr-contract.json';
export const CONTRACT_SCHEMA = 'brightpath-conformance/v3';
export const ALLOWED_ACTIONS = new Set(['opened', 'reopened', 'synchronize', 'edited']);

const CLAUSE_PATTERN = /^INV-[A-Z]+-\d{3}$/;
const SHA1_PATTERN = /^[0-9a-f]{40}$/;
const SHA256_PATTERN = /^[0-9a-f]{64}$/;
// Owner decision 2026-09-29: the only short-lived work namespace is feature/*
// (plus bot dependabot/*). fix/*, chore/*, release/* and hotfix/* are retired;
// an urgent production fix is a feature/* branch promoted through dev.
const WORK_BRANCH_PATTERN = /^(?:feature|dependabot)\/[a-z0-9][a-z0-9._/-]*$/;
const SOURCE_COMMAND = 'semgrep --version\nbash scripts/ci-local-gates.sh\n';
const SOURCE = Object.freeze({
  workflowPath: '.github/workflows/code-quality-gates.yml',
  jobId: 'local-gates-mirror',
  jobName: 'Local gates (mirror of scripts/ci-local-gates.sh)',
  stepName: 'Run the gate script',
});
const SPEC_PATH = 'docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md';
const CONTRACT_KEYS = ['schema', 'clauses', 'change_summary', 'lifecycle', 'source', 'proof', 'mutation', 'red', 'green'];
const SOURCE_KEYS = [
  'repository', 'repository_id', 'workflow_id', 'workflow_path', 'workflow_blob_sha',
  'job_id', 'job_name', 'step_name', 'command_sha256', 'input_closure_sha256', 'input_count',
];
const MUTATION_KEYS = ['red_tree_sha', 'green_tree_sha', 'files', 'digest'];
const PROOF_KEYS = ['test_path', 'test_name', 'test_blob_sha', 'expected_failure_sha256'];
const MUTATION_FILE_KEYS = [
  'path', 'status', 'before_git_sha', 'before_sha256', 'after_git_sha', 'after_sha256',
];
const RUN_KEYS = ['run_id', 'job_id', 'check_suite_id', 'head_sha', 'base_sha', 'conclusion'];
const LIFECYCLE_KEYS = [
  'requirement', 'acceptance_criterion', 'architecture_decision',
  'implementation_task_and_changed_boundary',
  'independent_test_or_review_evidence', 'production_signal_and_threshold',
  'rollback_containment_or_forward_recovery',
];
const ACCEPTANCE_KEYS = ['reference', 'observable_failure'];
const DECISION_KEYS = ['status', 'reference', 'reason', 'approver'];
const IMPLEMENTATION_KEYS = ['task_reference', 'changed_paths'];
const EVIDENCE_KEYS = ['binding', 'test_path', 'test_name'];
const SIGNAL_KEYS = ['status', 'reference', 'threshold', 'reason', 'approver'];
const RECOVERY_KEYS = ['mode', 'control', 'reference'];
const APPROVER_KEYS = ['login', 'id', 'approval_reference'];
const EVIDENCE_BINDING = 'manifest.source+proof+mutation+red+green';
const GOVERNANCE_APPROVERS = new Map([['MILTONADINA', 106546372]]);
const PROTECTED_GOVERNANCE_PATHS = new Set([
  '.cursor/rules/brightpath-masterpiece.mdc',
  '.github/branch-governance-root.json',
  '.github/branch-governance-maintenance.json',
  '.github/pull_request_template.md',
  '.gitleaks.toml',
  '.gitleaksignore',
  '.github/workflows/branch-protection-check.yml',
  '.github/workflows/pr-spec-contract.yml',
  'scripts/test-verification-workflow-guards.py',
  'scripts/check-pr-spec-contract.mjs',
  'scripts/check-pr-spec-contract.test.mjs',
  'scripts/spec-clause-grammar.mjs',
  'scripts/branch-governance-maintenance.mjs',
  'scripts/branch-governance-maintenance.test.mjs',
  'scripts/fixtures/github-ruleset-response.json',
  'AGENTS.md',
  'CLAUDE.md',
  'CONTRIBUTING.md',
  'docs/architecture/MASTERPIECE_WORKFLOW.md',
  'docs/architecture/ADR/ADR-004-PROTECTED-BRANCH-GRAPH-PRESERVATION.md',
  'docs/ops/BRANCHING_STRATEGY.md',
]);

const RUBY_PARSE_YAML = String.raw`
require 'json'
require 'psych'
begin
  value = Psych.safe_load(STDIN.read, permitted_classes: [], permitted_symbols: [], aliases: false)
  STDOUT.write(JSON.generate(value))
rescue => error
  STDERR.write(error.message)
  exit 1
end
`;

export function sha256(value) {
  return crypto.createHash('sha256').update(value).digest('hex');
}

function canonicalJson(value) {
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(',')}]`;
  if (value !== null && typeof value === 'object') {
    return `{${Object.keys(value).sort().map((key) => `${JSON.stringify(key)}:${canonicalJson(value[key])}`).join(',')}}`;
  }
  return JSON.stringify(value);
}

function expectedFailureDigest(receipt) {
  const failures = Array.isArray(receipt?.lifecycle)
    ? receipt.lifecycle.map((entry) => ({
      requirement: entry?.requirement,
      reference: entry?.acceptance_criterion?.reference,
      observable_failure: entry?.acceptance_criterion?.observable_failure,
    })).sort((left, right) => String(left.requirement).localeCompare(String(right.requirement)))
    : [];
  return sha256(canonicalJson(failures));
}

function exactKeys(value, expected) {
  return value !== null && typeof value === 'object' && !Array.isArray(value) &&
    Object.keys(value).length === expected.length &&
    [...Object.keys(value)].sort().every((key, index) => key === [...expected].sort()[index]);
}

function sameStrings(actual, expected) {
  return Array.isArray(actual) && actual.length === expected.length &&
    [...actual].sort().every((value, index) => value === [...expected].sort()[index]);
}

function nonPlaceholder(value, minimum = 16) {
  return typeof value === 'string' && value.trim().length >= minimum &&
    !/(?:\b(?:tbd|todo|placeholder|example|dummy|n\/a|none)\b|INV-AREA-000|replace-with)/i.test(value);
}

function canonicalRepositoryPath(value) {
  return typeof value === 'string' && value.length > 0 && !value.startsWith('/') &&
    !value.includes('\\') && path.posix.normalize(value) === value && value !== '..' &&
    !value.startsWith('../');
}

function repositoryDocumentReference(value, requiredPrefix = 'docs/') {
  if (typeof value !== 'string') return null;
  const match = value.match(/^([^#]+)#([A-Za-z0-9][A-Za-z0-9._\/-]*)$/);
  if (!match || !canonicalRepositoryPath(match[1]) || !match[1].startsWith(requiredPrefix) ||
      !match[1].endsWith('.md')) return null;
  return { path: match[1], fragment: match[2] };
}

function validateApprover(value, label, errors) {
  if (!exactKeys(value, APPROVER_KEYS)) {
    errors.push(`${label} approver must have exactly: ${APPROVER_KEYS.join(', ')}.`);
    return;
  }
  if (GOVERNANCE_APPROVERS.get(value.login) !== value.id) {
    errors.push(`${label} approver is not a default-root governance approver.`);
  }
  if (!/^https:\/\/github\.com\/MILTONADINA\/BrightPath\/pull\/[1-9]\d*#issuecomment-[1-9]\d*$/.test(value.approval_reference ?? '')) {
    errors.push(`${label} approval_reference must identify a canonical PR approval comment.`);
  }
}

function validateDecision(value, label, errors) {
  if (!exactKeys(value, DECISION_KEYS)) {
    errors.push(`${label} must have exactly: ${DECISION_KEYS.join(', ')}.`);
    return;
  }
  if (value.status === 'applicable') {
    if (!repositoryDocumentReference(value.reference, 'docs/architecture/') || value.reason !== null || value.approver !== null) {
      errors.push(`${label} applicable form requires one architecture document reference and null reason/approver.`);
    }
  } else if (value.status === 'N/A') {
    if (value.reference !== null || !nonPlaceholder(value.reason, 30)) {
      errors.push(`${label} N/A form requires a substantive reason and null reference.`);
    }
    validateApprover(value.approver, label, errors);
  } else errors.push(`${label} status must be applicable or N/A.`);
}

function validateSignal(value, label, errors) {
  if (!exactKeys(value, SIGNAL_KEYS)) {
    errors.push(`${label} must have exactly: ${SIGNAL_KEYS.join(', ')}.`);
    return;
  }
  if (value.status === 'applicable') {
    if (!repositoryDocumentReference(value.reference) || !nonPlaceholder(value.threshold, 12) ||
        !/(?:[<>]=?|=|≤|≥)\s*\d|\b(?:zero|none)\b/i.test(value.threshold) ||
        value.reason !== null || value.approver !== null) {
      errors.push(`${label} applicable form requires a document reference, measurable threshold, and null reason/approver.`);
    }
  } else if (value.status === 'N/A') {
    if (value.reference !== null || value.threshold !== null || !nonPlaceholder(value.reason, 30)) {
      errors.push(`${label} N/A form requires a substantive reason and null reference/threshold.`);
    }
    validateApprover(value.approver, label, errors);
  } else errors.push(`${label} status must be applicable or N/A.`);
}

function decodeGitHubFile(file, label) {
  if (file?.type !== 'file' || file?.encoding !== 'base64' ||
      typeof file?.content !== 'string' || !SHA1_PATTERN.test(file?.sha ?? '') ||
      !Number.isInteger(file?.size) || file.size < 1 || file.size > 4_000_000) {
    throw new Error(`${label} is incomplete or exceeds the fail-closed size limit`);
  }
  const bytes = Buffer.from(file.content.replace(/\s/g, ''), 'base64');
  if (bytes.length !== file.size) throw new Error(`${label} content length does not match its API size`);
  return { text: bytes.toString('utf8'), bytes, blobSha: file.sha };
}

function parseYaml(text) {
  const result = spawnSync('ruby', ['-e', RUBY_PARSE_YAML], {
    input: text, encoding: 'utf8', maxBuffer: 8 * 1024 * 1024,
  });
  if (result.status !== 0) throw new Error(`trusted YAML parser rejected input: ${result.stderr.trim()}`);
  const value = JSON.parse(result.stdout);
  if (value === null || typeof value !== 'object' || Array.isArray(value)) {
    throw new Error('workflow YAML root is not a mapping');
  }
  return value;
}

export function parseSpecification(specText) {
  const clauses = new Map();
  const errors = [];
  for (const clause of parseClauses(specText)) {
    if (clauses.has(clause.id)) {
      errors.push(`Specification clause ${clause.id} is declared more than once.`);
      continue;
    }
    errors.push(...clauseStructureProblems(clause));
    if (clauseFieldValues(clause.body, 'Enforced by')[0] === 'UNENFORCED') {
      errors.push(`Specification clause ${clause.id} is UNENFORCED and cannot authorize promotion.`);
    }
    clauses.set(clause.id, clause);
  }
  return { clauses, errors };
}

export function clausesFromSpec(specText) {
  return new Set(parseSpecification(specText).clauses.keys());
}

function isDependabotAuthor(pr) {
  return pr?.user?.login === DEPENDABOT.login && pr?.user?.id === DEPENDABOT.id && pr?.user?.type === 'Bot';
}

function repositoryIdentity(repo) {
  return { id: repo?.id, full_name: repo?.full_name };
}

function prIdentity(pr) {
  return {
    number: pr?.number,
    state: pr?.state,
    draft: pr?.draft,
    updated_at: pr?.updated_at,
    base_ref: pr?.base?.ref, base_sha: pr?.base?.sha, base_repo: repositoryIdentity(pr?.base?.repo),
    head_ref: pr?.head?.ref, head_sha: pr?.head?.sha, head_repo: repositoryIdentity(pr?.head?.repo),
    user_login: pr?.user?.login, user_id: pr?.user?.id, user_type: pr?.user?.type,
  };
}

function sameIdentity(left, right) {
  return canonicalJson(prIdentity(left)) === canonicalJson(prIdentity(right));
}

export function validatePullRequestContract(payload) {
  const errors = [];
  const pr = payload?.pull_request;
  if (!pr || typeof pr !== 'object') return { errors: ['Event payload is missing pull_request.'], dependabot: false };
  if (!ALLOWED_ACTIONS.has(payload?.action)) errors.push('Pull-request action must be opened, reopened, synchronize, or edited.');
  if (payload?.repository?.full_name !== CANONICAL_REPOSITORY || payload?.repository?.id !== CANONICAL_REPOSITORY_ID) {
    errors.push(`Event repository must be ${CANONICAL_REPOSITORY} ID ${CANONICAL_REPOSITORY_ID}.`);
  }
  if (pr.base?.repo?.full_name !== CANONICAL_REPOSITORY || pr.base?.repo?.id !== CANONICAL_REPOSITORY_ID) {
    errors.push(`Pull-request base repository must be ${CANONICAL_REPOSITORY}.`);
  }
  if (pr.head?.repo?.full_name !== CANONICAL_REPOSITORY || pr.head?.repo?.id !== CANONICAL_REPOSITORY_ID) {
    errors.push('Fork pull requests are disabled; the head must be in the canonical repository.');
  }
  if (!SHA1_PATTERN.test(pr.base?.sha ?? '') || !SHA1_PATTERN.test(pr.head?.sha ?? '')) {
    errors.push('Pull request must provide immutable base and head commit SHAs.');
  }
  if (!Number.isSafeInteger(pr.number) || pr.number <= 0) errors.push('Pull request number is missing or invalid.');
  if (pr.state !== 'open' || typeof pr.draft !== 'boolean' ||
      !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/.test(pr.updated_at ?? '')) {
    errors.push('Pull request must be open and expose its exact draft flag and canonical updated_at timestamp.');
  }

  const base = pr.base?.ref;
  const head = pr.head?.ref;
  const protectedPromotion = (base === 'main' && head === 'dev') || (base === 'dev' && head === 'main');
  const dependabotAuthor = isDependabotAuthor(pr);
  let dependabot = false;
  if (typeof base !== 'string' || typeof head !== 'string') errors.push('Pull request is missing head/base branch refs.');
  else if (dependabotAuthor && base === 'dev' && head.startsWith('dependabot/')) {
    dependabot = true;
  } else if (protectedPromotion) {
    for (const [label, actor] of [['PR author', pr.user], ['event sender', payload?.sender]]) {
      if (actor?.login !== GOVERNANCE_ACTOR.login || actor?.id !== GOVERNANCE_ACTOR.id || actor?.type !== 'User') {
        errors.push(`${label} for a protected-branch promotion must be the pinned governance actor.`);
      }
    }
  } else if (base === 'main') {
    errors.push('Pull requests to main must come from dev.');
  } else if (base === 'dev') {
    if (head !== 'main' && !WORK_BRANCH_PATTERN.test(head)) {
      errors.push('Pull requests to dev must come from feature/*, dependabot/*, or main.');
    }
  } else if (typeof base === 'string') errors.push(`Unsupported pull-request base branch: ${base}.`);
  return { errors, dependabot, protectedPromotion };
}

function validateLifecycleShape(receipt, errors) {
  if (!Array.isArray(receipt.lifecycle) || receipt.lifecycle.length < 1 || receipt.lifecycle.length > 20) {
    errors.push('Contract lifecycle must contain 1-20 exact per-clause traceability entries.');
    return;
  }
  const requirements = [];
  for (const [index, entry] of receipt.lifecycle.entries()) {
    const label = `Contract lifecycle[${index}]`;
    if (!exactKeys(entry, LIFECYCLE_KEYS)) {
      errors.push(`${label} must have exactly: ${LIFECYCLE_KEYS.join(', ')}.`);
      continue;
    }
    requirements.push(entry.requirement);
    if (!CLAUSE_PATTERN.test(entry.requirement ?? '')) errors.push(`${label}.requirement must be a canonical INV-* identifier.`);

    const acceptance = entry.acceptance_criterion;
    if (!exactKeys(acceptance, ACCEPTANCE_KEYS) ||
        !nonPlaceholder(acceptance?.reference, 20) ||
        !nonPlaceholder(acceptance?.observable_failure, 20)) {
      errors.push(`${label}.acceptance_criterion must have exactly a substantive reference and observable_failure.`);
    }

    validateDecision(entry.architecture_decision, `${label}.architecture_decision`, errors);

    const implementation = entry.implementation_task_and_changed_boundary;
    if (!exactKeys(implementation, IMPLEMENTATION_KEYS) || !/^PR#[1-9]\d*$/.test(implementation?.task_reference ?? '') ||
        !Array.isArray(implementation?.changed_paths) || implementation.changed_paths.length < 1 ||
        implementation.changed_paths.length > 200 || new Set(implementation.changed_paths).size !== implementation.changed_paths.length ||
        implementation.changed_paths.some((filePath) => !canonicalRepositoryPath(filePath))) {
      errors.push(`${label}.implementation_task_and_changed_boundary must identify this PR and 1-200 unique canonical changed paths.`);
    }

    const evidence = entry.independent_test_or_review_evidence;
    if (!exactKeys(evidence, EVIDENCE_KEYS) || evidence?.binding !== EVIDENCE_BINDING ||
        evidence?.test_path !== receipt.proof?.test_path || evidence?.test_name !== receipt.proof?.test_name) {
      errors.push(`${label}.independent_test_or_review_evidence must exactly bind manifest source/proof/mutation/RED/GREEN.`);
    }

    validateSignal(entry.production_signal_and_threshold, `${label}.production_signal_and_threshold`, errors);

    const recovery = entry.rollback_containment_or_forward_recovery;
    if (!exactKeys(recovery, RECOVERY_KEYS) ||
        !['rollback', 'containment', 'forward_recovery'].includes(recovery?.mode) ||
        !nonPlaceholder(recovery?.control, 30) || !repositoryDocumentReference(recovery?.reference)) {
      errors.push(`${label}.rollback_containment_or_forward_recovery must name a substantive control, mode, and document reference.`);
    }
  }
  if (!Array.isArray(receipt.clauses) || requirements.length !== receipt.clauses.length ||
      new Set(requirements).size !== requirements.length || !sameStrings(requirements, receipt.clauses)) {
    errors.push('Contract lifecycle requirements must be unique and exactly equal the declared clause set.');
  }
}

function parseContract(text, errors) {
  let receipt;
  try { receipt = JSON.parse(text); }
  catch { errors.push(`${CONTRACT_PATH} must contain valid JSON.`); return null; }
  const expected = receipt?.maintenance === undefined ? CONTRACT_KEYS : [...CONTRACT_KEYS, 'maintenance'];
  if (!exactKeys(receipt, expected)) {
    errors.push(`Contract manifest must have exactly: ${expected.join(', ')}.`);
    return receipt;
  }
  if (receipt.schema !== CONTRACT_SCHEMA) errors.push(`Contract schema must be ${CONTRACT_SCHEMA}.`);
  if (!Array.isArray(receipt.clauses) || receipt.clauses.length < 1 || receipt.clauses.length > 20 ||
      receipt.clauses.some((id) => !CLAUSE_PATTERN.test(id)) || new Set(receipt.clauses).size !== receipt.clauses.length) {
    errors.push('Contract clauses must be 1-20 unique canonical INV-* identifiers.');
  }
  if (!nonPlaceholder(receipt.change_summary, 30)) {
    errors.push('Contract change_summary must be a non-placeholder explanation of at least 30 characters.');
  }
  if (!exactKeys(receipt.source, SOURCE_KEYS)) errors.push(`Contract source must have exactly: ${SOURCE_KEYS.join(', ')}.`);
  else {
    const s = receipt.source;
    if (s.repository !== CANONICAL_REPOSITORY || s.repository_id !== CANONICAL_REPOSITORY_ID) errors.push('Contract source repository identity is not canonical.');
    if (s.workflow_path !== SOURCE.workflowPath || s.job_id !== SOURCE.jobId || s.job_name !== SOURCE.jobName || s.step_name !== SOURCE.stepName) {
      errors.push('Contract source is not the one canonical command-bearing gate step.');
    }
    if (!Number.isSafeInteger(s.workflow_id) || s.workflow_id <= 0) errors.push('Contract source workflow_id must be a positive integer.');
    if (!SHA1_PATTERN.test(s.workflow_blob_sha ?? '')) errors.push('Contract workflow_blob_sha is invalid.');
    if (!SHA256_PATTERN.test(s.command_sha256 ?? '')) errors.push('Contract command_sha256 is invalid.');
    if (!SHA256_PATTERN.test(s.input_closure_sha256 ?? '')) errors.push('Contract input_closure_sha256 is invalid.');
    if (!Number.isSafeInteger(s.input_count) || s.input_count < 1) errors.push('Contract input_count is invalid.');
  }
  if (!exactKeys(receipt.mutation, MUTATION_KEYS)) errors.push(`Contract mutation must have exactly: ${MUTATION_KEYS.join(', ')}.`);
  else {
    const m = receipt.mutation;
    if (!SHA1_PATTERN.test(m.red_tree_sha ?? '') || !SHA1_PATTERN.test(m.green_tree_sha ?? '')) errors.push('Contract RED/GREEN tree SHAs are invalid.');
    if (!SHA256_PATTERN.test(m.digest ?? '')) errors.push('Contract mutation digest is invalid.');
    if (!Array.isArray(m.files) || m.files.length < 1 || m.files.length > 200) errors.push('Contract mutation files must contain 1-200 exact file records.');
    else {
      const paths = new Set();
      for (const file of m.files) {
        if (!exactKeys(file, MUTATION_FILE_KEYS)) { errors.push(`Every mutation file must have exactly: ${MUTATION_FILE_KEYS.join(', ')}.`); continue; }
        if (typeof file.path !== 'string' || file.path.startsWith('/') || file.path.includes('..') || file.path.includes('\\') || paths.has(file.path)) {
          errors.push('Mutation file paths must be unique normalized repository-relative paths.');
        }
        paths.add(file.path);
        if (!['added', 'modified', 'removed'].includes(file.status)) errors.push(`Mutation status is invalid for ${file.path}.`);
        for (const key of ['before_git_sha', 'after_git_sha']) if (file[key] !== null && !SHA1_PATTERN.test(file[key] ?? '')) errors.push(`${file.path} ${key} is invalid.`);
        for (const key of ['before_sha256', 'after_sha256']) if (file[key] !== null && !SHA256_PATTERN.test(file[key] ?? '')) errors.push(`${file.path} ${key} is invalid.`);
        if ((file.status === 'added' && (file.before_git_sha !== null || file.before_sha256 !== null)) ||
            (file.status === 'removed' && (file.after_git_sha !== null || file.after_sha256 !== null)) ||
            (file.status === 'modified' && [file.before_git_sha, file.before_sha256, file.after_git_sha, file.after_sha256].some((v) => v === null))) {
          errors.push(`Mutation before/after shape is inconsistent for ${file.path}.`);
        }
      }
    }
  }
  if (!exactKeys(receipt.proof, PROOF_KEYS)) errors.push(`Contract proof must have exactly: ${PROOF_KEYS.join(', ')}.`);
  else if (
    typeof receipt.proof.test_path !== 'string' ||
    !executionInputPath(receipt.proof.test_path) ||
    !nonPlaceholder(receipt.proof.test_name, 8) ||
    !SHA1_PATTERN.test(receipt.proof.test_blob_sha ?? '') ||
    !SHA256_PATTERN.test(receipt.proof.expected_failure_sha256 ?? '')
  ) {
    errors.push('Contract proof must identify one substantive immutable test path/name/blob and expected-failure digest.');
  }
  for (const [label, conclusion] of [['red', 'failure'], ['green', 'success']]) {
    const run = receipt[label];
    if (!exactKeys(run, RUN_KEYS)) { errors.push(`Contract ${label} run must have exactly: ${RUN_KEYS.join(', ')}.`); continue; }
    for (const key of ['run_id', 'job_id', 'check_suite_id']) if (!Number.isSafeInteger(run[key]) || run[key] <= 0) errors.push(`Contract ${label}.${key} must be a positive integer.`);
    if (!SHA1_PATTERN.test(run.head_sha ?? '') || !SHA1_PATTERN.test(run.base_sha ?? '')) errors.push(`Contract ${label} commit binding is invalid.`);
    if (run.conclusion !== conclusion) errors.push(`Contract ${label}.conclusion must be ${conclusion}.`);
  }
  if (receipt.red?.run_id === receipt.green?.run_id || receipt.red?.job_id === receipt.green?.job_id) errors.push('RED and GREEN must be distinct workflow runs and jobs.');
  if (receipt.red?.head_sha === receipt.green?.head_sha) errors.push('RED and GREEN must use distinct commit SHAs.');
  validateLifecycleShape(receipt, errors);
  if (receipt.proof?.expected_failure_sha256 !== expectedFailureDigest(receipt)) {
    errors.push('Contract proof expected_failure_sha256 does not bind the exact clause acceptance failures.');
  }
  return receipt;
}

async function apiData(api, route, parameters) { return (await api.request(route, parameters))?.data; }
async function paginated(api, route, parameters) {
  if (typeof api.paginate === 'function') return api.paginate(route, parameters);
  const data = await apiData(api, route, parameters);
  return Array.isArray(data) ? data : data?.jobs ?? [];
}
async function fetchFile(api, owner, repo, filePath, ref) {
  return decodeGitHubFile(await apiData(api, 'GET /repos/{owner}/{repo}/contents/{path}', { owner, repo, path: filePath, ref }), `${filePath}@${ref}`);
}
async function fetchTree(api, owner, repo, ref) {
  const tree = await apiData(api, 'GET /repos/{owner}/{repo}/git/trees/{tree_sha}', { owner, repo, tree_sha: ref, recursive: 1 });
  if (!SHA1_PATTERN.test(tree?.sha ?? '') || tree?.truncated !== false || !Array.isArray(tree?.tree)) throw new Error(`recursive tree ${ref} is incomplete or truncated`);
  const files = new Map();
  for (const item of tree.tree) {
    if (item?.type === 'blob' && typeof item?.path === 'string' && SHA1_PATTERN.test(item?.sha ?? '') && typeof item?.mode === 'string') {
      files.set(item.path, { path: item.path, mode: item.mode, type: item.type, sha: item.sha });
    }
  }
  return { sha: tree.sha, files };
}
async function fetchBlobBytes(api, owner, repo, blobSha) {
  if (blobSha === null) return null;
  const blob = await apiData(api, 'GET /repos/{owner}/{repo}/git/blobs/{file_sha}', { owner, repo, file_sha: blobSha });
  if (blob?.encoding !== 'base64' || typeof blob?.content !== 'string' || !Number.isInteger(blob?.size) || blob.size < 0 || blob.size > 4_000_000 || blob?.sha !== blobSha) {
    throw new Error(`Git blob ${blobSha} is incomplete or invalid`);
  }
  const bytes = Buffer.from(blob.content.replace(/\s/g, ''), 'base64');
  if (bytes.length !== blob.size) throw new Error(`Git blob ${blobSha} size mismatch`);
  return bytes;
}

function graphNamespacePath(filePath) {
  return canonicalRepositoryPath(filePath) && filePath.startsWith('scripts/masterpiece/') &&
    filePath.length > 'scripts/masterpiece/'.length;
}

function graphProofPath(filePath) {
  return /^scripts\/masterpiece\/test_[A-Za-z0-9_]+\.py$/.test(filePath);
}

function graphProofRequired(receipt) {
  return graphNamespacePath(receipt.proof.test_path) ||
    receipt.mutation.files.some((file) => graphNamespacePath(file.path));
}

function graphProofName(filePath, testName) {
  if (!graphProofPath(filePath) || typeof testName !== 'string') return false;
  const module = filePath.slice(0, -3).replaceAll('/', '.');
  return new RegExp(`^${module.replaceAll('.', '\\.')}\\.[A-Za-z_][A-Za-z0-9_]*\\.test_[A-Za-z0-9_]+$`).test(testName);
}

function executionInputPath(filePath) {
  const name = filePath.split('/').at(-1) ?? '';
  const explicitGateInputs = new Set([
    'AGENTS.md',
    'CLAUDE.md',
    'CONTRIBUTING.md',
    '.cursor/rules/brightpath-masterpiece.mdc',
    'docs/architecture/MASTERPIECE_WORKFLOW.md',
    'docs/ops/BRANCHING_STRATEGY.md',
  ]);
  // Graph implementation may be the authenticated mutation. Its tests remain
  // fixed across RED and GREEN, including Python's test_ naming convention.
  const graphImplementation = graphNamespacePath(filePath) && !/^(?:test|spec)[_-]/i.test(name);
  return filePath === SOURCE.workflowPath || (filePath.startsWith('scripts/') && !graphImplementation) ||
    filePath.startsWith('.claude/semgrep/') || filePath.startsWith('.github/workflows/') ||
    explicitGateInputs.has(filePath) ||
    /(?:^|\/)(?:test|tests|__tests__|spec|specs|e2e)(?:\/|$)/i.test(filePath) ||
    /(?:^|[._-])(?:test|spec)\.[^.]+$/i.test(name) || /(?:lock|baseline)(?:\.|$)/i.test(name) ||
    /^(?:package\.json|pnpm-workspace\.yaml|tsconfig[^/]*\.json|.*\.config\.[^.]+|Dockerfile)$/i.test(name);
}

function governanceProtectedPath(filePath) {
  return !canonicalRepositoryPath(filePath) || filePath.startsWith('.github/workflows/') ||
    (filePath.startsWith('scripts/') && !graphNamespacePath(filePath)) ||
    filePath.startsWith('.claude/semgrep/') ||
    PROTECTED_GOVERNANCE_PATHS.has(filePath);
}
function inputClosure(redTree, greenTree) {
  const entries = [];
  for (const filePath of [...new Set([...redTree.files.keys(), ...greenTree.files.keys()])].sort()) {
    const red = redTree.files.get(filePath);
    const green = greenTree.files.get(filePath);
    if (!red || !green || canonicalJson(red) !== canonicalJson(green)) {
      if (executionInputPath(filePath)) throw new Error(`execution input changed between RED and GREEN: ${filePath}`);
      continue;
    }
    // Bind every unchanged tracked blob so a future gate input cannot fall
    // outside a hand-maintained path list.
    entries.push(red);
  }
  if (entries.length < 1) throw new Error('execution input closure is empty');
  return { count: entries.length, digest: sha256(entries.map((entry) => `${entry.path}\0${entry.mode}\0${entry.type}\0${entry.sha}\n`).join('')) };
}

function markdownHeadingSlugs(text) {
  const slugs = new Set();
  const counts = new Map();
  for (const match of text.matchAll(/^#{1,6}\s+(.+?)\s*#*\s*$/gmu)) {
    const base = match[1].toLowerCase().replace(/<[^>]+>/gu, '').replace(/[`*_~]/gu, '')
      .replace(/[^\p{L}\p{N}\s_-]/gu, '').trim().replace(/\s+/gu, '-');
    if (!base) continue;
    const count = counts.get(base) ?? 0;
    slugs.add(count === 0 ? base : `${base}-${count}`);
    counts.set(base, count + 1);
  }
  return slugs;
}

async function validateLifecycleBindings(api, owner, repo, receipt, pr, headParsed, greenTree, errors) {
  const mutationPaths = receipt.mutation.files.map((file) => file.path);
  const coveredPaths = new Set();
  const referencedDocuments = new Map();
  for (const entry of receipt.lifecycle) {
    const clause = headParsed.clauses.get(entry.requirement);
    if (!clause) continue;
    const expectedAcceptanceReference = `${SPEC_PATH}#${entry.requirement}/Falsified-by`;
    const expectedFailure = clauseFieldValues(clause.body, 'Falsified by')[0];
    if (entry.acceptance_criterion.reference !== expectedAcceptanceReference ||
        entry.acceptance_criterion.observable_failure !== expectedFailure) {
      errors.push(`Lifecycle ${entry.requirement} acceptance criterion is not bound to the clause's exact observable failure.`);
    }
    const implementation = entry.implementation_task_and_changed_boundary;
    if (implementation.task_reference !== `PR#${pr.number}`) {
      errors.push(`Lifecycle ${entry.requirement} implementation task is not this pull request.`);
    }
    for (const filePath of implementation.changed_paths) {
      if (!mutationPaths.includes(filePath)) errors.push(`Lifecycle ${entry.requirement} changed boundary includes non-mutation path ${filePath}.`);
      coveredPaths.add(filePath);
    }
    for (const link of [entry.architecture_decision, entry.production_signal_and_threshold]) {
      if (link.status === 'N/A') {
        const match = link.approver.approval_reference.match(/\/pull\/([1-9]\d*)#issuecomment-/);
        if (Number(match?.[1]) !== pr.number) errors.push(`Lifecycle ${entry.requirement} N/A approval is not bound to this pull request.`);
      }
    }
    const references = [
      entry.architecture_decision.status === 'applicable' ? entry.architecture_decision.reference : null,
      entry.production_signal_and_threshold.status === 'applicable' ? entry.production_signal_and_threshold.reference : null,
      entry.rollback_containment_or_forward_recovery.reference,
    ].filter(Boolean);
    for (const reference of references) {
      const parsed = repositoryDocumentReference(reference);
      if (!parsed || !greenTree.files.has(parsed.path)) {
        errors.push(`Lifecycle ${entry.requirement} references missing GREEN-tree document ${reference}.`);
      } else {
        if (!referencedDocuments.has(parsed.path)) {
          try {
            const bytes = await fetchBlobBytes(api, owner, repo, greenTree.files.get(parsed.path).sha);
            referencedDocuments.set(parsed.path, markdownHeadingSlugs(bytes.toString('utf8')));
          } catch (error) {
            errors.push(`Could not authenticate lifecycle document ${parsed.path} (${error.message}).`);
            referencedDocuments.set(parsed.path, new Set());
          }
        }
        if (!referencedDocuments.get(parsed.path).has(parsed.fragment.toLowerCase())) {
          errors.push(`Lifecycle ${entry.requirement} document reference has no exact heading: ${reference}.`);
        }
      }
    }
  }
  if (!sameStrings([...coveredPaths], mutationPaths)) {
    errors.push('Lifecycle changed boundaries must cover exactly every authenticated mutation path.');
  }
}

function nAApprovalClaims(receipt) {
  const claims = [];
  for (const entry of receipt.lifecycle) {
    for (const field of ['architecture_decision', 'production_signal_and_threshold']) {
      const value = entry[field];
      if (value.status !== 'N/A') continue;
      const match = value.approver.approval_reference.match(/#issuecomment-([1-9]\d*)$/);
      claims.push({
        clause: entry.requirement,
        field,
        commentId: Number(match?.[1]),
        approver: value.approver,
      });
    }
  }
  return claims;
}

async function authenticateNaApprovals(api, owner, repo, pr, receipt, contractBlobSha, errors) {
  const snapshots = [];
  for (const claim of nAApprovalClaims(receipt)) {
    try {
      const comment = await apiData(api, 'GET /repos/{owner}/{repo}/issues/comments/{comment_id}', {
        owner, repo, comment_id: claim.commentId,
      });
      const expectedBody = `BRIGHTPATH-LIFECYCLE-N-A/v1 manifest_blob=${contractBlobSha} pr=${pr.number} clause=${claim.clause} link=${claim.field}`;
      const expectedIssueUrl = `https://api.github.com/repos/${CANONICAL_REPOSITORY}/issues/${pr.number}`;
      if (comment?.id !== claim.commentId || comment?.html_url !== claim.approver.approval_reference ||
          comment?.issue_url !== expectedIssueUrl || comment?.body !== expectedBody ||
          comment?.user?.login !== claim.approver.login || comment?.user?.id !== claim.approver.id ||
          !['OWNER', 'MEMBER', 'COLLABORATOR'].includes(comment?.author_association) ||
          typeof comment?.created_at !== 'string' || comment.created_at !== comment?.updated_at) {
        errors.push(`Lifecycle ${claim.clause} ${claim.field} N/A approval comment is not an exact authenticated, unedited manifest-bound record.`);
      }
      snapshots.push({
        id: comment?.id, body: comment?.body, updated_at: comment?.updated_at,
        user_login: comment?.user?.login, user_id: comment?.user?.id,
      });
    } catch (error) {
      errors.push(`Could not authenticate lifecycle ${claim.clause} ${claim.field} N/A approval (${error.message}).`);
    }
  }
  return snapshots;
}
function treeDifference(left, right) {
  return [...new Set([...left.files.keys(), ...right.files.keys()])].sort().filter((p) => canonicalJson(left.files.get(p) ?? null) !== canonicalJson(right.files.get(p) ?? null));
}
async function actualMutation(api, owner, repo, redTree, greenTree) {
  const files = [];
  for (const filePath of treeDifference(redTree, greenTree)) {
    const before = redTree.files.get(filePath)?.sha ?? null;
    const after = greenTree.files.get(filePath)?.sha ?? null;
    const [beforeBytes, afterBytes] = await Promise.all([fetchBlobBytes(api, owner, repo, before), fetchBlobBytes(api, owner, repo, after)]);
    files.push({
      path: filePath, status: before === null ? 'added' : after === null ? 'removed' : 'modified',
      before_git_sha: before, before_sha256: beforeBytes === null ? null : sha256(beforeBytes),
      after_git_sha: after, after_sha256: afterBytes === null ? null : sha256(afterBytes),
    });
  }
  return { files, digest: sha256(canonicalJson(files)) };
}

function associationIdentity(value) {
  return { number: value?.number,
    base: { ref: value?.base?.ref, sha: value?.base?.sha, repo_id: value?.base?.repo?.id },
    head: { ref: value?.head?.ref, sha: value?.head?.sha, repo_id: value?.head?.repo?.id } };
}
function expectedAssociation(pr, headSha, baseSha) {
  return { number: pr.number,
    base: { ref: pr.base.ref, sha: baseSha, repo_id: CANONICAL_REPOSITORY_ID },
    head: { ref: pr.head.ref, sha: headSha, repo_id: CANONICAL_REPOSITORY_ID } };
}
function exactAssociation(items, pr, headSha, baseSha) {
  return Array.isArray(items) && items.length === 1 && canonicalJson(associationIdentity(items[0])) === canonicalJson(expectedAssociation(pr, headSha, baseSha));
}
function evidenceFingerprint(label, receipt) {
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
function countExactLine(text, expected) {
  const timestamp = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?Z\s+/;
  return text.split(/\r?\n/).filter((line) => line.replace(timestamp, '') === expected).length;
}

function graphProofExecutionLine(label, receipt) {
  const run = receipt[label];
  return [
    'BRIGHTPATH-GRAPH-PROOF/v1',
    `path=${receipt.proof.test_path}`,
    `test=${receipt.proof.test_name}`,
    `blob=${receipt.proof.test_blob_sha}`,
    `base=${run.base_sha}`,
    `head=${run.head_sha}`,
    `result=${label === 'red' ? 'FAIL' : 'PASS'}`,
  ].join(' ');
}

async function validateRun(api, owner, repo, pr, receipt, label, errors) {
  const claim = receipt[label];
  const conclusion = label === 'red' ? 'failure' : 'success';
  try {
    const run = await apiData(api, 'GET /repos/{owner}/{repo}/actions/runs/{run_id}', { owner, repo, run_id: claim.run_id });
    if (run?.id !== claim.run_id || run?.workflow_id !== receipt.source.workflow_id ||
        run?.repository?.id !== CANONICAL_REPOSITORY_ID || run?.repository?.full_name !== CANONICAL_REPOSITORY ||
        run?.head_repository?.id !== CANONICAL_REPOSITORY_ID || run?.head_repository?.full_name !== CANONICAL_REPOSITORY ||
        run?.head_sha !== claim.head_sha || run?.path !== receipt.source.workflow_path || run?.event !== 'pull_request' ||
        run?.status !== 'completed' || run?.conclusion !== conclusion || run?.check_suite_id !== claim.check_suite_id ||
        !exactAssociation(run?.pull_requests, pr, claim.head_sha, claim.base_sha)) {
      errors.push(`${label.toUpperCase()} workflow run is not uniquely associated with this exact PR/base/head and canonical workflow.`);
    }
    const suite = await apiData(api, 'GET /repos/{owner}/{repo}/check-suites/{check_suite_id}', { owner, repo, check_suite_id: claim.check_suite_id });
    if (suite?.id !== claim.check_suite_id || suite?.head_sha !== claim.head_sha || suite?.app?.id !== GITHUB_ACTIONS_APP.id ||
        suite?.app?.slug !== GITHUB_ACTIONS_APP.slug || suite?.status !== 'completed' || suite?.conclusion !== conclusion ||
        !exactAssociation(suite?.pull_requests, pr, claim.head_sha, claim.base_sha)) {
      errors.push(`${label.toUpperCase()} check suite is not the source-bound GitHub Actions suite for this exact PR.`);
    }
    const jobs = await paginated(api, 'GET /repos/{owner}/{repo}/actions/runs/{run_id}/jobs', { owner, repo, run_id: claim.run_id, per_page: 100 });
    const matches = jobs.filter((job) => job?.id === claim.job_id);
    const steps = matches[0]?.steps?.filter((step) => step?.name === receipt.source.step_name) ?? [];
    if (matches.length !== 1 || matches[0]?.name !== receipt.source.job_name || matches[0]?.head_sha !== claim.head_sha ||
        matches[0]?.run_id !== claim.run_id || matches[0]?.check_run_url == null || matches[0]?.status !== 'completed' ||
        matches[0]?.conclusion !== conclusion || steps.length !== 1 || steps[0]?.status !== 'completed' || steps[0]?.conclusion !== conclusion) {
      errors.push(`${label.toUpperCase()} job/step is not the claimed canonical command outcome.`);
    }
    const logs = await api.requestText('GET /repos/{owner}/{repo}/actions/jobs/{job_id}/logs', { owner, repo, job_id: claim.job_id });
    const expected = evidenceFingerprint(label, receipt);
    const opposite = evidenceFingerprint(label === 'red' ? 'green' : 'red', receipt);
    if (countExactLine(logs, expected) !== 1 || logs.includes(opposite)) {
      errors.push(`${label.toUpperCase()} log lacks one exact clause/test fingerprint or contains a contradictory outcome.`);
    }
    if (graphProofRequired(receipt)) {
      const marker = 'BRIGHTPATH-GRAPH-PROOF/v1';
      const receiptLines = logs.split(/\r?\n/).filter((line) => line.includes(marker));
      if (receiptLines.length !== 1 || countExactLine(logs, graphProofExecutionLine(label, receipt)) !== 1) {
        errors.push(`${label.toUpperCase()} log lacks one exact gate-selected graph proof path/test/blob/base/head/result receipt.`);
      }
    }
  } catch (error) { errors.push(`Could not authenticate ${label.toUpperCase()} workflow evidence (${error.message}).`); }
}

async function validateWorkflowSource(api, owner, repo, trustRootSha, receipt, redTree, greenTree, errors) {
  try {
    const workflow = await apiData(api, 'GET /repos/{owner}/{repo}/actions/workflows/{workflow_id}', { owner, repo, workflow_id: receipt.source.workflow_id });
    if (workflow?.id !== receipt.source.workflow_id || workflow?.path !== SOURCE.workflowPath || workflow?.state !== 'active') {
      errors.push('Receipt workflow ID does not resolve to the active canonical workflow.');
    }
    const trustFile = await fetchFile(api, owner, repo, SOURCE.workflowPath, trustRootSha);
    if (trustFile.blobSha !== receipt.source.workflow_blob_sha || redTree.files.get(SOURCE.workflowPath)?.sha !== receipt.source.workflow_blob_sha ||
        greenTree.files.get(SOURCE.workflowPath)?.sha !== receipt.source.workflow_blob_sha) {
      errors.push('Default-root, RED, and GREEN do not share the exact workflow blob.');
    }
    const document = parseYaml(trustFile.text);
    const job = document?.jobs?.[SOURCE.jobId];
    const matches = Array.isArray(job?.steps) ? job.steps.filter((step) => step?.name === SOURCE.stepName) : [];
    const step = matches[0];
    if (job?.name !== SOURCE.jobName || job?.if !== undefined || job?.needs !== undefined || job?.strategy !== undefined ||
        job?.environment !== undefined || job?.['continue-on-error'] !== undefined || matches.length !== 1 || step?.run !== SOURCE_COMMAND ||
        step?.if !== undefined || step?.['continue-on-error'] !== undefined) {
      errors.push('Canonical source job/step structure or substantive command is not exact.');
    }
    if (/(?:\|\||\bset\s+\+e\b|\beval\b|\bFunction\s*\(|\b(?:curl|wget)\b[^\n]*\|)/.test(step?.run ?? '')) {
      errors.push('Canonical source command contains a broad shell or dynamic-code mask.');
    }
    const commandDigest = sha256(step?.run ?? '');
    if (commandDigest !== receipt.source.command_sha256 || commandDigest !== sha256(SOURCE_COMMAND)) errors.push('Contract command digest does not identify the exact canonical command.');
    const closure = inputClosure(redTree, greenTree);
    if (closure.digest !== receipt.source.input_closure_sha256 || closure.count !== receipt.source.input_count) {
      errors.push('Contract input closure digest/count does not match the complete unchanged repository closure.');
    }
  } catch (error) { errors.push(`Could not bind the immutable command/input source (${error.message}).`); }
}

async function validateHumanContract(api, owner, repo, pr, trustRootSha, files, errors) {
  let contractFile;
  try { contractFile = await fetchFile(api, owner, repo, CONTRACT_PATH, pr.head.sha); }
  catch (error) { errors.push(`Could not read the committed head-bound contract manifest (${error.message}).`); return { contractBlobSha: null }; }
  const receipt = parseContract(contractFile.text, errors);
  if (!receipt || errors.length > 0) return { contractBlobSha: contractFile.blobSha, receipt: null, nAApprovals: [] };
  const nAApprovals = await authenticateNaApprovals(api, owner, repo, pr, receipt, contractFile.blobSha, errors);
  let headParsed;
  try {
    const [baseSpec, headSpec] = await Promise.all([
      fetchFile(api, owner, repo, SPEC_PATH, pr.base.sha),
      fetchFile(api, owner, repo, SPEC_PATH, pr.head.sha),
    ]);
    const baseParsed = parseSpecification(baseSpec.text);
    headParsed = parseSpecification(headSpec.text);
    errors.push(...headParsed.errors.filter((message) => receipt.clauses.some((id) => message.includes(id))));
    for (const id of baseParsed.clauses.keys()) if (!headParsed.clauses.has(id)) errors.push(`Head specification cannot remove base clause ${id}.`);
    for (const id of receipt.clauses) if (!headParsed.clauses.has(id)) errors.push(`Contract references missing specification clause ${id}.`);
  } catch (error) { errors.push(`Could not validate the head specification as inert data (${error.message}).`); }
  try {
    const headCommit = await apiData(api, 'GET /repos/{owner}/{repo}/commits/{ref}', { owner, repo, ref: pr.head.sha });
    if (headCommit?.sha !== pr.head.sha || !Array.isArray(headCommit?.parents) || headCommit.parents.length !== 1 || headCommit.parents[0]?.sha !== receipt.green.head_sha) {
      errors.push('Current PR head must be one attestation-only commit directly after the GREEN commit.');
    }
  } catch (error) { errors.push(`Could not bind the attestation commit (${error.message}).`); }
  let baseTree;
  let redTree;
  let greenTree;
  try {
    [baseTree, redTree, greenTree] = await Promise.all([
      fetchTree(api, owner, repo, pr.base.sha),
      fetchTree(api, owner, repo, receipt.red.head_sha),
      fetchTree(api, owner, repo, receipt.green.head_sha),
    ]);
    if (redTree.sha !== receipt.mutation.red_tree_sha || greenTree.sha !== receipt.mutation.green_tree_sha) errors.push('Contract RED/GREEN tree identities do not match canonical Git data.');
    const mutation = await actualMutation(api, owner, repo, redTree, greenTree);
    if (canonicalJson(mutation.files) !== canonicalJson(receipt.mutation.files) || mutation.digest !== receipt.mutation.digest) {
      errors.push('Contract mutation bytes/digest do not exactly match the RED-to-GREEN tree difference.');
    }
    for (const file of mutation.files) if (executionInputPath(file.path)) errors.push(`RED-to-GREEN mutation changes protected execution input ${file.path}.`);
    const redTest = redTree.files.get(receipt.proof.test_path);
    const greenTest = greenTree.files.get(receipt.proof.test_path);
    if (!redTest || !greenTest || canonicalJson(redTest) !== canonicalJson(greenTest) ||
        redTest.sha !== receipt.proof.test_blob_sha) {
      errors.push('Named proof test and Git blob must exist unchanged in both RED and GREEN trees.');
    } else {
      const proofText = (await fetchBlobBytes(api, owner, repo, redTest.sha)).toString('utf8');
      const markerTokens = [
        'BRIGHTPATH-CONFORMANCE/v3', 'RED', 'GREEN', 'test_blob=',
        'expected_failure=', 'mutation=', 'command=', 'closure=',
      ];
      if (!proofText.includes(receipt.proof.test_name) || markerTokens.some((token) => !proofText.includes(token))) {
        errors.push('Immutable proof test blob must declare the named test and complete computed RED/GREEN fingerprint fields.');
      }
      if (graphProofRequired(receipt)) {
        const markers = proofText.split(/\r?\n/).filter((line) => line.startsWith('# BRIGHTPATH-GRAPH-PROOF-TEST: '));
        if (!graphProofName(receipt.proof.test_path, receipt.proof.test_name) || markers.length !== 1 ||
            markers[0] !== `# BRIGHTPATH-GRAPH-PROOF-TEST: ${receipt.proof.test_name}` ||
            canonicalJson(baseTree.files.get(receipt.proof.test_path)) === canonicalJson(redTest)) {
          errors.push('Graph proof must be one changed pre-RED scripts/masterpiece/test_*.py with its exact unittest ID marker.');
        }
      }
    }
    const attestationTree = await fetchTree(api, owner, repo, pr.head.sha);
    if (!sameStrings(treeDifference(greenTree, attestationTree), [CONTRACT_PATH])) errors.push('The post-GREEN attestation commit may change only the contract manifest.');
    const setupChanges = treeDifference(baseTree, redTree);
    const allowedSetup = new Set([SPEC_PATH, receipt.proof.test_path]);
    const unexpectedSetup = setupChanges.filter((filePath) => !allowedSetup.has(filePath));
    if (unexpectedSetup.length > 0) {
      errors.push(`Pre-RED setup may change only the declared proof test and specification; found ${unexpectedSetup.join(', ')}.`);
    }
  } catch (error) { errors.push(`Could not prove exact RED/GREEN/attestation trees (${error.message}).`); }
  try {
    const [setupComparison, comparison] = await Promise.all([
      apiData(api, 'GET /repos/{owner}/{repo}/compare/{basehead}', { owner, repo, basehead: `${pr.base.sha}...${receipt.red.head_sha}` }),
      apiData(api, 'GET /repos/{owner}/{repo}/compare/{basehead}', { owner, repo, basehead: `${receipt.red.head_sha}...${receipt.green.head_sha}` }),
    ]);
    if (!['identical', 'ahead'].includes(setupComparison?.status) || !Number.isInteger(setupComparison?.ahead_by) ||
        setupComparison.ahead_by < 0 || setupComparison?.behind_by !== 0) {
      errors.push('Authenticated RED SHA must descend from the current PR base SHA.');
    }
    if (comparison?.status !== 'ahead' || !Number.isInteger(comparison?.ahead_by) || comparison.ahead_by < 1 || comparison?.behind_by !== 0) {
      errors.push('Authenticated RED SHA must be a strict ancestor of GREEN SHA.');
    }
  } catch (error) { errors.push(`Could not prove RED-to-GREEN ancestry (${error.message}).`); }
  if (receipt.red.base_sha !== pr.base.sha || receipt.green.base_sha !== pr.base.sha) errors.push('RED and GREEN runs must be bound to the current PR base SHA.');
  if (headParsed && greenTree) await validateLifecycleBindings(api, owner, repo, receipt, pr, headParsed, greenTree, errors);
  if (redTree && greenTree) await validateWorkflowSource(api, owner, repo, trustRootSha, receipt, redTree, greenTree, errors);
  await validateRun(api, owner, repo, pr, receipt, 'red', errors);
  await validateRun(api, owner, repo, pr, receipt, 'green', errors);
  const protectedChanges = (files ?? []).filter((file) =>
    (typeof file?.filename === 'string' && governanceProtectedPath(file.filename)) ||
    (typeof file?.previous_filename === 'string' &&
      governanceProtectedPath(file.previous_filename)));
  if (protectedChanges.length > 0 && receipt.maintenance === undefined) errors.push('Protected governance changes require a signed, content-addressed maintenance transaction.');
  if (receipt.maintenance !== undefined) errors.push('Governance maintenance manifests are accepted only by the offline CAS maintenance tool, never by a PR head.');
  return { contractBlobSha: contractFile.blobSha, receipt, nAApprovals };
}

function dependabotFamily(head, files) {
  const names = files.map((file) => file?.filename);
  const families = [
    { branch: /^dependabot\/npm_and_yarn\//, file: (name) => ['package.json', 'pnpm-lock.yaml', 'apps/marketing/package.json', 'apps/portal/package.json', 'backend/package.json', 'packages/shared/package.json'].includes(name) },
    { branch: /^dependabot\/github_actions\//, file: (name) => /^\.github\/workflows\/[^/]+\.ya?ml$/.test(name) },
    { branch: /^dependabot\/pub\/apps\/flutter\//, file: (name) => ['apps/flutter/pubspec.yaml', 'apps/flutter/pubspec.lock'].includes(name) },
    { branch: /^dependabot\/pub\/packages\/dart-sdk\//, file: (name) => ['packages/dart-sdk/pubspec.yaml', 'packages/dart-sdk/pubspec.lock'].includes(name) },
  ];
  return families.filter((family) => family.branch.test(head) && names.length > 0 && names.every(family.file)).length === 1;
}

export function workflowUsesOnlyDifference(baseText, headText) {
  const base = parseYaml(baseText);
  const head = parseYaml(headText);
  function normalize(document) {
    const found = [];
    function visit(value, trail = []) {
      if (Array.isArray(value)) return value.map((item, index) => visit(item, [...trail, String(index)]));
      if (value !== null && typeof value === 'object') {
        const result = {};
        for (const key of Object.keys(value)) {
          if (key === 'uses' && trail.length === 4 && trail[0] === 'jobs' && trail[2] === 'steps') {
            if (typeof value[key] !== 'string') throw new Error('workflow uses value is not a string');
            found.push({ path: [...trail, key].join('.'), value: value[key] });
            result[key] = '<ACTION-REFERENCE>';
          } else result[key] = visit(value[key], [...trail, key]);
        }
        return result;
      }
      return value;
    }
    return { document: visit(document), found };
  }
  const left = normalize(base);
  const right = normalize(head);
  if (canonicalJson(left.document) !== canonicalJson(right.document)) return false;

  const beforeLines = baseText.split('\n');
  const afterLines = headText.split('\n');
  if (beforeLines.length !== afterLines.length) return false;
  const usesLine = /^(\s*(?:-\s*)?uses:\s*)(["']?)([^\s"'#]+)\2(\s*(?:#.*)?)$/;
  const versionComment = /^\s*(?:#\s*v?\d+(?:\.\d+)*(?:[-+][A-Za-z0-9.-]+)?)?\s*$/;
  let rawDifference = false;
  for (let index = 0; index < beforeLines.length; index += 1) {
    if (beforeLines[index] === afterLines[index]) continue;
    rawDifference = true;
    const beforeLine = beforeLines[index].match(usesLine);
    const afterLine = afterLines[index].match(usesLine);
    if (!beforeLine || !afterLine || beforeLine[1] !== afterLine[1] || beforeLine[2] !== afterLine[2] ||
        !versionComment.test(beforeLine[4]) || !versionComment.test(afterLine[4])) return false;
  }
  const leftByPath = new Map(left.found.map((item) => [item.path, item.value]));
  const rightByPath = new Map(right.found.map((item) => [item.path, item.value]));
  if (!sameStrings([...leftByPath.keys()], [...rightByPath.keys()])) return false;
  for (const [itemPath, value] of rightByPath) {
    const before = leftByPath.get(itemPath);
    if (value !== before) {
      const actionPattern = /^([A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+(?:\/[A-Za-z0-9_.\/-]+)?)@[^\s]+$/;
      const beforeMatch = typeof before === 'string' ? before.match(actionPattern) : null;
      const afterMatch = value.match(actionPattern);
      if (!beforeMatch || !afterMatch || beforeMatch[1] !== afterMatch[1]) return false;
    }
  }
  return rawDifference;
}

async function validateDependabotRun(api, owner, repo, pr, trustRootSha, errors) {
  try {
    const workflow = await apiData(api, 'GET /repos/{owner}/{repo}/actions/workflows/{workflow_id}', {
      owner, repo, workflow_id: SOURCE.workflowPath.split('/').at(-1),
    });
    if (!Number.isSafeInteger(workflow?.id) || workflow.id <= 0 || workflow?.path !== SOURCE.workflowPath || workflow?.state !== 'active') {
      errors.push('Dependabot evidence workflow is not the active canonical same-command source.');
      return;
    }
    const listing = await apiData(api, 'GET /repos/{owner}/{repo}/actions/workflows/{workflow_id}/runs', {
      owner, repo, workflow_id: workflow.id, event: 'pull_request', head_sha: pr.head.sha,
      status: 'completed', per_page: 100,
    });
    if (!Array.isArray(listing?.workflow_runs) || listing.workflow_runs.length < 1 ||
        listing.workflow_runs.length > 100 || listing?.total_count !== listing.workflow_runs.length) {
      errors.push('Dependabot has no complete unambiguous canonical same-command run set for this head.');
      return;
    }
    const run = [...listing.workflow_runs].sort((left, right) => right.id - left.id)[0];
    if (!Number.isSafeInteger(run?.id) || run?.workflow_id !== workflow.id || run?.path !== SOURCE.workflowPath ||
        run?.event !== 'pull_request' || run?.head_sha !== pr.head.sha || run?.status !== 'completed' ||
        run?.conclusion !== 'success' || run?.repository?.id !== CANONICAL_REPOSITORY_ID ||
        run?.repository?.full_name !== CANONICAL_REPOSITORY || run?.head_repository?.id !== CANONICAL_REPOSITORY_ID ||
        run?.head_repository?.full_name !== CANONICAL_REPOSITORY ||
        !Number.isSafeInteger(run?.check_suite_id) || !exactAssociation(run?.pull_requests, pr, pr.head.sha, pr.base.sha)) {
      errors.push('Latest Dependabot same-command run is not a successful exact current-PR execution.');
      return;
    }
    const suite = await apiData(api, 'GET /repos/{owner}/{repo}/check-suites/{check_suite_id}', {
      owner, repo, check_suite_id: run.check_suite_id,
    });
    if (suite?.id !== run.check_suite_id || suite?.head_sha !== pr.head.sha ||
        suite?.app?.id !== GITHUB_ACTIONS_APP.id || suite?.app?.slug !== GITHUB_ACTIONS_APP.slug ||
        suite?.status !== 'completed' || suite?.conclusion !== 'success' ||
        !exactAssociation(suite?.pull_requests, pr, pr.head.sha, pr.base.sha)) {
      errors.push('Dependabot same-command check suite is not exact GitHub Actions evidence for this PR.');
    }
    const jobs = await paginated(api, 'GET /repos/{owner}/{repo}/actions/runs/{run_id}/jobs', {
      owner, repo, run_id: run.id, per_page: 100,
    });
    const matches = jobs.filter((job) => job?.name === SOURCE.jobName);
    const steps = matches[0]?.steps?.filter((step) => step?.name === SOURCE.stepName) ?? [];
    if (matches.length !== 1 || matches[0]?.run_id !== run.id || matches[0]?.head_sha !== pr.head.sha ||
        matches[0]?.status !== 'completed' || matches[0]?.conclusion !== 'success' ||
        steps.length !== 1 || steps[0]?.status !== 'completed' || steps[0]?.conclusion !== 'success') {
      errors.push('Dependabot same-command job/step did not complete successfully on the exact head.');
    }
    const trustFile = await fetchFile(api, owner, repo, SOURCE.workflowPath, trustRootSha);
    const document = parseYaml(trustFile.text);
    const job = document?.jobs?.[SOURCE.jobId];
    const sourceSteps = Array.isArray(job?.steps) ? job.steps.filter((step) => step?.name === SOURCE.stepName) : [];
    if (job?.name !== SOURCE.jobName || sourceSteps.length !== 1 || sourceSteps[0]?.run !== SOURCE_COMMAND ||
        job?.if !== undefined || job?.strategy !== undefined || job?.environment !== undefined ||
        job?.['continue-on-error'] !== undefined || sourceSteps[0]?.if !== undefined ||
        sourceSteps[0]?.['continue-on-error'] !== undefined) {
      errors.push('Dependabot run does not resolve to the exact immutable same-command job/step.');
    }
  } catch (error) {
    errors.push(`Could not authenticate Dependabot same-command evidence (${error.message}).`);
  }
}

async function validateDependabot(api, owner, repo, pr, files, trustRootSha, errors) {
  if (!Array.isArray(files) || files.length < 1 || files.length > 20 || !dependabotFamily(pr.head.ref, files)) {
    errors.push('Dependabot changed files must match exactly one configured ecosystem allowlist.');
  }
  try {
    const commits = await paginated(api, 'GET /repos/{owner}/{repo}/pulls/{pull_number}/commits', { owner, repo, pull_number: pr.number, per_page: 100 });
    if (commits.length < 1 || commits.length > 20) errors.push('Dependabot must contain 1-20 authenticated commits.');
    for (const commit of commits) {
      const raw = commit?.commit;
      if (!SHA1_PATTERN.test(commit?.sha ?? '') || commit?.author?.login !== DEPENDABOT.login || commit?.author?.id !== DEPENDABOT.id ||
          commit?.committer?.login !== GITHUB_WEB_FLOW.login || commit?.committer?.id !== GITHUB_WEB_FLOW.id ||
          raw?.author?.name !== DEPENDABOT.login || raw?.author?.email !== `${DEPENDABOT.id}+dependabot[bot]@users.noreply.github.com` ||
          raw?.committer?.name !== 'GitHub' || raw?.committer?.email !== 'noreply@github.com' || raw?.verification?.verified !== true) {
        errors.push(`Dependabot REST provenance is invalid for commit ${commit?.sha ?? 'missing'}.`);
      }
      const graph = await api.graphql(
        `query($owner:String!,$name:String!,$oid:GitObjectID!){repository(owner:$owner,name:$name){object(oid:$oid){... on Commit{oid author{name email user{login databaseId}} signature{isValid wasSignedByGitHub signer{login databaseId}}}}}}`,
        { owner, name: repo, oid: commit?.sha },
      );
      const object = graph?.repository?.object;
      if (object?.oid !== commit?.sha || object?.author?.name !== DEPENDABOT.login ||
          object?.author?.email !== `${DEPENDABOT.id}+dependabot[bot]@users.noreply.github.com` ||
          object?.author?.user?.login !== DEPENDABOT.login || object?.author?.user?.databaseId !== DEPENDABOT.id ||
          object?.signature?.isValid !== true || object?.signature?.wasSignedByGitHub !== true ||
          object?.signature?.signer?.login !== GITHUB_WEB_FLOW.login || object?.signature?.signer?.databaseId !== GITHUB_WEB_FLOW.id) {
        errors.push(`Dependabot GraphQL signature provenance is invalid for commit ${commit?.sha ?? 'missing'}.`);
      }
    }
  } catch (error) { errors.push(`Could not verify Dependabot commit provenance (${error.message}).`); }
  if (pr.head.ref.startsWith('dependabot/github_actions/') && Array.isArray(files)) {
    for (const file of files) {
      try {
        const [baseFile, headFile] = await Promise.all([fetchFile(api, owner, repo, file.filename, pr.base.sha), fetchFile(api, owner, repo, file.filename, pr.head.sha)]);
        if (!workflowUsesOnlyDifference(baseFile.text, headFile.text)) errors.push(`Dependabot workflow update changes more than structured uses references/comments: ${file.filename}.`);
      } catch (error) { errors.push(`Could not structurally validate Dependabot workflow ${file?.filename ?? 'missing'} (${error.message}).`); }
    }
  }
  try {
    const validator = await fetchFile(api, owner, repo, 'scripts/check-pr-spec-contract.mjs', trustRootSha);
    const workflow = await fetchFile(api, owner, repo, '.github/workflows/pr-spec-contract.yml', trustRootSha);
    if (!validator.text.includes("export const DEPENDABOT") || !workflow.text.includes('Validate canonical PR metadata and machine receipt')) {
      errors.push('Dependabot machine-validator source is not the canonical default-root command.');
    }
  } catch (error) { errors.push(`Could not bind Dependabot machine-validator source (${error.message}).`); }
  await validateDependabotRun(api, owner, repo, pr, trustRootSha, errors);
}

async function validateAncestry(api, owner, repo, pr, errors) {
  try {
    const comparison = await apiData(api, 'GET /repos/{owner}/{repo}/compare/{basehead}', { owner, repo, basehead: `${pr.base.sha}...${pr.head.sha}` });
    const protectedPromotion = (pr.base.ref === 'dev' && pr.head.ref === 'main') ||
      (pr.base.ref === 'main' && pr.head.ref === 'dev');
    const valid = protectedPromotion ? ['ahead', 'diverged'].includes(comparison?.status) && Number.isInteger(comparison?.ahead_by) && comparison.ahead_by >= 1 :
      comparison?.status === 'ahead' && Number.isInteger(comparison?.ahead_by) && comparison.ahead_by >= 1 && comparison?.behind_by === 0;
    if (!valid) errors.push(protectedPromotion ? 'Protected-branch promotion/reconciliation must contain at least one source-branch commit absent from its base.' : 'PR head must descend from the current base SHA with no missing base commits.');
  } catch (error) { errors.push(`Could not prove PR ancestry (${error.message}).`); }
}

async function validateProtectedPromotion(api, owner, repo, pr, trustRootSha, errors) {
  const sourceBranch = pr.head.ref;
  try {
    const [source, base] = await Promise.all([
      apiData(api, 'GET /repos/{owner}/{repo}/branches/{branch}', {
        owner, repo, branch: sourceBranch,
      }),
      apiData(api, 'GET /repos/{owner}/{repo}/branches/{branch}', {
        owner, repo, branch: pr.base.ref,
      }),
    ]);
    if (source?.name !== sourceBranch || source?.commit?.sha !== pr.head.sha) {
      errors.push(`Protected ${sourceBranch} source must remain at the exact pull-request head SHA.`);
    }
    if (base?.name !== pr.base.ref || base?.commit?.sha !== pr.base.sha) {
      errors.push(`Protected ${pr.base.ref} base must remain at the exact pull-request base SHA.`);
    }
    if (sourceBranch === 'main' && pr.head.sha !== trustRootSha) {
      errors.push('Main-to-dev reconciliation head must be the exact immutable default trust root.');
    }
    if (pr.base.ref === 'main' && pr.base.sha !== trustRootSha) {
      errors.push('Dev-to-main promotion base must be the exact immutable default trust root.');
    }
  } catch (error) {
    errors.push(`Could not authenticate protected promotion source branch (${error.message}).`);
  }
}
async function changedFiles(api, owner, repo, pr, errors) {
  try { return await paginated(api, 'GET /repos/{owner}/{repo}/pulls/{pull_number}/files', { owner, repo, pull_number: pr.number, per_page: 100 }); }
  catch (error) { errors.push(`Could not verify pull-request changed-file scope (${error.message}).`); return null; }
}

export async function validatePullRequestContractLive(payload, baseSpecText, api, trustRootSha) {
  const owner = 'MILTONADINA';
  const repo = 'BrightPath';
  const errors = [];
  if (!SHA1_PATTERN.test(trustRootSha ?? '')) return ['TRUST_ROOT_SHA must be an immutable 40-character commit SHA.'];
  try {
    const repository = await apiData(api, 'GET /repos/{owner}/{repo}', { owner, repo });
    const main = await apiData(api, 'GET /repos/{owner}/{repo}/branches/{branch}', { owner, repo, branch: 'main' });
    if (repository?.id !== CANONICAL_REPOSITORY_ID || repository?.full_name !== CANONICAL_REPOSITORY || repository?.default_branch !== 'main' ||
        main?.name !== 'main' || main?.commit?.sha !== trustRootSha) return ['The validator trust root is not the current canonical default-branch commit.'];
    const trustSpec = await fetchFile(api, owner, repo, SPEC_PATH, trustRootSha);
    if (trustSpec.text !== baseSpecText) return ['Checked-out specification differs from the immutable default-branch trust root.'];
  } catch (error) { return [`Could not bind the canonical default-branch trust root (${error.message}).`]; }
  let live;
  try { live = await apiData(api, 'GET /repos/{owner}/{repo}/pulls/{pull_number}', { owner, repo, pull_number: payload?.pull_request?.number }); }
  catch (error) { return [`Could not read canonical pull request (${error.message}).`]; }
  if (!sameIdentity(payload?.pull_request, live)) return ['Event pull-request identity is stale or does not match the canonical API.'];
  const route = validatePullRequestContract({ ...payload, pull_request: live });
  errors.push(...route.errors);
  if (errors.length > 0) return errors;
  const files = await changedFiles(api, owner, repo, live, errors);
  await validateAncestry(api, owner, repo, live, errors);
  let state = { contractBlobSha: null, receipt: null, nAApprovals: [] };
  const narrowDependabotRoute = route.dependabot && Array.isArray(files) && dependabotFamily(live.head.ref, files);
  if (route.protectedPromotion) await validateProtectedPromotion(api, owner, repo, live, trustRootSha, errors);
  else if (narrowDependabotRoute) await validateDependabot(api, owner, repo, live, files, trustRootSha, errors);
  else state = await validateHumanContract(api, owner, repo, live, trustRootSha, files, errors);
  try {
    const [finalPull, finalMain] = await Promise.all([
      apiData(api, 'GET /repos/{owner}/{repo}/pulls/{pull_number}', { owner, repo, pull_number: live.number }),
      apiData(api, 'GET /repos/{owner}/{repo}/branches/{branch}', { owner, repo, branch: 'main' }),
    ]);
    if (!sameIdentity(live, finalPull) || finalMain?.commit?.sha !== trustRootSha) errors.push('PR/default-branch identity changed during validation; the obsolete run is non-authoritative.');
    if (!route.protectedPromotion && !narrowDependabotRoute && state.contractBlobSha) {
      const finalContract = await fetchFile(api, owner, repo, CONTRACT_PATH, finalPull.head.sha);
      if (finalContract.blobSha !== state.contractBlobSha) errors.push('Committed contract manifest changed during validation.');
      if (state.receipt) {
        const finalApprovals = await authenticateNaApprovals(api, owner, repo, finalPull, state.receipt, state.contractBlobSha, errors);
        if (canonicalJson(finalApprovals) !== canonicalJson(state.nAApprovals)) errors.push('Lifecycle N/A approval changed during validation.');
      }
    }
  } catch (error) { errors.push(`Could not complete the final live-state recheck (${error.message}).`); }
  return errors;
}

export class GitHubRestApi {
  constructor(token, apiUrl = 'https://api.github.com') {
    if (!token) throw new Error('GITHUB_TOKEN is required');
    this.token = token;
    this.apiUrl = apiUrl.replace(/\/$/, '');
  }
  async fetchRoute(route, parameters) {
    const [method, template] = route.split(' ', 2);
    const used = new Set();
    const pathname = template.replace(/\{([^}]+)\}/g, (_match, key) => { used.add(key); return encodeURIComponent(parameters[key]); });
    const url = new URL(this.apiUrl + pathname);
    for (const [key, value] of Object.entries(parameters)) if (!used.has(key) && value !== undefined) url.searchParams.set(key, String(value));
    const response = await fetch(url, { method, headers: { Accept: 'application/vnd.github+json', Authorization: `Bearer ${this.token}`, 'X-GitHub-Api-Version': '2022-11-28' } });
    if (!response.ok) throw new Error(`GitHub API ${response.status} for ${route}`);
    return response;
  }
  async request(route, parameters) { return { data: await (await this.fetchRoute(route, parameters)).json() }; }
  async requestText(route, parameters) { return (await this.fetchRoute(route, parameters)).text(); }
  async graphql(query, variables) {
    const response = await fetch(`${this.apiUrl}/graphql`, { method: 'POST', headers: { Accept: 'application/vnd.github+json', Authorization: `Bearer ${this.token}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ query, variables }) });
    if (!response.ok) throw new Error(`GitHub GraphQL API ${response.status}`);
    const payload = await response.json();
    if (Array.isArray(payload?.errors) && payload.errors.length > 0) throw new Error(`GitHub GraphQL error: ${payload.errors[0]?.message ?? 'unknown'}`);
    return payload?.data;
  }
  async paginate(route, parameters) {
    const values = [];
    for (let page = 1; page <= 20; page += 1) {
      const data = (await this.request(route, { ...parameters, per_page: 100, page })).data;
      const batch = Array.isArray(data) ? data : data?.jobs;
      if (!Array.isArray(batch)) throw new Error(`GitHub API pagination shape changed for ${route}`);
      values.push(...batch);
      if (batch.length < 100) return values;
    }
    throw new Error(`GitHub API pagination exceeded fail-closed limit for ${route}`);
  }
}

async function main(argv) {
  if (argv.length !== 2 || argv[0] !== '--event' || !argv[1]) { console.error('Usage: node scripts/check-pr-spec-contract.mjs --event <event.json>'); return 2; }
  try {
    const payload = JSON.parse(fs.readFileSync(argv[1], 'utf8'));
    const specPath = path.resolve(path.dirname(fileURLToPath(import.meta.url)), `../${SPEC_PATH}`);
    const api = new GitHubRestApi(process.env.GITHUB_TOKEN, process.env.GITHUB_API_URL);
    const errors = await validatePullRequestContractLive(payload, fs.readFileSync(specPath, 'utf8'), api, process.env.TRUST_ROOT_SHA);
    if (errors.length > 0) { for (const error of errors) console.error(`FAIL: ${error}`); return 1; }
    console.log('PASS: immutable-root PR route and content-addressed conformance contract');
    return 0;
  } catch (error) { console.error(`FAIL: cannot validate pull-request contract: ${error.message}`); return 1; }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) process.exitCode = await main(process.argv.slice(2));
