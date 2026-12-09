#!/usr/bin/env node
// Source-level bootstrap check for the INV-VERIFY-050 required CI context.
// Live ruleset, App, and protected-branch state belong to the scheduled verifier.
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { localRunnerRoutingProblems, privilegedRunnerProblems } from './privileged-runner-rule.mjs';
import { clauseFieldValues, clauseStructureProblems, parseClauses } from './spec-clause-grammar.mjs';

const GATE_PATH = '.github/workflows/gate-integrity.yml';
const QUALITY_PATH = '.github/workflows/code-quality-gates.yml';
const VERIFIER_PATH = '.github/workflows/branch-protection-check.yml';
const PR_WORKFLOW_PATH = '.github/workflows/pr-spec-contract.yml';
const WORKFLOW_DIR = '.github/workflows';
const ROOT_PATH = '.github/branch-governance-root.json';
const SPEC_PATH = 'docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md';
// Required jobs run on the declared runner variable, which defaults to
// GitHub-hosted `ubuntu-latest`. Anything else (a hard-coded label, another
// variable, a different fallback) is rejected.
const RUNNER_EXPRESSION = '${{ fromJSON(vars.BP_LINUX_RUNNER || \'"ubuntu-latest"\') }}';
// One ruby process parses a whole batch: a process per workflow made the
// bootstrap check and its spec exceed the proof's 120s timeout.
const YAML_PARSER = String.raw`
require 'json'
require 'psych'
sources = JSON.parse(STDIN.read)
results = sources.map do |source|
  begin
    { 'ok' => true, 'value' => Psych.safe_load(source, permitted_classes: [], permitted_symbols: [], aliases: false) }
  rescue => error
    { 'ok' => false, 'error' => error.message }
  end
end
STDOUT.write(JSON.generate(results))
`;

// Parsed documents by exact source text, as JSON; a source is parsed once.
const parseCache = new Map();

function parseBatch(sources) {
  const missing = [...new Set(sources)].filter((source) => !parseCache.has(source));
  if (missing.length) {
    const result = spawnSync('ruby', ['-e', YAML_PARSER], {
      input: JSON.stringify(missing), encoding: 'utf8', timeout: 60000, maxBuffer: 2 ** 26,
    });
    if (result.error || result.status !== 0) {
      throw new Error(`workflow YAML could not be parsed: ${result.error?.message ?? result.stderr}`);
    }
    const parsed = JSON.parse(result.stdout);
    missing.forEach((source, index) => parseCache.set(source, parsed[index]));
  }
  return sources.map((source) => {
    const entry = parseCache.get(source);
    if (!entry.ok) return { error: new Error(`workflow YAML could not be parsed: ${entry.error}`) };
    return { value: JSON.parse(JSON.stringify(entry.value)) };
  });
}

function same(left, right) {
  return JSON.stringify(left) === JSON.stringify(right);
}

export function sourceProblems({ gate, quality, verifier, prWorkflow, root, spec, workflows = [], completeWorkflows = false, exists = existsSync }) {
  const errors = [];
  let workflow;
  let qualityWorkflow;
  let liveVerifier;
  let attestor;
  let manifest;
  const parsed = parseBatch([gate, quality, verifier, prWorkflow, ...workflows.map((item) => item.source)]);
  [workflow, qualityWorkflow, liveVerifier, attestor] = parsed.slice(0, 4).map((item) => item.value);
  for (const item of parsed.slice(0, 4)) if (item.error) errors.push(item.error.message);
  try { manifest = JSON.parse(root); } catch { errors.push('governance root is not valid JSON'); }
  if (errors.length) return errors;

  // Secret-bearing or privileged jobs may never use the self-hosted runner.
  const parsedWorkflows = new Map();
  workflows.forEach(({ path }, index) => {
    const item = parsed[4 + index];
    if (item.error) errors.push(`${path}: ${item.error.message}`);
    else parsedWorkflows.set(path, item.value);
  });
  for (const [path, document] of parsedWorkflows) {
    errors.push(...privilegedRunnerProblems(path, document, parsedWorkflows));
  }
  errors.push(...localRunnerRoutingProblems(parsedWorkflows, { complete: completeWorkflows }));

  // Psych uses YAML 1.1 and reads unquoted `on` as boolean true; JSON then
  // serializes that mapping key as "true". GitHub Actions reads it as `on`.
  const events = workflow?.on ?? workflow?.true;
  if (!events || !same(Object.keys(events).sort(), ['pull_request', 'push']) ||
      !same(events.pull_request ?? {}, {}) ||
      !same(events.push, { branches: ['main'] })) {
    errors.push('gate-integrity must run on every pull request and on main pushes');
  }
  const jobs = workflow?.jobs;
  const job = jobs?.['gate-integrity'];
  if (!jobs || !same(Object.keys(jobs), ['gate-integrity']) ||
      job?.name !== 'Enforcement machinery' || job?.['runs-on'] !== RUNNER_EXPRESSION) {
    errors.push('the required Enforcement machinery job is missing or renamed');
  }
  for (const key of ['if', 'needs', 'strategy', 'environment', 'continue-on-error']) {
    if (job && key in job) errors.push(`required job cannot declare ${key}`);
  }
  const steps = job?.steps;
  // INV-SEC-084 / INV-VERIFY-050: keep the reviewed action identities and
  // exact setup order while accepting only their immutable commit references.
  if (
    !Array.isArray(steps) ||
    steps.length !== 11 ||
    steps[0]?.uses !== 'actions/checkout@11d5960a326750d5838078e36cf38b85af677262' ||
    steps[1]?.uses !== 'pnpm/action-setup@73e46992e05b19abd31f2f3c20e0e7370d762115' ||
    steps[2]?.uses !== 'actions/setup-node@949feb2413d6458794dcd2491c4babbbce0c15c1' ||
    String(steps[2]?.with?.['node-version']) !== '24.21.0' ||
    steps[3]?.run !== 'pnpm install --frozen-lockfile' ||
    steps[4]?.run !== 'node scripts/scan-edge-unchecked-writes.mjs' ||
    steps[5]?.run !==
      'node scripts/check-direct-db-calls.mjs --selftest && node scripts/check-direct-db-calls.mjs' ||
    createHash('sha256')
      .update(steps[6]?.run ?? '')
      .digest('hex') !== '22649a958b6ec3c81902d4c01505317eafd4c55e0504207bce51a1a4f9e0cb5b' ||
    createHash('sha256')
      .update(steps[7]?.run ?? '')
      .digest('hex') !== '6c53da89fa6af8e30240515e133ebf67123d370a9499d3c6f34b2d4345d6455a' ||
    steps[8]?.run !== 'python3 scripts/check-flutter-money-scale.py' ||
    steps[9]?.run !== 'node scripts/check-governance-bootstrap-source.mjs' ||
    steps[10]?.run !== 'node scripts/run-governance-bootstrap-proof.mjs'
  ) {
    errors.push('required job must execute the governance source and proof commands');
  }
  for (const step of Array.isArray(steps) ? steps : []) {
    if (!step || typeof step !== 'object') {
      errors.push('required workflow step is malformed');
      continue;
    }
    for (const key of ['if', 'continue-on-error']) {
      if (key in step) errors.push(`required step cannot declare ${key}`);
    }
  }

  const qualityEvents = qualityWorkflow?.on ?? qualityWorkflow?.true;
  if (!qualityEvents || !same(Object.keys(qualityEvents).sort(), ['pull_request', 'push']) ||
      !same(qualityEvents.pull_request ?? {}, {}) ||
      !same(qualityEvents.push, { branches: ['main'] })) {
    errors.push('code-quality-gates must run on every pull request and on main pushes');
  }
  const qualityJob = qualityWorkflow?.jobs?.['openapi-freshness'];
  if (qualityJob?.name !== 'OpenAPI spec freshness' || qualityJob?.['runs-on'] !== RUNNER_EXPRESSION) {
    errors.push('required OpenAPI spec freshness job is missing or renamed');
  }
  for (const key of ['if', 'needs', 'strategy', 'environment', 'continue-on-error']) {
    if (qualityJob && key in qualityJob) errors.push(`required OpenAPI job cannot declare ${key}`);
  }
  for (const step of Array.isArray(qualityJob?.steps) ? qualityJob.steps : []) {
    for (const key of ['if', 'continue-on-error']) {
      if (step && key in step) errors.push(`required OpenAPI step cannot declare ${key}`);
    }
  }

  const verifierSteps = liveVerifier?.jobs?.['check-protection']?.steps;
  const script = verifierSteps?.find((step) =>
    step.name === 'Verify canonical branch governance')?.with?.script;
  const source = /context: 'Enforcement machinery',\s*workflow: '\.github\/workflows\/gate-integrity\.yml',\s*job: 'gate-integrity',\s*job_name: 'Enforcement machinery',\s*pull_request_bases: \['main', 'dev'\]/;
  if (typeof script !== 'string' || !source.test(script) ||
      !script.includes('source.context === \'PR specification contract\'') ||
      !script.includes('? prSpecAppId') ||
      !script.includes(': ACTIONS_APP_ID;')) {
    errors.push('live verifier does not bind this job and PR status to both branches and their declared Apps');
  }
  if (!same(manifest?.branches, ['main', 'dev']) ||
      manifest?.verifier_workflow !== VERIFIER_PATH) {
    errors.push('governance root does not bind the same branches and verifier');
  }
  for (const path of ['.gitleaks.toml', '.gitleaksignore']) {
    if (!manifest?.protected_paths?.includes(path)) {
      errors.push(`governance root must protect scanner policy ${path}`);
    }
  }
  const approvedActions = manifest?.approved_privileged_actions;
  for (const [path, document, jobId] of [
    [VERIFIER_PATH, liveVerifier, 'check-protection'],
    [PR_WORKFLOW_PATH, attestor, 'pr-spec-contract'],
  ]) {
    const steps = document?.jobs?.[jobId]?.steps;
    if (!Array.isArray(steps)) {
      errors.push(`${path} has no privileged job steps`);
      continue;
    }
    for (const step of steps) {
      if (!step?.uses) continue;
      const [action, sha, extra] = String(step.uses).split('@');
      if (extra || !/^[0-9a-f]{40}$/.test(sha ?? '') || approvedActions?.[action] !== sha) {
        errors.push(`${path} uses an unapproved privileged action: ${step.uses}`);
      }
    }
  }

  const clauses = parseClauses(spec);
  if (!clauses.some((clause) => clause.id === 'INV-VERIFY-050')) {
    errors.push('INV-VERIFY-050 is absent from the admitted specification');
  }
  for (const clause of clauses) {
    errors.push(...clauseStructureProblems(clause));
    const enforcement = clauseFieldValues(clause.body, 'Enforced by')[0] ?? '';
    for (const match of enforcement.matchAll(/`((?:scripts|\.github\/workflows)\/[A-Za-z0-9_./-]+)`/g)) {
      if (!exists(match[1])) errors.push(`${clause.id} names a missing enforcer: ${match[1]}`);
    }
  }
  return errors;
}

export function checkCurrentSources() {
  for (const path of [GATE_PATH, QUALITY_PATH, VERIFIER_PATH, PR_WORKFLOW_PATH, ROOT_PATH, SPEC_PATH]) {
    if (!existsSync(path)) return [`required governance source is absent: ${path}`];
  }
  return sourceProblems({
    gate: readFileSync(GATE_PATH, 'utf8'),
    quality: readFileSync(QUALITY_PATH, 'utf8'),
    verifier: readFileSync(VERIFIER_PATH, 'utf8'),
    prWorkflow: readFileSync(PR_WORKFLOW_PATH, 'utf8'),
    root: readFileSync(ROOT_PATH, 'utf8'),
    spec: readFileSync(SPEC_PATH, 'utf8'),
    completeWorkflows: true,
    workflows: readdirSync(WORKFLOW_DIR).filter((name) => /\.ya?ml$/.test(name)).sort()
      .map((name) => ({ path: `${WORKFLOW_DIR}/${name}`, source: readFileSync(`${WORKFLOW_DIR}/${name}`, 'utf8') })),
  });
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const errors = checkCurrentSources();
  if (errors.length) {
    for (const error of errors) console.error(`FAIL: ${error}`);
    process.exitCode = 1;
  } else {
    console.log('PASS: governance bootstrap source, unfiltered job, and required context');
  }
}
